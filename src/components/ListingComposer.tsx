import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useCities, useMyGroups, useCreateMultiGroupListing, uploadListingImage } from '@/hooks/use-data';
import { useDraft, fileToDataUrl, dataUrlToFile } from '@/hooks/use-drafts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { ImagePlus, Send, X } from 'lucide-react';
import { toast } from 'sonner';
import { validateListing } from '@/lib/publication';

export function ListingComposer({ groupId, onDone, onCancel }: { groupId?: string; onDone: () => void; onCancel: () => void }) {
  const { user } = useAuth();
  const { data: groups, isLoading, isError } = useMyGroups();
  const { data: cities } = useCities();
  const create = useCreateMultiGroupListing();
  const publicationRef = useRef(crypto.randomUUID());
  const { draft, setDraft } = useDraft(groupId);
  const [title, setTitle] = useState(draft?.title || '');
  const [description, setDescription] = useState(draft?.description || '');
  const [price, setPrice] = useState(draft?.price || '');
  const [cityId, setCityId] = useState(draft?.city_id || '');
  const [previews, setPreviews] = useState<string[]>(draft?.image_previews || []);
  const [selected, setSelected] = useState<string[]>(groupId ? [groupId] : []);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  // Uploaded URLs are reused after a failed save, so retrying never uploads the same photos twice.
  const [uploaded, setUploaded] = useState<Record<string, string>>({});
  useEffect(() => {
    if (groupId && (title || description || previews.length)) setDraft({ title, description, price, city_id: cityId, image_previews: previews });
  }, [title, description, price, cityId, previews, groupId, setDraft]);
  const add = async (files: File[]) => {
    try { const urls = await Promise.all(files.filter(f => f.type.startsWith('image/')).map(fileToDataUrl)); setPreviews(p => [...p, ...urls]); }
    catch { toast.error('Impossible de lire cette photo. Choisissez-la à nouveau.'); }
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || busy) return;
    try {
      validateListing({ title, description, price, city_id: cityId, images: previews });
      if (!selected.length) throw new Error('Cochez au moins un groupe.');
      setBusy(true);
      setStatus('Enregistrement des photos…');
      const images = await Promise.all(previews.map(async (preview, i) => {
        if (uploaded[preview]) return uploaded[preview];
        const url = await uploadListingImage(await dataUrlToFile(preview, `photo-${i}.jpg`), user.id);
        setUploaded(p => ({ ...p, [preview]: url }));
        return url;
      }));
      setStatus('Enregistrement dans WhatHouse…');
      const result = await create.mutateAsync({ publication_id: publicationRef.current, group_ids: selected, user_id: user.id, title: title.trim(), description: description.trim(), price: price.trim(), city_id: cityId, images });
      setDraft(null);
      toast.success('Annonce publiée dans WhatHouse', { description: `Disponible dans ${result.groups_count} groupe(s).` });
      onDone();
    } catch (error: any) { toast.error('Publication impossible', { description: error.message || 'Vos textes et photos sont conservés. Réessayez.' }); }
    finally { setBusy(false); setStatus(''); }
  };
  return <form onSubmit={submit} onPaste={e => {
    const photos = Array.from(e.clipboardData.items).filter(i => i.type.startsWith('image/')).map(i => i.getAsFile()).filter(Boolean) as File[];
    if (photos.length) { e.preventDefault(); void add(photos); }
  }} className="p-4 pb-[2cm] space-y-4 bg-card" data-no-swipe>
    <div className="space-y-1"><label htmlFor="listing-title" className="text-sm font-semibold">Titre de l’annonce</label><Input id="listing-title" value={title} onChange={e => setTitle(e.target.value)} required maxLength={180} /></div>
    <div className="space-y-1"><label htmlFor="listing-description" className="text-sm font-semibold">Description</label><Textarea id="listing-description" value={description} onChange={e => setDescription(e.target.value)} required rows={5} /></div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div className="space-y-1"><label htmlFor="listing-city" className="text-sm font-semibold">Ville</label><Select value={cityId} onValueChange={setCityId}><SelectTrigger id="listing-city"><SelectValue placeholder="Choisir la ville" /></SelectTrigger><SelectContent>{(cities || []).map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-1"><label htmlFor="listing-price" className="text-sm font-semibold">Prix</label><Input id="listing-price" placeholder="Ex. 25 000 $" value={price} onChange={e => setPrice(e.target.value)} required maxLength={80} /></div>
    </div>
    <div><p className="text-sm font-semibold mb-2">Photos ({previews.length})</p><div className="flex gap-2 flex-wrap">{previews.map((src, i) => <div key={i} className="relative h-20 w-20 rounded-lg overflow-hidden border border-border"><img src={src} alt={`Photo ${i+1}`} className="h-full w-full object-cover" /><button type="button" aria-label={`Retirer la photo ${i+1}`} onClick={() => setPreviews(p => p.filter((_, n) => n !== i))} className="absolute top-0 right-0 bg-card text-foreground rounded-full p-1"><X className="h-3 w-3" /></button></div>)}<label className="h-20 w-20 border-2 border-dashed border-primary/40 rounded-lg flex flex-col items-center justify-center gap-1 text-primary text-xs cursor-pointer"><ImagePlus className="h-5 w-5" />Ajouter<input aria-label="Ajouter des photos" type="file" accept="image/*" multiple className="hidden" onChange={e => { void add(Array.from(e.target.files || [])); e.target.value=''; }} /></label></div></div>
    {!groupId && <fieldset className="space-y-2"><legend className="text-sm font-semibold">Groupes de destination</legend>{isLoading ? <p>Chargement des groupes…</p> : isError ? <p className="text-destructive">Impossible de charger vos groupes.</p> : !groups?.length ? <p className="text-muted-foreground">Rejoignez un groupe pour publier une annonce.</p> : <div className="max-h-60 overflow-y-auto border border-border rounded-xl p-2">{groups.map(g => <label key={g.id} className="flex items-center gap-3 p-2 cursor-pointer"><Checkbox checked={selected.includes(g.id)} onCheckedChange={v => setSelected(p => v ? [...p,g.id] : p.filter(id => id !== g.id))} /><span>{g.name}</span></label>)}</div>}</fieldset>}
    <p className="text-xs text-muted-foreground">Les annonces et les photos sont hébergées dans WhatHouse. Aucun transfert vers Zwandako n’est nécessaire.</p>
    {status && <p role="status" className="text-sm text-primary">{status}</p>}
    <div className="flex gap-2"><Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Annuler</Button><Button type="submit" disabled={busy} className="flex-1"><Send className="h-4 w-4 mr-2" />{busy ? 'Publication…' : 'Publier'}</Button></div>
  </form>;
}
