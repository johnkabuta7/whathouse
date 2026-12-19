import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard, Home, Users, Building2, Bell, BarChart3, Settings, ShieldCheck, Crown, Search, ChevronDown,
  ArrowRight, Heart, Handshake, MapPin, Images, Share2, MessageCircle, CalendarDays, FileText, Plus, User as UserIcon,
} from 'lucide-react';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useMyListings, useIsAppAdmin, useProfile, useMyGroups, useUnreadCounts } from '@/hooks/use-data';
import { useMyTakeNotifications, useRealtimeTakeNotifications } from '@/hooks/use-takes';
import { useSiteBlocks, heroOf } from '@/hooks/use-site-blocks';
import { MyListingsPanel } from '@/components/profile/MyListingsPanel';
import { AppearancePanel, HelpPanel, PrefsPanel, ProfileEditForm, SecurityPanel } from '@/components/profile/SettingsPanels';
import OffreImmo from '@/pages/OffreImmo';
import { WhathouseLogo } from '@/components/DesktopHeader';
import { cn } from '@/lib/utils';
import heroAsset from '@/assets/dashboard-hero.jpg.asset.json';

type Stats = {
  listings: number;
  groups: number;
  takes: number;
  likes: number;
  monthly: { month: string; count: number }[];
  cities: { name: string; count: number }[];
};

function useDashboardStats() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['dashboard_stats', user?.id],
    queryFn: async (): Promise<Stats | null> => {
      const { data, error } = await (supabase as any).rpc('my_dashboard_stats');
      if (error) throw error;
      return (data as Stats) || null;
    },
    enabled: !!user,
    staleTime: 60_000,
  });
}

const PREMIUM_WHATSAPP = '243851987307';
const PIE_COLORS = ['hsl(var(--primary))', 'hsl(var(--success))', 'hsl(var(--warm))', 'hsl(var(--secondary))', 'hsl(var(--muted-foreground))'];
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const monthLabel = (ym: string) => MONTHS[Number(ym.slice(5, 7)) - 1] || ym;

const card = 'bg-card rounded-xl border border-border/60 shadow-sm';

function StatCard({ icon: Icon, tone, value, label, hint, loading }: { icon: any; tone: string; value: number; label: string; hint?: string; loading: boolean }) {
  return (
    <div className={cn(card, 'flex items-center gap-4 lg:gap-6 p-4 lg:p-6')}>
      <span className={cn('h-14 w-14 lg:h-[68px] lg:w-[68px] rounded-xl flex items-center justify-center shrink-0', tone)}>
        <Icon className="h-7 w-7 lg:h-9 lg:w-9" />
      </span>
      <div className="min-w-0 flex-1">
        {loading ? <Skeleton className="h-8 w-12 mb-1" /> : <p className="text-[28px] lg:text-[32px] leading-none font-bold text-navy dark:text-foreground">{value}</p>}
        <p className="mt-1.5 text-[14px] lg:text-[16px] text-navy/90 dark:text-foreground/80 truncate">{label}</p>
      </div>
      {hint && <span className="self-end text-[13px] font-semibold text-success whitespace-nowrap">{hint}</span>}
    </div>
  );
}

const SECTIONS = [
  { id: 'apercu', label: 'Tableau de bord', icon: LayoutDashboard },
  { id: 'annonces', label: 'Mes annonces', icon: FileText },
  { id: 'groupes', label: 'Mes groupes', icon: Users },
  { id: 'demandes', label: 'Mes demandes', icon: Building2 },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'statistiques', label: 'Statistiques', icon: BarChart3 },
  { id: 'parametres', label: 'Paramètres', icon: Settings },
] as const;
type SectionId = typeof SECTIONS[number]['id'];

function SettingsCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className={cn(card, 'p-5 lg:p-6')}>
      <h2 className="text-[17px] font-bold text-navy dark:text-foreground mb-3">{title}</h2>
      {children}
    </section>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const { data: stats, isLoading: statsLoading, isError: statsError } = useDashboardStats();
  const { data: listings, isLoading: listingsLoading } = useMyListings();
  const { data: takes, isLoading: takesLoading } = useMyTakeNotifications();
  useRealtimeTakeNotifications();
  const { data: groups, isLoading: groupsLoading } = useMyGroups();
  const { data: unreadCounts } = useUnreadCounts();
  const { data: isAdmin } = useIsAppAdmin();
  const { data: profile } = useProfile(user?.id || '');
  const { blocks } = useSiteBlocks();
  const hero = heroOf(blocks, 'dashboard_hero');

  const section: SectionId = SECTIONS.find(s => s.id === params.get('section'))?.id || 'apercu';
  const current = SECTIONS.find(s => s.id === section)!;
  // On reste sur la page : seule la partie de droite change.
  const go = (id: SectionId) => { setParams(id === 'apercu' ? {} : { section: id }); window.scrollTo({ top: 0 }); };

  const name = `${user?.profile?.first_name || ''} ${user?.profile?.last_name || ''}`.trim() || 'Mon profil';
  const isPremium = (profile as any)?.account_type === 'agent_premium';
  const thisMonth = stats?.monthly?.[stats.monthly.length - 1]?.count || 0;
  const takeCount = stats?.takes || 0;
  const badge = (id: SectionId) => (id === 'notifications' ? takeCount : 0);

  const monthly = (stats?.monthly || []).map(m => ({ label: monthLabel(m.month), annonces: m.count }));
  const cityTotal = (stats?.cities || []).reduce((s, c) => s + c.count, 0);
  const cityTop = (stats?.cities || []).slice(0, 4);
  const cityRest = (stats?.cities || []).slice(4).reduce((s, c) => s + c.count, 0);
  const cityData = cityRest > 0 ? [...cityTop, { name: 'Autres', count: cityRest }] : cityTop;

  const banner = (
        <section className="relative h-[210px] lg:h-[274px] rounded-xl overflow-hidden">
          <img src={hero.config?.image_url || heroAsset.url} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-card via-card/80 to-transparent w-full lg:w-[60%]" />
          <div className="relative h-full flex flex-col justify-center px-5 lg:px-9 max-w-[560px]">
            <h1 className="text-[26px] lg:text-[42px] leading-tight font-bold text-navy dark:text-foreground">{hero.title}</h1>
            <p className="mt-2 lg:mt-3 text-[15px] lg:text-[22px] leading-snug text-navy dark:text-foreground">{hero.config?.text}</p>
            <button type="button" onClick={() => go('annonces')} className="mt-4 lg:mt-5 self-start h-11 px-5 rounded-lg bg-navy text-navy-foreground text-[15px] font-medium flex items-center gap-3 hover:opacity-90 transition">
              Voir mes annonces<ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
  );
  const errorNote = (
    <>
        {statsError && (
          <p className="mt-4 text-sm text-destructive">Les statistiques n'ont pas pu être chargées. Vérifiez votre connexion puis réessayez.</p>
        )}
    </>
  );
  const statCards = (
        <section className="mt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <StatCard icon={Home} tone="bg-primary/10 text-primary" value={stats?.listings || 0} label="Annonces publiées" hint={thisMonth > 0 ? `↑ +${thisMonth} ce mois` : undefined} loading={statsLoading} />
          <StatCard icon={Heart} tone="bg-success/15 text-success" value={stats?.likes || 0} label="Likes reçus" loading={statsLoading} />
          <StatCard icon={Users} tone="bg-secondary/10 text-secondary" value={stats?.groups || 0} label="Groupes" loading={statsLoading} />
          <StatCard icon={Handshake} tone="bg-warm/15 text-warm" value={takeCount} label="Annonces prises" loading={statsLoading} />
        </section>
  );
  const myListingsCard = (
          <section className={cn(card, 'p-5 lg:p-7')}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[20px] lg:text-[22px] font-bold text-navy dark:text-foreground">Mes annonces</h2>
              <button type="button" onClick={() => go('annonces')} className="text-[15px] text-primary underline underline-offset-4 flex items-center gap-1.5">Voir tout<ArrowRight className="h-4 w-4" /></button>
            </div>
            {listingsLoading ? (
              <Skeleton className="h-[136px] rounded-lg" />
            ) : !listings || listings.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-sm text-muted-foreground">Vous n'avez pas encore publié d'annonce.</p>
                <Link to="/publish" className="mt-3 inline-flex h-10 px-5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold items-center gap-2">Publier une annonce<ArrowRight className="h-4 w-4" /></Link>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {listings.slice(0, 3).map((l: any) => (
                  <li key={l.id}>
                    <Link to={`/listing/${l.id}`} className="flex gap-4 lg:gap-6 py-3 first:pt-0 last:pb-0 hover:opacity-90 transition">
                      <span className="h-[96px] w-[130px] lg:h-[136px] lg:w-[228px] bg-muted overflow-hidden shrink-0">
                        {l.images?.[0] && <img src={l.images[0]} alt={l.title} loading="lazy" className="h-full w-full object-cover" />}
                      </span>
                      <span className="min-w-0 flex-1 py-1">
                        <span className="flex items-start gap-3">
                          <span className="text-[16px] lg:text-[19px] font-semibold text-navy dark:text-foreground line-clamp-2 leading-snug">{l.title}</span>
                          <span className="shrink-0 mt-0.5 text-[12px] font-semibold text-success bg-success/15 px-2 py-0.5 rounded-md">Active</span>
                        </span>
                        <span className="mt-1.5 flex items-center gap-2 text-[14px] text-muted-foreground">
                          <CalendarDays className="h-4 w-4" />Publiée le {new Date(l.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}
                        </span>
                        <span className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-[14px] text-navy/90 dark:text-foreground/80">
                          <span className="flex items-center gap-2"><Heart className="h-4 w-4" />{l.like_count} like{l.like_count > 1 ? 's' : ''}</span>
                          <span className="flex items-center gap-2"><Images className="h-4 w-4" />{(l.images || []).length} photo{(l.images || []).length > 1 ? 's' : ''}</span>
                          <span className="flex items-center gap-2"><Share2 className="h-4 w-4" />{l.shared_in_groups} groupe{l.shared_in_groups > 1 ? 's' : ''}</span>
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
  );
  const takesCard = (
          <section className={cn(card, 'p-5 lg:p-7')}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[20px] lg:text-[22px] font-bold text-navy dark:text-foreground">Dernières prises</h2>
              <button type="button" onClick={() => go('notifications')} className="text-[14px] text-primary flex items-center gap-1.5 hover:underline">Voir tout<ArrowRight className="h-4 w-4" /></button>
            </div>
            {takesLoading ? (
              <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-12 rounded-lg" />)}</div>
            ) : !takes || takes.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6">Quand un agent prend l'une de vos annonces, il apparaît ici avec un bouton WhatsApp.</p>
            ) : (
              <ul className="divide-y divide-border border-t border-border">
                {takes.slice(0, 4).map(t => {
                  const n = `${t.taker?.first_name || ''} ${t.taker?.last_name || ''}`.trim() || 'Agent';
                  const phone = (t.taker?.phone || '').replace(/[^0-9]/g, '');
                  return (
                    <li key={t.id} className="flex items-center gap-4 py-2.5">
                      <span className="h-12 w-12 rounded-full bg-primary/10 text-primary overflow-hidden flex items-center justify-center font-bold shrink-0">
                        {t.taker?.avatar_url ? <img src={t.taker.avatar_url} alt="" className="h-full w-full object-cover" /> : n[0]}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[16px] font-semibold text-navy dark:text-foreground truncate">{n}</span>
                        <span className="block text-[14px] text-muted-foreground truncate">{t.listing_title || 'Annonce'}</span>
                      </span>
                      <span className="hidden sm:block text-[13px] text-muted-foreground text-right shrink-0">
                        {new Date(t.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                      </span>
                      {phone && (
                        <a href={`https://wa.me/${phone}`} target="_blank" rel="noopener noreferrer" aria-label={`Contacter ${n} sur WhatsApp`}
                          className="h-9 w-9 rounded-full bg-success text-success-foreground flex items-center justify-center shrink-0 hover:opacity-90 transition">
                          <MessageCircle className="h-4 w-4" />
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
  );
  const evolutionCard = (
          <section className={cn(card, 'p-5 lg:p-7')}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[20px] lg:text-[22px] font-bold text-navy dark:text-foreground">Évolution de vos annonces</h2>
              <span className="text-[14px] text-navy dark:text-foreground border border-border rounded-lg px-3 py-1.5">12 derniers mois</span>
            </div>
            {statsLoading ? <Skeleton className="h-[220px] rounded-lg" /> : (
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthly} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="whArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.25} />
                        <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} tickLine={false} axisLine={false} />
                    <Tooltip
                      formatter={(v: number) => [v, 'Annonces']}
                      contentStyle={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 8, color: 'hsl(var(--popover-foreground))' }}
                    />
                    <Area type="monotone" dataKey="annonces" stroke="hsl(var(--primary))" strokeWidth={2.5} fill="url(#whArea)" dot={{ r: 3.5, fill: 'hsl(var(--primary))', strokeWidth: 0 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
  );
  const citiesCard = (
          <section className={cn(card, 'p-5 lg:p-7')}>
            <h2 className="text-[20px] lg:text-[22px] font-bold text-navy dark:text-foreground pb-3 border-b border-border">Répartition par ville</h2>
            {statsLoading ? <Skeleton className="h-[200px] rounded-lg mt-4" /> : cityTotal === 0 ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground py-8"><MapPin className="h-4 w-4" />Publiez une annonce en choisissant sa ville pour voir la répartition.</p>
            ) : (
              <div className="flex items-center gap-4 lg:gap-8 pt-4">
                <div className="h-[170px] w-[170px] shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={cityData} dataKey="count" nameKey="name" innerRadius={48} outerRadius={82} paddingAngle={1} stroke="none">
                        {cityData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="flex-1 min-w-0 space-y-3">
                  {cityData.map((c, i) => (
                    <li key={c.name} className="flex items-center gap-3 text-[16px] text-navy dark:text-foreground">
                      <span className="h-3 w-3 rounded-full shrink-0" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                      <span className="flex-1 truncate">{c.name}</span>
                      <span className="font-medium">{Math.round((c.count / cityTotal) * 100)} %</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
  );
  const twoCols = 'mt-4 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.68fr)] gap-4';

  return (
    <div className="flex min-h-[100dvh] bg-background">
      {/* Menu latéral — toujours visible sur grand écran */}
      <aside className="hidden lg:flex w-[244px] shrink-0 sticky top-0 h-[100dvh] flex-col bg-navy text-navy-foreground">
        <Link to="/" className="flex items-center gap-3.5 px-6 pt-6 pb-6">
          <WhathouseLogo className="h-11 w-11" />
          <span className="text-[19px] font-semibold">Whathouse</span>
        </Link>
        <nav className="px-2.5 space-y-1 overflow-y-auto no-scrollbar pb-4" aria-label="Menu du tableau de bord">
          <Link to="/" className="flex items-center gap-4 h-11 px-5 rounded-lg text-[15px] text-navy-foreground/90 hover:bg-navy-foreground/10 transition-colors">
            <Home className="h-5 w-5 shrink-0" />Accueil
          </Link>
          <p className="px-5 pt-4 pb-1.5 text-[11px] uppercase tracking-wider text-navy-foreground/50">Mon espace</p>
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
              {badge(s.id) > 0 && (
                <span className="h-5 min-w-[20px] px-1 rounded-full bg-destructive text-destructive-foreground text-[11px] font-bold flex items-center justify-center">
                  {badge(s.id) > 99 ? '99+' : badge(s.id)}
                </span>
              )}
            </button>
          ))}
          {isAdmin && (
            <>
              <p className="px-5 pt-4 pb-1.5 text-[11px] uppercase tracking-wider text-navy-foreground/50">Site</p>
              <Link to="/admin/dashboard" className="flex items-center gap-4 h-11 px-5 rounded-lg text-[15px] text-navy-foreground/90 hover:bg-navy-foreground/10 transition-colors">
                <ShieldCheck className="h-5 w-5 shrink-0" />Administration
              </Link>
            </>
          )}
        </nav>
        {!isPremium && (
          <div className="mt-auto m-4 rounded-xl border border-navy-foreground/15 bg-navy-foreground/5 p-4 text-center">
            <Crown className="h-7 w-7 mx-auto text-warm fill-warm" />
            <p className="mt-1.5 text-[15px] font-medium leading-snug">Passer à l'offre Premium</p>
            <a
              href={`https://wa.me/${PREMIUM_WHATSAPP}?text=${encodeURIComponent("Bonjour, je souhaite passer à l'offre Premium sur WhatHouse.")}`}
              target="_blank" rel="noopener noreferrer"
              className="mt-3 h-9 rounded-lg bg-warm text-navy text-[14px] font-semibold flex items-center justify-center hover:opacity-90 transition"
            >
              Découvrir
            </a>
          </div>
        )}
      </aside>

      <div className="flex-1 min-w-0">
        {/* Barre du haut — reste en place pendant le défilement */}
        <header className="sticky top-0 z-30 bg-background/95 backdrop-blur border-b border-border/60 px-4 lg:px-8" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
          <div className="flex items-center gap-3 lg:gap-6 h-[64px] lg:h-[72px]">
            <h1 className="hidden lg:flex items-center gap-3 text-[22px] font-bold text-navy dark:text-foreground shrink-0 w-[250px]">
              <current.icon className="h-6 w-6 text-primary" />{current.label}
            </h1>
            <form
              role="search"
              onSubmit={e => { e.preventDefault(); if (q.trim()) navigate(`/?q=${encodeURIComponent(q)}`); }}
              className="relative flex-1 max-w-[520px]"
            >
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-navy dark:text-muted-foreground" />
              <input
                value={q}
                onChange={e => setQ(e.target.value)}
                placeholder="Rechercher une annonce, un groupe..."
                aria-label="Rechercher une annonce, un groupe"
                className="w-full h-11 rounded-full bg-card border border-border pl-12 pr-4 text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </form>
            <button onClick={() => go('notifications')} aria-label="Notifications" className="relative ml-auto p-2 rounded-full hover:bg-muted transition">
              <Bell className="h-6 w-6 text-navy dark:text-foreground" />
              {takeCount > 0 && <span className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-destructive ring-2 ring-background" />}
            </button>
            <button onClick={() => go('parametres')} className="flex items-center gap-3 shrink-0" aria-label="Mon compte">
              <span className="h-10 w-10 rounded-full bg-primary/10 text-primary overflow-hidden flex items-center justify-center font-bold">
                {user?.profile?.avatar_url ? <img src={user.profile.avatar_url} alt="" className="h-full w-full object-cover" /> : name[0]?.toUpperCase()}
              </span>
              <span className="hidden sm:flex items-center gap-1.5 text-[15px] font-medium text-navy dark:text-foreground">
                <span className="max-w-[160px] truncate">{name}</span><ChevronDown className="h-4 w-4" />
              </span>
            </button>
          </div>
          {/* Rubriques — téléphone */}
          <div className="lg:hidden flex gap-1.5 overflow-x-auto no-scrollbar pb-2.5">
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

        <main className="px-4 lg:px-8 py-5 lg:py-6 max-w-[1500px]">
          {section === 'apercu' && (
            <>
              {banner}
              {errorNote}
              {statCards}
              <div className={twoCols}>
                {myListingsCard}
                {takesCard}
                {evolutionCard}
                {citiesCard}
              </div>
            </>
          )}

          {section === 'annonces' && (
            <section className={cn(card, 'p-4 lg:p-7')}>
              <div className="flex items-center justify-between gap-3 mb-4">
                <p className="text-sm text-muted-foreground">Modifiez, supprimez et suivez vos publications, vos favoris et vos brouillons.</p>
                <Link to="/publish" className="shrink-0 h-10 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold flex items-center gap-2 hover:opacity-90 transition">
                  <Plus className="h-4 w-4" />Publier
                </Link>
              </div>
              <div className="max-w-3xl"><MyListingsPanel /></div>
            </section>
          )}

          {section === 'groupes' && (
            <>
              <div className="flex items-center justify-between gap-3 mb-4">
                <p className="text-sm text-muted-foreground">Les groupes dont vous êtes membre.</p>
                <Link to="/create-group" className="shrink-0 h-10 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold flex items-center gap-2 hover:opacity-90 transition">
                  <Plus className="h-4 w-4" />Créer un groupe
                </Link>
              </div>
              {groupsLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">{[1, 2, 3].map(i => <Skeleton key={i} className="h-[92px] rounded-xl" />)}</div>
              ) : !groups || groups.length === 0 ? (
                <div className={cn(card, 'p-8 text-center text-sm text-muted-foreground')}>Vous n'êtes dans aucun groupe pour le moment.</div>
              ) : (
                <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {(groups as any[]).map(g => {
                    const unread = (unreadCounts || {})[g.id] || 0;
                    return (
                      <li key={g.id}>
                        <Link to={`/group/${g.id}`} className={cn(card, 'flex items-center gap-4 p-4 hover:border-primary/50 transition')}>
                          <span className="h-14 w-14 rounded-xl bg-primary/10 text-primary overflow-hidden flex items-center justify-center shrink-0">
                            {g.image_url ? <img src={g.image_url} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Users className="h-6 w-6" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[16px] font-semibold text-navy dark:text-foreground truncate">{g.name}</span>
                            <span className="block text-[13px] text-muted-foreground truncate">{g.description || 'Groupe immobilier'}</span>
                          </span>
                          {unread > 0 && <span className="h-6 min-w-[24px] px-1.5 rounded-full bg-primary text-primary-foreground text-[12px] font-bold flex items-center justify-center">{unread}</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}

          {section === 'demandes' && (
            <section className={cn(card, 'overflow-hidden h-[calc(100dvh-190px)] lg:h-[calc(100dvh-130px)] min-h-[480px]')}>
              <OffreImmo />
            </section>
          )}

          {section === 'notifications' && (
            <section className={cn(card, 'p-4 lg:p-7')}>
              <p className="text-sm text-muted-foreground mb-3">Quand un agent prend l'une de vos annonces, il apparaît ici avec un bouton WhatsApp.</p>
              {takesLoading ? (
                <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-14 rounded-lg" />)}</div>
              ) : !takes || takes.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Aucune notification pour le moment.</p>
              ) : (
                <ul className="divide-y divide-border border-t border-border">
                  {takes.map(t => {
                    const n = `${t.taker?.first_name || ''} ${t.taker?.last_name || ''}`.trim() || 'Agent';
                    const phone = (t.taker?.phone || '').replace(/[^0-9]/g, '');
                    return (
                      <li key={t.id} className="flex items-center gap-4 py-3">
                        <span className="h-12 w-12 rounded-full bg-primary/10 text-primary overflow-hidden flex items-center justify-center font-bold shrink-0">
                          {t.taker?.avatar_url ? <img src={t.taker.avatar_url} alt="" className="h-full w-full object-cover" /> : n[0]}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[16px] font-semibold text-navy dark:text-foreground truncate">{n}</span>
                          <span className="block text-[14px] text-muted-foreground truncate">a pris « {t.listing_title || 'votre annonce'} »</span>
                        </span>
                        <span className="hidden sm:block text-[13px] text-muted-foreground shrink-0">{new Date(t.created_at).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                        {phone ? (
                          <a href={`https://wa.me/${phone}`} target="_blank" rel="noopener noreferrer" className="h-9 px-3.5 rounded-full bg-success text-success-foreground text-[13px] font-semibold flex items-center gap-2 shrink-0 hover:opacity-90 transition">
                            <MessageCircle className="h-4 w-4" /><span className="hidden sm:inline">WhatsApp</span>
                          </a>
                        ) : <span className="text-[12px] text-muted-foreground shrink-0">Numéro indisponible</span>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {section === 'statistiques' && (
            <>
              {errorNote}
              <div className="-mt-4">{statCards}</div>
              <div className={twoCols}>
                {evolutionCard}
                {citiesCard}
              </div>
            </>
          )}

          {section === 'parametres' && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
              <div className="space-y-4">
                <section className={cn(card, 'p-5 lg:p-6')}>
                  <div className="flex items-center gap-4 mb-4">
                    <span className="h-14 w-14 rounded-full bg-primary/10 text-primary overflow-hidden flex items-center justify-center font-bold shrink-0">
                      {user?.profile?.avatar_url ? <img src={user.profile.avatar_url} alt="" className="h-full w-full object-cover" /> : <UserIcon className="h-6 w-6" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-[17px] font-bold text-navy dark:text-foreground truncate">{name}</h2>
                      <Link to="/profil" className="text-[13px] text-primary hover:underline">Changer la photo et l'arrière-plan</Link>
                    </div>
                  </div>
                  <ProfileEditForm />
                </section>
                <SettingsCard title="Préférences"><PrefsPanel /></SettingsCard>
                <SettingsCard title="Sécurité et données"><SecurityPanel /></SettingsCard>
              </div>
              <div className="space-y-4">
                <SettingsCard title="Apparence et notifications"><AppearancePanel /></SettingsCard>
                <SettingsCard title="Aide et informations"><HelpPanel /></SettingsCard>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
