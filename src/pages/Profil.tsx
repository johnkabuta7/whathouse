import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  User, Users, Edit2, LogOut, Camera, Heart, MoreVertical, ImageIcon, ShieldCheck, Sparkles, BookOpen, ChevronRight,
  MessageSquare, Bell, Briefcase, FileText, Bookmark, LayoutDashboard, LayoutTemplate, SlidersHorizontal, Lock,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useMyListings, useUpdateProfile, useMyGroups, uploadAvatar, uploadBackground, useIsAppAdmin, useProfile } from '@/hooks/use-data';
import { useIsDesktop } from '@/hooks/use-desktop';
import { useToast } from '@/hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';
import { AppearancePanel, HelpPanel, PrefsPanel, ProfileEditForm, SecurityPanel } from '@/components/profile/SettingsPanels';
import { cn } from '@/lib/utils';

import Login from '@/pages/Login';

export default function Profil() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="h-8 w-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }
  if (!user) return <Login />;
  return <ProfilLogged />;
}

type SectionId = 'activite' | 'pro' | 'prefs' | 'security' | 'help' | 'appearance';

function LinkList({ items }: { items: { to: string; icon: any; title: string; text: string }[] }) {
  return (
    <div className="rounded-2xl bg-card border border-border overflow-hidden divide-y divide-border mb-3">
      {items.map(i => (
        <Link key={i.to} to={i.to} className="w-full flex items-center gap-3 p-3 hover:bg-muted/40 transition text-left">
          <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0"><i.icon className="h-5 w-5 text-primary" /></div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground">{i.title}</p>
            <p className="text-xs text-muted-foreground">{i.text}</p>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </Link>
      ))}
    </div>
  );
}

function ProfilLogged() {
  const { user, logout } = useAuth();
  const { data: myListings } = useMyListings();
  const { data: groups } = useMyGroups();
  const { data: isAdmin } = useIsAppAdmin();
  const { data: profile } = useProfile(user?.id || '');
  const updateProfile = useUpdateProfile();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isDesktop = useIsDesktop();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bgInputRef = useRef<HTMLInputElement>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  const [editing, setEditing] = useState(false);
  useEffect(() => {
    const handler = () => setEditing(true);
    window.addEventListener('profil:edit', handler as any);
    return () => window.removeEventListener('profil:edit', handler as any);
  }, []);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingBg, setUploadingBg] = useState(false);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);

  const avatarUrl = profile?.avatar_url || user?.profile?.avatar_url;
  const backgroundUrl = (profile as any)?.background_url;
  const phone = profile?.phone || user?.profile?.phone || '';
  const email = (profile as any)?.email || (user?.email && !user.email.startsWith('phone_') ? user.email : '');

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingAvatar(true);
    try {
      const url = await uploadAvatar(file, user.id);
      updateProfile.mutate({ userId: user.id, avatar_url: url }, {
        onSuccess: () => {
          toast({ title: 'Photo mise à jour !' });
          setUploadingAvatar(false);
          queryClient.invalidateQueries({ queryKey: ['profile', user.id] });
        },
        onError: () => { toast({ title: 'Erreur', variant: 'destructive' }); setUploadingAvatar(false); },
      });
    } catch {
      toast({ title: 'Erreur upload', variant: 'destructive' });
      setUploadingAvatar(false);
    }
  };

  const handleBgUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingBg(true);
    try {
      const url = await uploadBackground(file, user.id);
      updateProfile.mutate({ userId: user.id, background_url: url } as any, {
        onSuccess: () => {
          toast({ title: 'Arrière-plan mis à jour !' });
          setUploadingBg(false);
          queryClient.invalidateQueries({ queryKey: ['profile', user.id] });
        },
        onError: () => { toast({ title: 'Erreur', variant: 'destructive' }); setUploadingBg(false); },
      });
    } catch {
      toast({ title: 'Erreur upload', variant: 'destructive' });
      setUploadingBg(false);
    }
  };

  if (!user) return null;

  const initials = `${user.profile?.first_name?.[0] || ''}${user.profile?.last_name?.[0] || ''}`;
  const fullName = `${user.profile?.first_name || ''} ${user.profile?.last_name || ''}`.trim() || 'Utilisateur';

  const sections: { id: SectionId; label: string; icon: any; content: ReactNode }[] = [
    {
      id: 'activite', label: 'Mon activité', icon: Sparkles,
      content: <LinkList items={[
        { to: '/affaires', icon: Briefcase, title: 'Business', text: 'Demandes, matches et carte de visite' },
        { to: '/affaires?tab=tableau&sub=annonces', icon: FileText, title: 'Mes annonces', text: 'Modifier, supprimer et suivre vos publications' },
        { to: '/affaires?tab=tableau&sub=annonces&vue=favoris', icon: Bookmark, title: 'Favoris', text: 'Vos annonces enregistrées et synchronisées' },
        { to: '/tableau-de-bord', icon: LayoutDashboard, title: 'Tableau de bord', text: "Vue d'ensemble de vos annonces et groupes" },
      ]} />,
    },
    ...(isAdmin ? [{
      id: 'pro' as SectionId, label: 'Espace Professionnel', icon: ShieldCheck,
      content: <LinkList items={[
        { to: '/admin/dashboard', icon: ShieldCheck, title: 'Tableau de bord admin', text: 'Statistiques, utilisateurs, annonces et groupes' },
        { to: '/admin/dashboard?section=accueil', icon: LayoutTemplate, title: "Page d'accueil", text: 'Bannières et éléments affichés dans les colonnes' },
        { to: '/admin/dashboard?section=slider', icon: ImageIcon, title: "Slider d'accueil", text: 'Images et textes visibles par tous les utilisateurs' },
      ]} />,
    }] : []),
    { id: 'prefs', label: 'Préférences', icon: SlidersHorizontal, content: <PrefsPanel /> },
    { id: 'security', label: 'Sécurité et données', icon: Lock, content: <SecurityPanel /> },
    { id: 'help', label: 'Aide et informations', icon: BookOpen, content: <HelpPanel /> },
    { id: 'appearance', label: 'Apparence et notifications', icon: Bell, content: <AppearancePanel /> },
  ];

  const param = searchParams.get('section') as SectionId | null;
  const fromUrl = sections.find(s => s.id === param)?.id || null;
  // Ordinateur : une rubrique est toujours ouverte à côté. Téléphone : elle se déploie sous la ligne.
  const open: SectionId | null = isDesktop ? (fromUrl || 'activite') : fromUrl;
  const current = sections.find(s => s.id === open);
  const select = (id: SectionId) => setSearchParams(prev => {
    const next = new URLSearchParams(prev);
    if (!isDesktop && open === id) next.delete('section'); else next.set('section', id);
    return next;
  }, { replace: true });

  const editCard = (
    <div className="rounded-2xl bg-card border border-border p-3 animate-fade-in">
      <p className="text-sm font-semibold text-foreground mb-2">Modifier le profil</p>
      <ProfileEditForm onDone={() => setEditing(false)} />
    </div>
  );

  return (
    <div className="max-w-lg lg:max-w-[1180px] mx-auto min-h-full animate-fade-in pb-32 lg:pb-10 lg:px-8 lg:pt-8">
      {/* En-tête — téléphone */}
      <header className="lg:hidden sticky top-0 z-50 bg-card border-b border-border" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 5mm)' }}>
        <div className="px-4 py-3 flex items-center gap-3 relative">
          <h1 className="text-lg font-bold flex-1 text-foreground">Profil</h1>
          <button onClick={() => setShowHeaderMenu(s => !s)} className="p-1.5 rounded-full hover:bg-muted transition" aria-label="Menu">
            <MoreVertical className="h-5 w-5 text-muted-foreground" />
          </button>
          {showHeaderMenu && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowHeaderMenu(false)} />
              <div className="absolute right-3 top-full mt-1 z-50 min-w-[180px] bg-card border border-border rounded-xl shadow-lg overflow-hidden animate-fade-in">
                <button onClick={() => { setShowHeaderMenu(false); setEditing(true); }} className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-foreground hover:bg-muted transition text-left">
                  <Edit2 className="h-4 w-4 text-muted-foreground" /> Modifier le profil
                </button>
                <button onClick={() => { setShowHeaderMenu(false); logout(); }} className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-destructive hover:bg-destructive/10 transition text-left border-t border-border">
                  <LogOut className="h-4 w-4" /> Se déconnecter
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      <div className="lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-8 lg:items-start">
        {/* Identité + menu (fixe sur ordinateur) */}
        <aside className="lg:sticky lg:top-8 lg:bg-card lg:rounded-2xl lg:border lg:border-border lg:shadow-sm lg:overflow-hidden">
          <div className="relative">
            <div className="h-32 bg-gradient-to-br from-primary/20 to-secondary/20 overflow-hidden">
              {backgroundUrl && <img src={backgroundUrl} alt="" className="w-full h-full object-cover" />}
            </div>
            <button onClick={() => bgInputRef.current?.click()} disabled={uploadingBg} aria-label="Changer l'arrière-plan"
              className="absolute top-2 right-2 h-8 w-8 rounded-full bg-foreground/30 text-background flex items-center justify-center backdrop-blur-sm">
              <ImageIcon className="h-4 w-4" />
            </button>
            <input ref={bgInputRef} type="file" accept="image/*" onChange={handleBgUpload} className="hidden" />

            <div className="px-4 -mt-12 relative z-10">
              <div className="relative inline-block">
                <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center text-2xl font-bold text-primary overflow-hidden border-4 border-card">
                  {avatarUrl ? <img src={avatarUrl} alt="" className="h-full w-full object-cover rounded-full" /> : (initials || <User className="h-8 w-8" />)}
                </div>
                <button onClick={() => fileInputRef.current?.click()} disabled={uploadingAvatar} aria-label="Changer la photo"
                  className="absolute bottom-0 right-0 h-7 w-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-md">
                  <Camera className="h-3.5 w-3.5" />
                </button>
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
              </div>
              <div className="mt-3 px-1 flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <h1 className="text-lg font-bold text-foreground truncate">{fullName}</h1>
                  {profile?.agency_name && <p className="text-sm text-primary font-semibold">{profile.agency_name}</p>}{phone && <p className="text-xs text-muted-foreground truncate">{phone}</p>}
                  {email && <p className="text-xs text-muted-foreground truncate">{email}</p>}
                  {isAdmin && <span className="text-[10px] bg-primary/15 text-primary px-2 py-0.5 rounded-full font-bold mt-1 inline-block">Admin</span>}
                </div>
                <button onClick={() => setEditing(e => !e)} className="hidden lg:flex h-8 px-3 rounded-lg border border-border text-xs font-semibold text-foreground items-center gap-1.5 hover:bg-muted transition shrink-0">
                  <Edit2 className="h-3.5 w-3.5" />Modifier
                </button>
              </div>
            </div>
          </div>

          <div className="px-4 mt-3">
            <div className="grid grid-cols-3 gap-2">
              {[
                { icon: MessageSquare, tone: 'text-primary', value: myListings?.length || 0, label: 'Annonces' },
                { icon: Users, tone: 'text-primary', value: groups?.length || 0, label: 'Groupes' },
                { icon: Heart, tone: 'text-destructive', value: myListings?.reduce((s, l) => s + (l.like_count || 0), 0) || 0, label: 'Likes' },
              ].map(s => (
                <div key={s.label} className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 bg-card border border-border select-none">
                  <s.icon className={cn('h-3.5 w-3.5 shrink-0', s.tone)} />
                  <div className="min-w-0 text-left">
                    <p className="text-sm font-bold leading-none text-foreground">{s.value}</p>
                    <p className="text-[9px] text-muted-foreground leading-tight">{s.label}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {editing && !isDesktop && <div className="px-4 mt-3">{editCard}</div>}

          {/* Menu : sur téléphone la rubrique se déploie dessous, sur ordinateur elle s'ouvre à côté */}
          <nav className="px-4 lg:px-3 mt-4 lg:pb-3" aria-label="Rubriques du profil">
            {sections.map(s => {
              const active = open === s.id;
              return (
                <div key={s.id} className="border-b border-border lg:border-0">
                  <button
                    onClick={() => select(s.id)}
                    aria-expanded={active}
                    aria-current={isDesktop && active ? 'page' : undefined}
                    className={cn(
                      'w-full flex items-center gap-3 py-3 lg:px-3 lg:rounded-lg text-left transition-colors',
                      active ? 'lg:bg-primary/10' : 'lg:hover:bg-muted',
                    )}
                  >
                    <s.icon className="h-4 w-4 text-primary" />
                    <span className={cn('text-sm font-semibold flex-1', active ? 'text-foreground lg:text-primary' : 'text-foreground')}>{s.label}</span>
                    <ChevronRight className={cn('h-4 w-4 text-muted-foreground transition-transform', active && 'rotate-90 lg:rotate-0')} />
                  </button>
                  {active && !isDesktop && <div className="animate-fade-in">{s.content}</div>}
                </div>
              );
            })}
            <button onClick={logout} className="w-full flex items-center gap-3 py-3 lg:px-3 lg:rounded-lg lg:hover:bg-destructive/10 transition-colors">
              <LogOut className="h-4 w-4 text-destructive" />
              <span className="text-sm font-semibold text-destructive flex-1 text-left">Déconnexion</span>
            </button>
            <p className="text-center text-[11px] text-muted-foreground py-2">version 1.1.2</p>
          </nav>
        </aside>

        {/* Ordinateur : la rubrique choisie s'affiche à côté */}
        {isDesktop && current && (
          <section className="bg-card rounded-2xl border border-border shadow-sm p-7 min-h-[420px] space-y-4">
            {editing && editCard}
            <h2 className="flex items-center gap-3 text-[22px] font-bold text-navy dark:text-foreground">
              <current.icon className="h-6 w-6 text-primary" />{current.label}
            </h2>
            <div className="max-w-2xl">{current.content}</div>
          </section>
        )}
      </div>
    </div>
  );
}
