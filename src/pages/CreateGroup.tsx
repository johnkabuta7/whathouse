import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Camera, Check, Smartphone, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useCreateGroup, uploadListingImage } from '@/hooks/use-data';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useMemberSearch } from '@/hooks/use-member-search';
import { useQuery, useQueryClient } from '@tanstack/react-query';

function normPhone(p: string): string {
  if (!p) return '';
  const d = p.replace(/[^0-9+]/g, '');
  if (d.startsWith('+')) return '+' + d.slice(1).replace(/[^0-9]/g, '');
  return d.replace(/^00/, '+');
}

// All profiles + ghost invites (pending imported_contacts). Ghosts and phone-book contacts first.
function useRepertoireProfiles() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['all_profiles_for_members', user?.id],
    queryFn: async () => {
      if (!user) return [] as any[];
      const [{ data: imported }, { data: profiles }] = await Promise.all([
        supabase.from('imported_contacts').select('contact_phone, contact_name, status').eq('user_id', user.id),
        supabase.from('profiles').select('user_id, first_name, last_name, phone, avatar_url, background_url, account_type, ghost_mode'),
      ]);
      const importedSet = new Set((imported || []).map((i: any) => normPhone(i.contact_phone)));
      const profilePhones = new Set((profiles || []).map((p: any) => normPhone(p.phone || '')).filter(Boolean));
      const ghosts = (imported || [])
        .filter((i: any) => i.status === 'pending')
        .filter((i: any) => !profilePhones.has(normPhone(i.contact_phone)))
        .map((i: any) => ({
          user_id: `ghost:${normPhone(i.contact_phone)}`,
          first_name: i.contact_name || '',
          last_name: '',
          phone: normPhone(i.contact_phone),
          avatar_url: null,
          __ghost: true,
        }));
      const real = (profiles || [])
        .filter((p: any) => p.user_id !== user.id)
        .sort((a: any, b: any) => {
          const ap = importedSet.has(normPhone(a.phone || '')) ? 0 : 1;
          const bp = importedSet.has(normPhone(b.phone || '')) ? 0 : 1;
          return ap - bp;
        });
      return [...ghosts, ...real];
    },
    enabled: !!user,
  });
}


export default function CreateGroup() {
  const [step, setStep] = useState<'info' | 'members'>('info');
  const [name, setName] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>(() => {
    try {
      const stored = sessionStorage.getItem('preselected_members');
      if (stored) {
        sessionStorage.removeItem('preselected_members');
        return JSON.parse(stored);
      }
    } catch {}
    return [];
  });
  const [memberSearch, setMemberSearch] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const { user } = useAuth();
  const createGroup = useCreateGroup();
  const { data: repertoire } = useRepertoireProfiles();
  const navigate = useNavigate();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [importing, setImporting] = useState(false);

  const normalizePhone = (p: string) => {
    const d = (p || '').replace(/[^0-9+]/g, '');
    return d.startsWith('+') ? '+' + d.slice(1).replace(/[^0-9]/g, '') : d.replace(/^00/, '+');
  };

  const importFromPhonebook = async () => {
    if (!user) return;
    const nav: any = navigator;
    if (!nav.contacts || !nav.contacts.select) {
      toast({ title: 'Indisponible', description: "Le navigateur ne supporte pas l'accès au répertoire." });
      return;
    }
    setImporting(true);
    try {
      let result: any[];
      try { result = await nav.contacts.select(['name', 'tel', 'icon'], { multiple: true }); }
      catch { result = await nav.contacts.select(['name', 'tel'], { multiple: true }); }
      const seen = new Set<string>();
      const cleaned: { name: string; phone: string }[] = [];
      for (const c of result) {
        const nm = (c.name && c.name[0]) || '';
        for (const tel of (c.tel || [])) {
          const phone = normalizePhone(tel);
          if (!phone || phone.replace(/[^0-9]/g, '').length < 7) continue;
          if (seen.has(phone)) continue; seen.add(phone);
          cleaned.push({ name: nm, phone });
        }
      }
      if (cleaned.length === 0) { toast({ title: 'Aucun numéro détecté' }); return; }

      const phones = cleaned.map(c => c.phone);
      const { data: profiles } = await (supabase as any).rpc('find_profiles_by_phones', { _phones: phones });
      const byPhone = new Map<string, any>();
      (profiles || []).forEach((p: any) => p.phone && byPhone.set(normalizePhone(p.phone), p));

      await supabase.from('imported_contacts').upsert(cleaned.map(c => ({
        user_id: user.id, contact_phone: c.phone, contact_name: c.name || c.phone,
        status: byPhone.get(c.phone) ? 'confirmed' : 'pending',
      })) as any, { onConflict: 'user_id,contact_phone' });

      // Auto-select these contacts
      const newIds: string[] = [];
      for (const c of cleaned) {
        const prof = byPhone.get(c.phone);
        if (prof) newIds.push(prof.user_id);
        else newIds.push(`ghost:${c.phone}`);
      }
      setSelectedMembers(prev => Array.from(new Set([...prev, ...newIds])));
      qc.invalidateQueries({ queryKey: ['all_profiles_for_members', user.id] });
      toast({ title: `${cleaned.length} contact(s) importé(s) et sélectionné(s)` });
    } catch { toast({ title: 'Accès refusé', variant: 'destructive' }); }
    finally { setImporting(false); }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) { setImageFile(file); setImagePreview(URL.createObjectURL(file)); }
  };

  const toggleMember = (userId: string) => {
    setSelectedMembers(p => p.includes(userId) ? p.filter(id => id !== userId) : [...p, userId]);
  };

  const { data: searched, isError: searchError } = useMemberSearch(memberSearch);
  const q = memberSearch.trim().toLowerCase();
  const filteredProfiles = (q.length >= 2 ? [...(searched || []), ...(repertoire || []).filter((p:any) => p.__ghost)] : repertoire || []).filter(p =>
    !q ||
    `${p.first_name} ${p.last_name}`.toLowerCase().includes(q) ||
    (p.phone || '').replace(/\s+/g, '').includes(q.replace(/\s+/g, '')) || q.length >= 2 && !p.__ghost
  );

  const handleCreate = async () => {
    if (!user || !name.trim()) return;
    setIsLoading(true);

    let image_url: string | undefined;
    if (imageFile) {
      try { image_url = await uploadListingImage(imageFile, user.id); } catch { /* ignore image failure — group still creates */ }
    }

    const ghostPicks = selectedMembers.filter(id => id.startsWith('ghost:'));
    const realPicks = selectedMembers.filter(id => !id.startsWith('ghost:'));

    createGroup.mutate(
      { name: name.trim(), created_by: user.id, image_url },
      {
        onSuccess: async (data) => {
          // Best-effort member adds — partial failures never block group creation
          const results = await Promise.allSettled([
            ...realPicks.map(memberId =>
              supabase.from('group_members').upsert(
                { group_id: data.id, user_id: memberId },
                { onConflict: 'group_id,user_id' }
              )
            ),
            ...ghostPicks.map(gid => {
              const phone = gid.replace('ghost:', '');
              const ghost = (repertoire || []).find((r: any) => r.user_id === gid);
              return supabase.from('pending_group_members' as any).insert({
                group_id: data.id, phone, name: ghost?.first_name || phone, invited_by: user.id,
              });
            }),
          ]);
          const failed = results.filter(r => r.status === 'rejected' || (r as any).value?.error).length;
          toast({
            title: 'Groupe créé !',
            description: failed > 0 ? `${failed} membre(s) non ajouté(s), vous pourrez réessayer.` : undefined,
          });
          navigate(`/group/${data.id}`, { replace: true });
        },
        onError: (e: any) => {
          console.error('[CreateGroup] insert failed', e);
          toast({
            title: 'Impossible de créer le groupe',
            description: e?.message || e?.error_description || 'Erreur inconnue',
            variant: 'destructive',
          });
          setIsLoading(false);
        },
      }
    );
  };

  return (
    <div className="max-w-lg mx-auto animate-fade-in flex flex-col h-[calc(100vh-3.5rem)]">
      {/* Header — safe-area aware pour ne jamais passer sous la status-bar */}
      <div
        className="px-3 pb-2.5 flex items-center gap-3 bg-card/95 backdrop-blur-md border-b border-border sticky top-0 z-30"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 8px)' }}
      >
        <button
          onClick={() => (step === 'info' ? (window.history.length > 1 ? navigate(-1) : navigate('/')) : setStep('info'))}
          className="text-muted-foreground p-1.5 -ml-1.5 rounded-full active:bg-muted"
          aria-label="Précédent"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-base font-bold flex-1 text-foreground truncate">
          {step === 'info' ? 'Nouveau groupe' : 'Ajouter des membres'}
        </h1>
        {step === 'info' ? (
          <button onClick={() => { if (name.trim()) setStep('members'); }} className={`text-sm font-semibold px-3 py-1.5 rounded-full ${name.trim() ? 'text-primary active:bg-primary/10' : 'text-muted-foreground/30'}`}>
            Suivant
          </button>
        ) : (
          <button onClick={handleCreate} disabled={isLoading} className="text-sm font-semibold text-primary px-3 py-1.5 rounded-full active:bg-primary/10">
            {isLoading ? '...' : 'Créer'}
          </button>
        )}
      </div>

      {step === 'info' ? (
        <div className="flex-1 px-4 py-6">
          <div className="flex items-center gap-4 mb-6">
            <label className="cursor-pointer shrink-0">
              <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
              <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center overflow-hidden border-2 border-dashed border-border hover:border-primary transition">
                {imagePreview ? <img src={imagePreview} className="h-full w-full object-cover" /> : <Camera className="h-6 w-6 text-muted-foreground" />}
              </div>
            </label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="Nom du groupe" className="rounded-none border-0 border-b-2 border-primary/30 focus-visible:ring-0 focus-visible:border-primary text-base px-0" autoFocus />
          </div>
          <p className="text-xs text-muted-foreground">Donnez un nom à votre groupe et une icône optionnelle.</p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto">
          {selectedMembers.length > 0 && (
            <div className="px-4 py-2 bg-primary/10 text-xs font-medium text-primary">
              {selectedMembers.length} membre{selectedMembers.length > 1 ? 's' : ''} sélectionné{selectedMembers.length > 1 ? 's' : ''}
            </div>
          )}
          <div className="px-4 py-2 flex gap-2">
            <Input value={memberSearch} onChange={e => setMemberSearch(e.target.value)} aria-label="Rechercher des membres" placeholder="Nom, e-mail, téléphone ou agence…" className="rounded-full text-sm h-9 flex-1" />
            <Button onClick={importFromPhonebook} disabled={importing} size="sm" variant="outline" className="rounded-full h-9 px-3 shrink-0" title="Importer depuis le répertoire">
              {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Smartphone className="h-4 w-4" />}
            </Button>
          </div>

          <div className="px-4">
            <p className="text-xs text-muted-foreground">Recherche par nom ou agence ; e-mail et téléphone complets.</p>
            {searchError && <p className="text-sm text-destructive">Recherche indisponible. Réessayez.</p>}
            {filteredProfiles?.map((p: any) => {
              const pName = `${p.first_name} ${p.last_name}`.trim() || 'Utilisateur';
              const selected = selectedMembers.includes(p.user_id);
              const isGhost = !!p.__ghost;
              return (
                <button key={p.user_id} onClick={() => toggleMember(p.user_id)}
                  className={`w-full flex items-center gap-3 py-3 border-b border-border text-left ${isGhost ? 'bg-amber-500/5' : ''}`}>
                  <div className={`h-10 w-10 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${selected ? 'bg-primary text-primary-foreground' : isGhost ? 'bg-amber-500/15 text-amber-600' : 'bg-primary/10 text-primary'}`}>
                    {selected ? <Check className="h-4 w-4" /> : isGhost ? '👻' : pName.split(' ').map(n => n[0]).join('').slice(0, 2)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{pName}</p>
                    {isGhost ? (
                      <p className="text-[10px] text-amber-600">Fantôme · En attente d'inscription</p>
                    ) : <p className="text-[10px] text-muted-foreground">{p.agency_name || p.phone}</p>}
                  </div>
                </button>
              );
            })}
            {(!filteredProfiles || filteredProfiles.length === 0) && (
              <p className="text-center text-sm text-muted-foreground py-8">Aucun contact trouvé</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
