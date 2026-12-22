import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, BarChart3, Users, FileText, TrendingUp, Loader2, Crown, Shield, User as UserIcon, Sparkles, Trash2, Star,
  LogIn, Home, LayoutDashboard, Layers, UserPlus, MapPin, Image as ImageIcon, BookOpen, Search, Eye, Check, X, Plus,
  ExternalLink, Save, LayoutTemplate, ImagePlus,
} from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  useIsAppAdmin, useDeleteGroup, useDeleteListing, useCities, useAllSliderBanners, useCreateBanner, useUpdateBanner,
  useDeleteBanner, uploadBannerImage,
} from '@/hooks/use-data';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { BrandLogo } from '@/components/BrandLogo';
import { cn } from '@/lib/utils';
import OffreImmo from '@/pages/OffreImmo';
import { HomeLayoutSection } from '@/components/admin/HomeLayoutSection';

type AccountType = 'agent' | 'agent_premium' | 'admin';

const TYPE_META: Record<AccountType, { label: string; cls: string; icon: any }> = {
  agent:         { label: 'Agent',         cls: 'bg-primary/10 text-primary border-primary/30',             icon: UserIcon },
  agent_premium: { label: 'Agent Premium', cls: 'bg-warm/15 text-warm border-warm/40',                      icon: Crown },
  admin:         { label: 'Admin',         cls: 'bg-destructive/10 text-destructive border-destructive/30', icon: Shield },
};

const SECTIONS = [
  { id: 'apercu', label: "Vue d'ensemble", icon: BarChart3 },
  { id: 'utilisateurs', label: 'Utilisateurs', icon: Users },
  { id: 'annonces', label: 'Annonces', icon: FileText },
  { id: 'offres', label: 'Offres', icon: FileText },
  { id: 'groupes', label: 'Groupes', icon: Layers },
  { id: 'demandes', label: "Demandes d'adhésion", icon: UserPlus },
  { id: 'accueil', label: "Page d'accueil", icon: LayoutTemplate },
  { id: 'villes', label: 'Villes', icon: MapPin },
  { id: 'slider', label: "Slider d'accueil", icon: ImageIcon },
  { id: 'contenus', label: 'Pages & contenus', icon: BookOpen },
] as const;
type SectionId = typeof SECTIONS[number]['id'];

const card = 'bg-card rounded-xl border border-border/60 shadow-sm';
const input = 'h-10 rounded-lg bg-card border border-border px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30';
const fullName = (u: any) => `${u?.first_name || ''} ${u?.last_name || ''}`.trim();
const fail = (e: any) => toast({ title: 'Erreur', description: e?.message || 'Action impossible', variant: 'destructive' });

function startOf(period: 'day' | 'week' | 'month'): string {
  const d = new Date();
  if (period === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  if (period === 'month') d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

async function countSince(table: string, since: string | null) {
  let q = supabase.from(table as any).select('id', { count: 'exact', head: true });
  if (since) q = q.gte('created_at', since);
  const { count, error } = await q;
  if (error) throw error;
  return count || 0;
}

function useAdminUsers(enabled: boolean) {
  return useQuery({
    queryKey: ['admin_users'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_list_profiles' as any, { _limit: 1000 });
      if (error) throw error;
      return (data as any[]) || [];
    },
    enabled,
  });
}

function usePendingRequests(enabled: boolean) {
  return useQuery({
    queryKey: ['admin_join_requests'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('group_join_requests')
        .select('id, group_id, user_id, message, created_at, groups(name)')
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .order('id');
      if (error) throw error;
      return (data as any[]) || [];
    },
    enabled,
    refetchInterval: 60_000,
  });
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const { data: isAdmin, isLoading: roleLoading } = useIsAppAdmin();
  const section: SectionId = (SECTIONS.find(s => s.id === params.get('section'))?.id || 'apercu') as SectionId;
  const { data: users } = useAdminUsers(!!isAdmin);
  const { data: requests } = usePendingRequests(!!isAdmin);

  if (authLoading || roleLoading) return <div className="min-h-[100dvh] flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (!user || !isAdmin) {
    return (
      <div className="max-w-lg mx-auto p-6 pt-16 text-center">
        <Shield className="h-10 w-10 mx-auto text-muted-foreground" />
        <p className="mt-3 text-sm text-muted-foreground">Accès réservé aux administrateurs.</p>
        <Link to="/" className="mt-4 inline-flex h-10 px-5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold items-center gap-2"><Home className="h-4 w-4" />Retour à l'accueil</Link>
      </div>
    );
  }

  const go = (id: SectionId) => setParams({ section: id });
  const badge = (id: SectionId) => (id === 'demandes' ? requests?.length || 0 : 0);
  const current = SECTIONS.find(s => s.id === section)!;

  return (
    <div className="flex min-h-[100dvh] bg-background">
      <aside className="hidden lg:flex w-[244px] shrink-0 sticky top-0 h-[100dvh] flex-col bg-navy text-navy-foreground">
        <Link to="/" className="px-4 pt-5 pb-5" aria-label="Whathouse — accueil">
          <BrandLogo onDark className="h-[48px]" />
        </Link>
        <nav className="px-2.5 space-y-1 overflow-y-auto no-scrollbar pb-6">
          <Link to="/" className="flex items-center gap-4 h-11 px-5 rounded-lg text-[15px] text-navy-foreground/90 hover:bg-navy-foreground/10 transition-colors">
            <Home className="h-5 w-5 shrink-0" />Accueil
          </Link>
          <Link to="/tableau-de-bord" className="flex items-center gap-4 h-11 px-5 rounded-lg text-[15px] text-navy-foreground/90 hover:bg-navy-foreground/10 transition-colors">
            <LayoutDashboard className="h-5 w-5 shrink-0" />Tableau de bord
          </Link>
          <p className="px-5 pt-5 pb-1.5 text-[11px] uppercase tracking-wider text-navy-foreground/50">Administration</p>
          {SECTIONS.map(s => (
            <button
              key={s.id}
              onClick={() => go(s.id)}
              aria-current={s.id === section ? 'page' : undefined}
              className={cn(
                'w-full flex items-center gap-4 h-11 px-5 rounded-lg text-[15px] text-left transition-colors',
                s.id === section ? 'bg-primary text-primary-foreground font-medium' : 'text-navy-foreground/90 hover:bg-navy-foreground/10',
              )}
            >
              <s.icon className="h-5 w-5 shrink-0" />
              <span className="flex-1 truncate">{s.label}</span>
              {badge(s.id) > 0 && <span className="h-5 min-w-[20px] px-1 rounded-full bg-destructive text-destructive-foreground text-[11px] font-bold flex items-center justify-center">{badge(s.id)}</span>}
            </button>
          ))}
        </nav>
      </aside>

      <div className="flex-1 min-w-0">
        <header className="lg:hidden sticky top-0 z-40 bg-card border-b border-border" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
          <div className="px-3 py-2.5 flex items-center gap-2">
            <button onClick={() => navigate(-1)} aria-label="Retour" className="p-1.5 rounded-full hover:bg-muted"><ArrowLeft className="h-5 w-5 text-foreground" /></button>
            <h1 className="text-base font-bold flex-1 text-foreground">Administration</h1>
            <Link to="/" aria-label="Accueil" className="p-1.5 rounded-full hover:bg-muted"><Home className="h-5 w-5 text-foreground" /></Link>
          </div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar px-3 pb-2.5">
            {SECTIONS.map(s => (
              <button
                key={s.id}
                onClick={() => go(s.id)}
                className={cn('shrink-0 h-8 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 border', s.id === section ? 'bg-primary text-primary-foreground border-primary' : 'bg-card text-foreground border-border')}
              >
                <s.icon className="h-3.5 w-3.5" />{s.label}
                {badge(s.id) > 0 && <span className="h-4 min-w-[16px] px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] flex items-center justify-center">{badge(s.id)}</span>}
              </button>
            ))}
          </div>
        </header>

        <main className="px-4 lg:px-8 py-5 lg:py-8 max-w-[1400px]">
          <div className="hidden lg:flex items-center gap-3 mb-6">
            <current.icon className="h-7 w-7 text-primary" />
            <h1 className="text-[28px] font-bold text-navy dark:text-foreground">{current.label}</h1>
          </div>
          {section === 'apercu' && <Overview go={go} pending={requests?.length || 0} />}
          {section === 'utilisateurs' && <UsersSection users={users} />}
          {section === 'offres' && <OffreImmo />}
          {section === 'annonces' && <ListingsSection users={users || []} />}
          {section === 'groupes' && <GroupsSection users={users || []} />}
          {section === 'demandes' && <RequestsSection requests={requests} users={users || []} />}
          {section === 'accueil' && <HomeLayoutSection />}
          {section === 'villes' && <CitiesSection />}
          {section === 'slider' && <SliderSection />}
          {section === 'contenus' && <ContentSection />}
        </main>
      </div>
    </div>
  );
}

/* ---------- Vue d'ensemble ---------- */
function Stat({ icon: Icon, label, value, onClick }: { icon: any; label: string; value: number; onClick?: () => void }) {
  const Tag: any = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} className={cn(card, 'p-4 flex items-center gap-3 text-left', onClick && 'hover:border-primary/50 transition')}>
      <span className="h-11 w-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"><Icon className="h-5 w-5" /></span>
      <span className="min-w-0">
        <span className="block text-[11px] uppercase tracking-wide text-muted-foreground truncate">{label}</span>
        <span className="block text-2xl font-bold text-foreground leading-tight">{value}</span>
      </span>
    </Tag>
  );
}

function Overview({ go, pending }: { go: (s: SectionId) => void; pending: number }) {
  const { data: stats, isLoading, isError } = useQuery({
    queryKey: ['admin_dashboard_stats'],
    queryFn: async () => {
      const day = startOf('day'), week = startOf('week'), month = startOf('month');
      const [listingsDay, listingsWeek, listingsMonth, listingsTotal, signupsDay, signupsMonth, signupsTotal, groupsTotal, contactsTotal, takesTotal, featured] = await Promise.all([
        countSince('listings', day), countSince('listings', week), countSince('listings', month), countSince('listings', null),
        countSince('profiles', day), countSince('profiles', month), countSince('profiles', null),
        countSince('groups', null), countSince('imported_contacts', null), countSince('listing_takes', null),
        supabase.from('listings').select('id', { count: 'exact', head: true }).eq('is_featured', true).then(r => r.count || 0),
      ]);
      return { listingsDay, listingsWeek, listingsMonth, listingsTotal, signupsDay, signupsMonth, signupsTotal, groupsTotal, contactsTotal, takesTotal, featured };
    },
    refetchInterval: 60_000,
  });

  if (isError) return <p className="text-sm text-destructive">Les statistiques n'ont pas pu être chargées. Vérifiez votre connexion puis réessayez.</p>;
  if (isLoading || !stats) return <div className="py-10 text-center"><Loader2 className="h-6 w-6 animate-spin text-primary mx-auto" /></div>;

  const Title = ({ children }: any) => <h2 className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-2">{children}</h2>;
  return (
    <div className="space-y-6">
      <section>
        <Title>Publications</Title>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat icon={FileText} label="Aujourd'hui" value={stats.listingsDay} />
          <Stat icon={FileText} label="Cette semaine" value={stats.listingsWeek} />
          <Stat icon={FileText} label="Ce mois" value={stats.listingsMonth} />
          <Stat icon={TrendingUp} label="Total" value={stats.listingsTotal} onClick={() => go('annonces')} />
        </div>
      </section>
      <section>
        <Title>Inscriptions</Title>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat icon={Users} label="Aujourd'hui" value={stats.signupsDay} />
          <Stat icon={Users} label="Ce mois" value={stats.signupsMonth} />
          <Stat icon={TrendingUp} label="Total" value={stats.signupsTotal} onClick={() => go('utilisateurs')} />
        </div>
      </section>
      <section>
        <Title>Activité globale</Title>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat icon={Layers} label="Groupes" value={stats.groupsTotal} onClick={() => go('groupes')} />
          <Stat icon={UserPlus} label="Demandes en attente" value={pending} onClick={() => go('demandes')} />
          <Stat icon={Sparkles} label="Annonces en vedette" value={stats.featured} onClick={() => go('annonces')} />
          <Stat icon={Check} label="Annonces prises" value={stats.takesTotal} />
          <Stat icon={Users} label="Contacts importés" value={stats.contactsTotal} />
        </div>
      </section>
    </div>
  );
}

/* ---------- Recherche partagée ---------- */
function SearchBox({ placeholder }: { placeholder: string }) {
  const [params, setParams] = useSearchParams();
  return (
    <div className="relative mb-4 max-w-md">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <input
        value={params.get('q') || ''}
        onChange={e => setParams(prev => { const n = new URLSearchParams(prev); e.target.value ? n.set('q', e.target.value) : n.delete('q'); return n; }, { replace: true })}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cn(input, 'w-full pl-9')}
      />
    </div>
  );
}
const useQ = () => (useSearchParams()[0].get('q') || '').trim();
const Empty = ({ children }: any) => <p className="py-8 text-center text-sm text-muted-foreground">{children}</p>;
const Loading = () => <div className="py-10 text-center"><Loader2 className="h-6 w-6 animate-spin text-primary mx-auto" /></div>;

/* ---------- Utilisateurs ---------- */
function UsersSection({ users }: { users?: any[] }) {
  const q = useQ().toLowerCase();
  const list = useMemo(() => (users || []).filter(u => !q || `${fullName(u)} ${u.email || ''} ${u.phone || ''}`.toLowerCase().includes(q)), [users, q]);
  return (
    <>
      <SearchBox placeholder="Rechercher un nom, un email, un téléphone" />
      <p className="text-xs text-muted-foreground mb-3">
        Deux types de compte : <b>Admin</b> et <b>Agent</b> (un agent peut être Premium, avec 5 étoiles). Seul un administrateur peut changer le type et les étoiles d'un compte.
      </p>
      {!users ? <Loading /> : list.length === 0 ? <Empty>Aucun utilisateur trouvé.</Empty> : (
        <div className={cn(card, 'divide-y divide-border')}>
          {list.map(u => <UserRow key={u.user_id} u={u} />)}
        </div>
      )}
    </>
  );
}

function UserRow({ u }: { u: any }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const isSelf = user?.id === u.user_id;
  const current: AccountType = u.is_admin ? 'admin' : ((u.account_type as AccountType) || 'agent');
  const meta = TYPE_META[current] || TYPE_META.agent;
  const [imp, setImp] = useState(false);
  const stars = current === 'agent' ? (u.stars || 0) : 5;
  const showStars = u.show_stars !== false;
  const refresh = () => { qc.invalidateQueries({ queryKey: ['admin_users'] }); qc.invalidateQueries({ queryKey: ['profile'] }); };

  const patch = async (values: Record<string, unknown>, ok: string) => {
    const { error } = await supabase.from('profiles').update(values as any).eq('user_id', u.user_id);
    if (error) return fail(error);
    toast({ title: ok });
    refresh();
  };

  const loginAs = async () => {
    if (!confirm(`Se connecter en tant que "${fullName(u) || u.email}" ?\n\nVotre session admin sera remplacée.`)) return;
    setImp(true);
    try {
      const { data, error } = await supabase.functions.invoke('admin-impersonate', { body: { target_user_id: u.user_id } });
      if (error) throw error;
      if (!data?.email || !data?.token_hash) throw new Error('Réponse invalide');
      const { error: vErr } = await supabase.auth.verifyOtp({ type: 'magiclink', email: data.email, token_hash: data.token_hash } as any);
      if (vErr) throw vErr;
      window.location.href = '/';
    } catch (e: any) { fail(e); } finally { setImp(false); }
  };

  return (
    <div className="p-3 lg:px-5 flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="min-w-0 flex-1 basis-[220px]">
        <p className="text-sm font-semibold text-foreground truncate flex items-center gap-2">
          {fullName(u) || '— sans nom —'}
          <span className={cn('inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full border font-medium', meta.cls)}><meta.icon className="h-3 w-3" />{meta.label}</span>
          {isSelf && <span className="text-[10px] text-muted-foreground">(vous)</span>}
        </p>
        <p className="text-xs text-muted-foreground truncate">{[u.email, u.phone].filter(Boolean).join(' · ') || '—'} · inscrit le {new Date(u.created_at).toLocaleDateString('fr-FR')}</p>
      </div>
      <select
        value={current}
        disabled={isSelf}
        aria-label={`Type de compte de ${fullName(u) || u.email}`}
        onChange={e => {
          const val = e.target.value as AccountType;
          if (val === 'admin' && !confirm(`Donner tous les droits d'administrateur à "${fullName(u) || u.email}" ?`)) return;
          patch(val === 'agent_premium' ? { account_type: val, stars: 5 } : { account_type: val }, 'Type de compte mis à jour');
        }}
        className="h-9 text-xs bg-muted rounded-lg border border-border px-2 text-foreground disabled:opacity-50"
      >
        <option value="agent">Agent</option>
        <option value="agent_premium">Agent Premium</option>
        <option value="admin">Admin</option>
      </select>
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map(n => (
          <button key={n} disabled={current !== 'agent'} onClick={() => patch({ stars: n === stars ? n - 1 : n }, `${n === stars ? n - 1 : n} étoile(s)`)} aria-label={`${n} étoile${n > 1 ? 's' : ''}`} className="p-0.5 disabled:cursor-not-allowed">
            <Star className={cn('h-5 w-5', n <= stars ? 'fill-warm text-warm' : 'text-muted-foreground/40')} />
          </button>
        ))}
      </div>
      <button
        onClick={() => patch({ show_stars: !showStars }, showStars ? 'Étoiles masquées dans les groupes' : 'Étoiles visibles dans les groupes')}
        className={cn('h-8 px-2.5 text-[11px] rounded-full border font-medium', showStars ? 'bg-success/10 text-success border-success/30' : 'bg-muted text-muted-foreground border-border')}
      >
        {showStars ? '★ visibles' : '★ masquées'}
      </button>
      <Link to={`/contact/${u.user_id}`} aria-label="Voir le profil" title="Voir le profil" className="h-8 w-8 rounded-lg hover:bg-muted flex items-center justify-center text-foreground"><Eye className="h-4 w-4" /></Link>
      {!isSelf && (
        <button onClick={loginAs} disabled={imp} aria-label="Se connecter en tant que" title="Se connecter en tant que" className="h-8 w-8 rounded-lg hover:bg-primary/10 text-primary flex items-center justify-center">
          {imp ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
        </button>
      )}
    </div>
  );
}

/* ---------- Annonces ---------- */
function ListingsSection({ users }: { users: any[] }) {
  const q = useQ();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin_listings', q],
    queryFn: async () => {
      let query = supabase.from('listings')
        .select('id, title, created_at, user_id, is_featured, images, group_id, groups(name), cities(name)')
        .order('created_at', { ascending: false }).order('id').limit(100);
      if (q) query = query.ilike('title', `%${q.replace(/[%_]/g, m => `\\${m}`)}%`);
      const { data, error } = await query;
      if (error) throw error;
      return (data as any[]) || [];
    },
  });
  return (
    <>
      <SearchBox placeholder="Rechercher une annonce par titre" />
      {isError ? <Empty>Les annonces n'ont pas pu être chargées.</Empty> : isLoading ? <Loading /> : !data?.length ? <Empty>Aucune annonce trouvée.</Empty> : (
        <>
          <div className={cn(card, 'divide-y divide-border')}>
            {data.map(l => <ListingRow key={l.id} l={l} users={users} />)}
          </div>
          {data.length === 100 && <p className="mt-3 text-xs text-muted-foreground">Les 100 annonces les plus récentes sont affichées. Utilisez la recherche pour en trouver d'autres.</p>}
        </>
      )}
    </>
  );
}

function ListingRow({ l, users }: { l: any; users: any[] }) {
  const qc = useQueryClient();
  const del = useDeleteListing();
  const refresh = () => { qc.invalidateQueries({ queryKey: ['admin_listings'] }); qc.invalidateQueries({ queryKey: ['featured_listings'] }); qc.invalidateQueries({ queryKey: ['admin_dashboard_stats'] }); };
  const patch = async (values: Record<string, unknown>, ok: string) => {
    const { error } = await supabase.from('listings').update(values as any).eq('id', l.id);
    if (error) return fail(error);
    toast({ title: ok });
    refresh();
  };
  return (
    <div className="p-3 lg:px-5 flex flex-wrap items-center gap-x-4 gap-y-2">
      <span className="h-14 w-20 bg-muted overflow-hidden shrink-0">
        {l.images?.[0] && <img src={l.images[0]} alt="" loading="lazy" className="h-full w-full object-cover" />}
      </span>
      <div className="min-w-0 flex-1 basis-[220px]">
        <p className="text-sm font-semibold text-foreground truncate">{l.title}</p>
        <p className="text-xs text-muted-foreground truncate">
          {[l.groups?.name, l.cities?.name, new Date(l.created_at).toLocaleDateString('fr-FR')].filter(Boolean).join(' · ')}
        </p>
        <button onClick={() => navigator.clipboard?.writeText(l.id).then(() => toast({ title: 'ID copié' })).catch(() => {})} title="Copier l'ID" className="mt-0.5 text-[10px] font-mono text-muted-foreground bg-muted rounded px-1.5 py-0.5">
          ID #{l.id.slice(0, 8)}
        </button>
      </div>
      <select
        value={l.user_id}
        aria-label="Auteur de l'annonce"
        onChange={e => patch({ user_id: e.target.value }, 'Auteur mis à jour')}
        className="h-9 text-xs bg-muted rounded-lg border border-border px-2 text-foreground max-w-[180px]"
      >
        {!users.find(u => u.user_id === l.user_id) && <option value={l.user_id}>— Auteur inconnu —</option>}
        {users.map(u => <option key={u.user_id} value={u.user_id}>{fullName(u) || u.phone || u.email || u.user_id.slice(0, 8)}</option>)}
      </select>
      <button
        onClick={() => patch({ is_featured: !l.is_featured }, l.is_featured ? 'Retirée de la vedette' : 'Mise en vedette')}
        className={cn('h-8 px-2.5 text-[11px] rounded-full border font-medium flex items-center gap-1', l.is_featured ? 'bg-warm/15 text-warm border-warm/40' : 'bg-muted text-muted-foreground border-border')}
      >
        <Sparkles className="h-3 w-3" />{l.is_featured ? 'En vedette' : 'Mettre en vedette'}
      </button>
      <Link to={`/listing/${l.id}`} aria-label="Aperçu" title="Aperçu" className="h-8 w-8 rounded-lg hover:bg-muted flex items-center justify-center text-foreground"><Eye className="h-4 w-4" /></Link>
      <button
        aria-label="Supprimer l'annonce" title="Supprimer"
        disabled={del.isPending}
        onClick={() => { if (confirm(`Supprimer définitivement l'annonce "${l.title}" ?`)) del.mutate(l.id, { onSuccess: () => { toast({ title: 'Annonce supprimée' }); refresh(); }, onError: fail }); }}
        className="h-8 w-8 rounded-lg hover:bg-destructive/10 text-destructive flex items-center justify-center"
      ><Trash2 className="h-4 w-4" /></button>
    </div>
  );
}

/* ---------- Groupes ---------- */
function GroupsSection({ users }: { users: any[] }) {
  const q = useQ().toLowerCase();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin_groups'],
    queryFn: async () => {
      const { data, error } = await supabase.from('groups')
        .select('id, name, image_url, created_by, created_at, visibility_stars, group_members(count), listings(count)')
        .order('created_at', { ascending: false }).order('id');
      if (error) throw error;
      return (data as any[]) || [];
    },
  });
  const list = (data || []).filter(g => !q || g.name.toLowerCase().includes(q));
  return (
    <>
      <SearchBox placeholder="Rechercher un groupe" />
      <p className="text-xs text-muted-foreground mb-3">Les étoiles (1 à 3) règlent la position du groupe dans les recherches. Dans un groupe, un agent est soit créateur, soit membre.</p>
      {isError ? <Empty>Les groupes n'ont pas pu être chargés.</Empty> : isLoading ? <Loading /> : !list.length ? <Empty>Aucun groupe trouvé.</Empty> : (
        <div className={cn(card, 'divide-y divide-border')}>
          {list.map(g => <GroupRow key={g.id} g={g} creator={users.find(u => u.user_id === g.created_by)} />)}
        </div>
      )}
    </>
  );
}

function GroupRow({ g, creator }: { g: any; creator?: any }) {
  const qc = useQueryClient();
  const del = useDeleteGroup();
  const stars = g.visibility_stars || 1;
  const refresh = () => ['admin_groups', 'all_groups', 'my_groups', 'search_groups', 'admin_dashboard_stats'].forEach(k => qc.invalidateQueries({ queryKey: [k] }));
  const setStars = async (val: number) => {
    const { error } = await supabase.from('groups').update({ visibility_stars: val }).eq('id', g.id);
    if (error) return fail(error);
    toast({ title: `Visibilité : ${'★'.repeat(val)}` });
    refresh();
  };
  return (
    <div className="p-3 lg:px-5 flex flex-wrap items-center gap-x-4 gap-y-2">
      <span className="h-11 w-11 rounded-full bg-primary/10 text-primary overflow-hidden flex items-center justify-center font-bold shrink-0">
        {g.image_url ? <img src={g.image_url} alt="" loading="lazy" className="h-full w-full object-cover" /> : g.name[0]?.toUpperCase()}
      </span>
      <div className="min-w-0 flex-1 basis-[220px]">
        <p className="text-sm font-semibold text-foreground truncate">{g.name}</p>
        <p className="text-xs text-muted-foreground truncate">
          Créé par {fullName(creator) || 'inconnu'} · {g.group_members?.[0]?.count ?? 0} membre(s) · {g.listings?.[0]?.count ?? 0} annonce(s)
        </p>
      </div>
      <div className="flex items-center gap-0.5">
        {[1, 2, 3].map(n => (
          <button key={n} onClick={() => setStars(n)} aria-label={`Visibilité ${n} étoile${n > 1 ? 's' : ''}`} className="p-0.5">
            <Star className={cn('h-5 w-5', n <= stars ? 'fill-warm text-warm' : 'text-muted-foreground/40')} />
          </button>
        ))}
      </div>
      <Link to={`/group/${g.id}`} className="h-8 px-3 rounded-lg border border-border text-xs font-medium text-foreground flex items-center gap-1.5 hover:bg-muted"><ExternalLink className="h-3.5 w-3.5" />Ouvrir</Link>
      <Link to={`/group/${g.id}/members`} className="h-8 px-3 rounded-lg border border-border text-xs font-medium text-foreground flex items-center gap-1.5 hover:bg-muted"><Users className="h-3.5 w-3.5" />Membres</Link>
      <button
        aria-label="Supprimer le groupe" title="Supprimer"
        disabled={del.isPending}
        onClick={() => { if (confirm(`Supprimer définitivement le groupe "${g.name}" et toutes ses annonces ?`)) del.mutate(g.id, { onSuccess: () => { toast({ title: 'Groupe supprimé' }); refresh(); }, onError: fail }); }}
        className="h-8 w-8 rounded-lg hover:bg-destructive/10 text-destructive flex items-center justify-center"
      ><Trash2 className="h-4 w-4" /></button>
    </div>
  );
}

/* ---------- Demandes d'adhésion ---------- */
function RequestsSection({ requests, users }: { requests?: any[]; users: any[] }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const respond = async (r: any, accept: boolean) => {
    setBusy(r.id);
    try {
      if (accept) {
        const { error } = await supabase.from('group_members').upsert({ group_id: r.group_id, user_id: r.user_id }, { onConflict: 'group_id,user_id', ignoreDuplicates: true });
        if (error) throw error;
      }
      const { error } = await supabase.from('group_join_requests').update({ status: accept ? 'accepted' : 'rejected' }).eq('id', r.id);
      if (error) throw error;
      toast({ title: accept ? 'Demande acceptée' : 'Demande refusée' });
      ['admin_join_requests', 'admin_groups', 'my_join_request_counts'].forEach(k => qc.invalidateQueries({ queryKey: [k] }));
    } catch (e) { fail(e); } finally { setBusy(null); }
  };
  if (!requests) return <Loading />;
  if (!requests.length) return <Empty>Aucune demande d'adhésion en attente.</Empty>;
  return (
    <div className={cn(card, 'divide-y divide-border')}>
      {requests.map(r => {
        const u = users.find(x => x.user_id === r.user_id);
        return (
          <div key={r.id} className="p-3 lg:px-5 flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="min-w-0 flex-1 basis-[220px]">
              <p className="text-sm font-semibold text-foreground truncate">{fullName(u) || 'Agent'} → {r.groups?.name || 'Groupe'}</p>
              <p className="text-xs text-muted-foreground truncate">{[u?.phone, r.message, new Date(r.created_at).toLocaleDateString('fr-FR')].filter(Boolean).join(' · ')}</p>
            </div>
            <button disabled={busy === r.id} onClick={() => respond(r, true)} className="h-8 px-3 rounded-lg bg-success text-success-foreground text-xs font-semibold flex items-center gap-1.5"><Check className="h-3.5 w-3.5" />Accepter</button>
            <button disabled={busy === r.id} onClick={() => respond(r, false)} className="h-8 px-3 rounded-lg border border-border text-xs font-semibold text-foreground flex items-center gap-1.5 hover:bg-muted"><X className="h-3.5 w-3.5" />Refuser</button>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Villes ---------- */
function CitiesSection() {
  const qc = useQueryClient();
  const { data: cities, isLoading } = useCities();
  const [name, setName] = useState('');
  const [province, setProvince] = useState('');
  const refresh = () => qc.invalidateQueries({ queryKey: ['cities'] });

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const { error } = await supabase.from('cities' as any).insert({ name: name.trim(), province: province.trim() });
    if (error) return fail(error);
    setName(''); setProvince('');
    toast({ title: 'Ville ajoutée' });
    refresh();
  };
  return (
    <>
      <form onSubmit={add} className="flex flex-wrap gap-2 mb-4">
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Nom de la ville" aria-label="Nom de la ville" maxLength={80} className={cn(input, 'flex-1 min-w-[160px] max-w-xs')} />
        <input value={province} onChange={e => setProvince(e.target.value)} placeholder="Province" aria-label="Province" maxLength={80} className={cn(input, 'flex-1 min-w-[160px] max-w-xs')} />
        <button type="submit" disabled={!name.trim()} className="h-10 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold flex items-center gap-1.5 disabled:opacity-50"><Plus className="h-4 w-4" />Ajouter</button>
      </form>
      {isLoading ? <Loading /> : !cities?.length ? <Empty>Aucune ville enregistrée.</Empty> : (
        <div className={cn(card, 'divide-y divide-border')}>
          {(cities as any[]).map(c => <CityRow key={c.id} c={c} onChange={refresh} />)}
        </div>
      )}
    </>
  );
}

function CityRow({ c, onChange }: { c: any; onChange: () => void }) {
  const [name, setName] = useState(c.name);
  const [province, setProvince] = useState(c.province || '');
  const dirty = name.trim() !== c.name || province.trim() !== (c.province || '');
  const save = async () => {
    const { error } = await supabase.from('cities' as any).update({ name: name.trim(), province: province.trim() }).eq('id', c.id);
    if (error) return fail(error);
    toast({ title: 'Ville mise à jour' });
    onChange();
  };
  const remove = async () => {
    if (!confirm(`Supprimer la ville "${c.name}" ? Les annonces liées n'auront plus de ville.`)) return;
    const { error } = await supabase.from('cities' as any).delete().eq('id', c.id);
    if (error) return fail(error);
    toast({ title: 'Ville supprimée' });
    onChange();
  };
  return (
    <div className="p-2.5 lg:px-5 flex flex-wrap items-center gap-2">
      <input value={name} onChange={e => setName(e.target.value)} aria-label={`Nom de ${c.name}`} maxLength={80} className={cn(input, 'h-9 flex-1 min-w-[140px]')} />
      <input value={province} onChange={e => setProvince(e.target.value)} aria-label={`Province de ${c.name}`} maxLength={80} className={cn(input, 'h-9 flex-1 min-w-[140px]')} />
      <button onClick={save} disabled={!dirty || !name.trim()} aria-label={`Enregistrer ${c.name}`} className="h-9 w-9 rounded-lg bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-30"><Save className="h-4 w-4" /></button>
      <button onClick={remove} aria-label={`Supprimer ${c.name}`} className="h-9 w-9 rounded-lg hover:bg-destructive/10 text-destructive flex items-center justify-center"><Trash2 className="h-4 w-4" /></button>
    </div>
  );
}

/* ---------- Slider ---------- */
function SliderSection() {
  const { data: banners, isLoading } = useAllSliderBanners();
  const create = useCreateBanner();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadBannerImage(file);
      await create.mutateAsync({ image_url: url, sort_order: banners?.length || 0 });
      toast({ title: 'Image ajoutée au slider' });
    } catch (err) { fail(err); } finally { setUploading(false); }
  };
  return (
    <>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
      <button onClick={() => fileRef.current?.click()} disabled={uploading} className="mb-4 h-10 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold flex items-center gap-1.5 disabled:opacity-50">
        {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}Ajouter une image
      </button>
      {isLoading ? <Loading /> : !banners?.length ? <Empty>Aucune image dans le slider.</Empty> : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {banners.map((b: any) => <BannerCard key={b.id} b={b} />)}
        </div>
      )}
    </>
  );
}

function BannerCard({ b }: { b: any }) {
  const update = useUpdateBanner();
  const del = useDeleteBanner();
  const [caption, setCaption] = useState(b.caption || '');
  const [link, setLink] = useState(b.link_url || '');
  const dirty = caption !== (b.caption || '') || link !== (b.link_url || '');
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadBannerImage(file);
      await update.mutateAsync({ id: b.id, image_url: url });
      toast({ title: 'Image remplacée' });
    } catch (err) { fail(err); } finally { setUploading(false); }
  };
  return (
    <div className={cn(card, 'overflow-hidden')}>
      <div className="relative">
        <img src={b.image_url} alt={b.caption || ''} loading="lazy" className={cn('w-full aspect-[21/9] object-cover', !b.active && 'opacity-40')} />
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
        <button onClick={() => fileRef.current?.click()} disabled={uploading} className="absolute right-2 bottom-2 h-8 px-3 rounded-lg bg-card/95 border border-border text-xs font-semibold text-foreground flex items-center gap-1.5 shadow disabled:opacity-60">
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}Changer l'image
        </button>
      </div>
      <div className="p-3 space-y-2">
        <input value={caption} onChange={e => setCaption(e.target.value)} placeholder="Texte affiché sur l'image" aria-label="Texte affiché sur l'image" maxLength={160} className={cn(input, 'w-full h-9')} />
        <input value={link} onChange={e => setLink(e.target.value)} placeholder="Lien (https://...)" aria-label="Lien" maxLength={500} className={cn(input, 'w-full h-9')} />
        <div className="flex items-center gap-2">
          <button
            onClick={() => update.mutate({ id: b.id, active: !b.active }, { onSuccess: () => toast({ title: b.active ? 'Image masquée' : 'Image affichée' }), onError: fail })}
            className={cn('h-8 px-3 text-xs rounded-full border font-medium', b.active ? 'bg-success/10 text-success border-success/30' : 'bg-muted text-muted-foreground border-border')}
          >{b.active ? 'Affichée' : 'Masquée'}</button>
          <button
            disabled={!dirty || update.isPending}
            onClick={() => update.mutate({ id: b.id, caption, link_url: link }, { onSuccess: () => toast({ title: 'Image mise à jour' }), onError: fail })}
            className="h-8 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-semibold flex items-center gap-1.5 disabled:opacity-30"
          ><Save className="h-3.5 w-3.5" />Enregistrer</button>
          <button
            aria-label="Supprimer l'image"
            onClick={() => { if (confirm('Supprimer cette image du slider ?')) del.mutate(b.id, { onSuccess: () => toast({ title: 'Image supprimée' }), onError: fail }); }}
            className="ml-auto h-8 w-8 rounded-lg hover:bg-destructive/10 text-destructive flex items-center justify-center"
          ><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Pages & contenus ---------- */
const PAGES = [
  { slug: 'tuto', label: 'Tutoriel' },
  { slug: 'avantages', label: 'Pourquoi WhatHouse ?' },
  { slug: 'terms', label: 'Termes & Confidentialité' },
  { slug: 'confidentialite', label: 'Confidentialité' },
  { slug: 'cgu', label: "Conditions d'utilisation" },
  { slug: 'a-propos', label: 'À propos' },
];

function ContentSection() {
  return (
    <>
      <p className="text-xs text-muted-foreground mb-3">Ouvrez une page puis utilisez le bouton de modification qui s'y affiche pour les administrateurs.</p>
      <div className={cn(card, 'divide-y divide-border')}>
        {PAGES.map(p => (
          <Link key={p.slug} to={`/legal/${p.slug}`} className="p-3 lg:px-5 flex items-center gap-3 hover:bg-muted/40 transition">
            <BookOpen className="h-4 w-4 text-primary" />
            <span className="flex-1 text-sm font-medium text-foreground">{p.label}</span>
            <ExternalLink className="h-4 w-4 text-muted-foreground" />
          </Link>
        ))}
      </div>
    </>
  );
}
