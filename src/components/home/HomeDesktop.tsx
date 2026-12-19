import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Users, UserPlus, Megaphone, Share2, Handshake, ChevronRight, ArrowRight, Play, Plus, MapPin,
  ShieldCheck, Zap, MessagesSquare, UsersRound,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useFeaturedProperties, useConseils } from '@/hooks/use-zwandako-content';
import { useZwandakoLeads, leadTitle, leadCity } from '@/hooks/use-zwandako-leads';
import { WhathouseLogo } from '@/components/DesktopHeader';
import heroAsset from '@/assets/home-hero.jpg.asset.json';
import { useSiteBlocks, blocksOf, heroOf, safeHref, usePromotedGroups, type SiteBlock } from '@/hooks/use-site-blocks';
import { cn } from '@/lib/utils';

type Props = {
  signedIn: boolean;
  contacts: any[];
  groups: any[];
  groupsLoading: boolean;
  unreadCounts: Record<string, number>;
  requestCounts: Record<string, number>;
  onSelectContact: (c: any) => void;
  isSearching: boolean;
  searchNode: ReactNode;
  slider: ReactNode;
  vedette: ReactNode;
};

const strip = (html?: string) => (html || '').replace(/<[^>]+>/g, '').trim();

const QUICK_ACTIONS = [
  { icon: Users, title: 'Créer un groupe', text: 'Rassemblez votre réseau', href: '/create-group' },
  { icon: UserPlus, title: 'Inviter des amis', text: 'Développez votre cercle', href: '/contacts' },
  { icon: Megaphone, title: 'Publier une annonce', text: 'Partagez une opportunité', href: '/publish' },
  { icon: Handshake, title: 'Rejoindre un groupe', text: 'Échangez avec des pros', href: '/contacts' },
];

const TRUST = [
  { icon: ShieldCheck, l1: 'Un réseau de confiance', l2: 'entre professionnels' },
  { icon: Zap, l1: 'Partagez rapidement', l2: 'vos annonces' },
  { icon: UsersRound, l1: 'Développez votre réseau', l2: 'avec des experts' },
  { icon: MessagesSquare, l1: 'Échangez et collaborez', l2: 'en toute simplicité' },
];

function SectionTitle({ icon, title, linkLabel, href, external }: { icon?: ReactNode; title: string; linkLabel?: string; href?: string; external?: boolean }) {
  const cls = 'text-[13px] font-semibold text-primary flex items-center gap-1.5 hover:underline';
  return (
    <div className="flex items-center justify-between mb-4">
      <h2 className="flex items-center gap-2.5 text-[19px] font-bold text-navy dark:text-foreground">{icon}{title}</h2>
      {linkLabel && href && (external
        ? <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>{linkLabel}<ArrowRight className="h-4 w-4" /></a>
        : <Link to={href} className={cls}>{linkLabel}<ArrowRight className="h-4 w-4" /></Link>)}
    </div>
  );
}

function ZwandakoGrid({ compact }: { compact?: boolean }) {
  const { data: properties, isLoading } = useFeaturedProperties();
  if (isLoading) {
    return <div className={cn('grid gap-5', compact ? 'grid-cols-1' : 'grid-cols-3')}>{[1, 2, 3].map(i => <Skeleton key={i} className="h-[270px] rounded-none" />)}</div>;
  }
  if (!properties || properties.length === 0) {
    return <p className="text-sm text-muted-foreground py-6">Les annonces Zwandako ne sont pas disponibles pour le moment.</p>;
  }
  return (
    <div className={cn('grid gap-5', compact ? 'grid-cols-1' : 'grid-cols-2 xl:grid-cols-3')}>
      {properties.slice(0, compact ? 3 : 6).map((p: any) => {
        const img = p._embedded?.['wp:featuredmedia']?.[0]?.source_url || p.jetpack_featured_media_url;
        const title = strip(p.title?.rendered) || 'Propriété';
        const author = p._embedded?.author?.[0]?.name || p.author_name || 'Auteur Zwandako';
        const terms: any[] = (p._embedded?.['wp:term'] || []).flat();
        const type = terms.find(t => t.taxonomy === 'property_type')?.name;
        const status = terms.find(t => t.taxonomy === 'property_status')?.name;
        const place = terms.filter(t => /city|area|state/.test(t.taxonomy || '')).map(t => t.name).slice(0, 2).join(', ');
        return (
          <a key={p.id} href={p.link} target="_blank" rel="noopener noreferrer"
            className="group flex flex-col bg-card border border-border shadow-md hover:shadow-xl transition-shadow overflow-hidden">
            <div className="relative h-[124px] bg-muted overflow-hidden">
              {img && <img src={img} alt={title} loading="lazy" className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500" />}
              <span className="absolute top-2 left-2 flex items-center gap-1.5 bg-primary text-primary-foreground text-[11px] font-semibold px-2 py-1">
                <Users className="h-3 w-3" />{status || 'À la une sur Zwandako'}
              </span>
            </div>
            <div className="flex flex-col flex-1 p-3">
              <p className="text-[15px] font-bold text-navy dark:text-foreground line-clamp-2 leading-snug">{title}</p>
              {(place || type) && (
                <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{[place, type].filter(Boolean).join(' · ')}</span>
                </p>
              )}
              <div className="mt-auto pt-3 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 min-w-0">
                  <span className="h-7 w-7 rounded-full bg-navy text-navy-foreground text-[11px] font-bold flex items-center justify-center shrink-0">{author[0]?.toUpperCase()}</span>
                  <span className="text-[13px] text-foreground truncate">{author}</span>
                </span>
                <span className="shrink-0 flex items-center gap-1.5 text-[12px] font-semibold text-primary border border-primary/40 rounded-lg px-2.5 py-1.5 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                  Voir l'annonce<ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          </a>
        );
      })}
    </div>
  );
}

function PostsGrid({ compact }: { compact?: boolean }) {
  const { data: posts, isLoading } = useConseils();
  if (isLoading) {
    return <div className={cn('grid gap-5', compact ? 'grid-cols-1' : 'grid-cols-3')}>{[1, 2, 3].map(i => <Skeleton key={i} className="h-[250px] rounded-none" />)}</div>;
  }
  if (!posts || posts.length === 0) {
    return <p className="text-sm text-muted-foreground py-6">Les conseils immobiliers ne sont pas disponibles pour le moment.</p>;
  }
  return (
    <div className={cn('grid gap-5', compact ? 'grid-cols-1' : 'grid-cols-2 xl:grid-cols-3')}>
      {posts.slice(0, compact ? 3 : 6).map((p: any) => {
        const img = p._embedded?.['wp:featuredmedia']?.[0]?.source_url || p.jetpack_featured_media_url;
        const title = strip(p.title?.rendered);
        const excerpt = strip(p.excerpt?.rendered);
        return (
          <a key={p.id} href={p.link} target="_blank" rel="noopener noreferrer"
            className="group flex flex-col bg-card border border-border shadow-md hover:shadow-xl transition-shadow overflow-hidden">
            <div className="h-[124px] bg-muted overflow-hidden">
              {img && <img src={img} alt={title} loading="lazy" className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500" />}
            </div>
            <div className="flex flex-col flex-1 p-3 gap-1.5">
              <span className="self-start text-[11px] font-semibold bg-primary/10 text-primary px-2 py-0.5">Conseil</span>
              <p className="text-[15px] font-bold text-navy dark:text-foreground line-clamp-2 leading-snug">{title}</p>
              {excerpt && <p className="text-[13px] text-muted-foreground line-clamp-2">{excerpt}</p>}
              <span className="mt-auto pt-1 text-[12px] font-semibold text-primary flex items-center gap-1.5">Lire l'article<ArrowRight className="h-3.5 w-3.5" /></span>
            </div>
          </a>
        );
      })}
    </div>
  );
}

function SmartLink({ to, className, children }: { to?: string; className?: string; children: ReactNode }) {
  const link = safeHref(to);
  if (!link) return <div className={className}>{children}</div>;
  return link.external
    ? <a href={link.href} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>
    : <Link to={link.href} className={className}>{children}</Link>;
}

function PromotedGroups({ ids, signedIn, wide }: { ids: string[]; signedIn: boolean; wide: boolean }) {
  const { data, isLoading } = usePromotedGroups(signedIn);
  if (!signedIn) {
    return (
      <p className="text-sm text-muted-foreground">
        <Link to="/login" className="font-semibold text-primary hover:underline">Connectez-vous</Link> pour découvrir ces groupes.
      </p>
    );
  }
  if (isLoading) return <div className="space-y-3">{[1, 2].map(i => <Skeleton key={i} className="h-[62px] rounded-lg" />)}</div>;
  const groups = (data || []).filter(g => ids.includes(g.id));
  if (groups.length === 0) return <p className="text-sm text-muted-foreground">Aucun groupe à afficher pour le moment.</p>;
  return (
    <ul className={cn('grid gap-x-6', wide ? 'grid-cols-2' : 'grid-cols-1 divide-y divide-border')}>
      {groups.map(g => (
        <li key={g.id}>
          <Link to={`/group/${g.id}`} className="flex items-center gap-4 py-2.5 hover:bg-muted/50 transition-colors">
            <span className="h-[58px] w-[72px] rounded-lg bg-primary/10 overflow-hidden flex items-center justify-center shrink-0">
              {g.image_url ? <img src={g.image_url} alt={g.name} loading="lazy" className="h-full w-full object-cover" /> : <Users className="h-6 w-6 text-primary" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold text-navy dark:text-foreground truncate">{g.name}</span>
              <span className="block text-[13px] text-muted-foreground truncate">{g.description || 'Groupe immobilier'}</span>
              <span className="block text-[12px] font-semibold text-primary mt-0.5">{g.member_count} membre{g.member_count > 1 ? 's' : ''}</span>
            </span>
            <ChevronRight className="h-5 w-5 text-muted-foreground shrink-0" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

const boxCls = 'bg-card rounded-2xl shadow-md';

/** Un élément coché par l'administrateur, rendu dans la colonne large (3) ou étroite (4). */
function Block({ b, wide, p }: { b: SiteBlock; wide: boolean; p: Props }) {
  const pad = wide ? 'p-6' : 'p-5';
  const { signedIn, contacts, groups, groupsLoading, unreadCounts, requestCounts, onSelectContact } = p;
  switch (b.type) {
    case 'zwandako':
      return (
        <section className={cn(boxCls, pad)}>
          <SectionTitle icon={<WhathouseLogo className="h-7 w-7" />} title={b.title || 'À la une sur Zwandako'} linkLabel={wide ? 'Voir toutes les annonces' : 'Tout voir'} href="https://zwandako.com" external />
          <ZwandakoGrid compact={!wide} />
        </section>
      );
    case 'vedette':
      return <div className={cn(boxCls, 'empty:hidden [&>div]:px-3')}>{p.vedette}</div>;
    case 'conseils':
      return (
        <section className={cn(boxCls, pad)}>
          <SectionTitle icon={<Megaphone className="h-6 w-6" />} title={b.title || 'Post immobilier'} linkLabel={wide ? 'Voir tous les conseils' : 'Tout voir'} href="https://zwandako.com/conseil-sur-limmobilier-en-rdc/" external />
          <PostsGrid compact={!wide} />
        </section>
      );
    case 'slider':
      return <div className="rounded-2xl shadow-md overflow-hidden empty:hidden">{p.slider}</div>;
    case 'groupes_choisis':
      return (
        <section className={cn(boxCls, pad)}>
          <SectionTitle icon={<Users className="h-6 w-6" />} title={b.title || 'Groupes à découvrir'} />
          <PromotedGroups ids={Array.isArray(b.config?.group_ids) ? b.config.group_ids : []} signedIn={signedIn} wide={wide} />
        </section>
      );
    case 'image':
      if (!b.config?.image_url) return null;
      return (
        <SmartLink to={b.config.link_url} className="block rounded-2xl shadow-md overflow-hidden bg-card">
          <img src={b.config.image_url} alt={b.title || 'Publicité'} loading="lazy" className="w-full h-auto block" />
        </SmartLink>
      );
    case 'annonce': {
      const link = safeHref(b.config?.link_url);
      return (
        <section className={cn(boxCls, 'overflow-hidden', wide && b.config?.image_url ? 'grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)]' : '')}>
          {b.config?.image_url && <img src={b.config.image_url} alt="" loading="lazy" className={cn('w-full object-cover', wide ? 'h-full min-h-[200px]' : 'h-[180px]')} />}
          <div className={cn(pad, 'flex flex-col items-start gap-2')}>
            <span className="text-[11px] font-semibold bg-primary/10 text-primary px-2 py-0.5">Annonce</span>
            <h2 className="text-[19px] font-bold text-navy dark:text-foreground leading-snug">{b.title}</h2>
            {b.config?.text && <p className="text-[14px] leading-relaxed text-muted-foreground whitespace-pre-line">{b.config.text}</p>}
            {link && (
              <SmartLink to={link.href} className="mt-2 h-10 px-5 rounded-lg bg-primary text-primary-foreground text-[14px] font-semibold flex items-center gap-2 hover:opacity-90 transition">
                {b.config?.button_label || 'En savoir plus'}<ArrowRight className="h-4 w-4" />
              </SmartLink>
            )}
          </div>
        </section>
      );
    }
    case 'groupes_actifs':
      return (
        <section className={cn(boxCls, pad)}>
          <SectionTitle icon={<Users className="h-6 w-6" />} title={b.title || 'Groupes actifs'} linkLabel="Voir tous les groupes" href="/contacts" />
          {!signedIn ? (
            <p className="text-sm text-muted-foreground pb-4">
              <Link to="/login" className="font-semibold text-primary hover:underline">Connectez-vous</Link> pour voir vos groupes et leurs nouvelles annonces.
            </p>
          ) : groupsLoading ? (
            <div className="space-y-3 pb-4">{[1, 2, 3].map(i => <Skeleton key={i} className="h-[62px] rounded-lg" />)}</div>
          ) : groups.length === 0 ? (
            <p className="text-sm text-muted-foreground pb-4">
              Aucune nouvelle annonce dans vos groupes. Ajoutez un groupe à l'accueil depuis le menu Groupes pour le garder ici.
            </p>
          ) : (
            <ul className={cn('mb-3', wide ? 'grid grid-cols-2 gap-x-6' : 'divide-y divide-border')}>
              {groups.map((g: any) => {
                const unread = unreadCounts[g.id] || 0;
                const req = requestCounts[g.id] || 0;
                return (
                  <li key={g.id}>
                    <Link to={`/group/${g.id}`} className="flex items-center gap-4 py-2.5 hover:bg-muted/50 transition-colors">
                      <span className="h-[58px] w-[72px] rounded-lg bg-primary/10 overflow-hidden flex items-center justify-center shrink-0">
                        {g.image_url ? <img src={g.image_url} alt={g.name} className="h-full w-full object-cover" /> : <Users className="h-6 w-6 text-primary" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-bold text-navy dark:text-foreground truncate">{g.name}</span>
                        <span className="block text-[13px] text-muted-foreground truncate">{g.description || 'Groupe immobilier'}</span>
                        {(unread > 0 || req > 0) && (
                          <span className="block text-[12px] font-semibold text-primary mt-0.5">
                            {[unread > 0 && `${unread} nouvelle${unread > 1 ? 's' : ''} annonce${unread > 1 ? 's' : ''}`, req > 0 && `${req} demande${req > 1 ? 's' : ''}`].filter(Boolean).join(' • ')}
                          </span>
                        )}
                      </span>
                      <span className="text-[12px] font-semibold text-success bg-success/15 px-2 py-0.5 rounded-md shrink-0">Actif</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <Link to="/create-group" className="h-10 rounded-lg bg-primary/10 text-primary text-[15px] font-semibold flex items-center justify-center gap-2 hover:bg-primary/20 transition">
            <Plus className="h-5 w-5" />Créer un nouveau groupe
          </Link>
        </section>
      );
    case 'contacts':
      if (contacts.length === 0) return null;
      return (
        <section className={cn(boxCls, pad)}>
          <SectionTitle icon={<UserPlus className="h-6 w-6" />} title={b.title || 'Mes contacts'} linkLabel="Répertoire" href="/contacts" />
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
            {contacts.slice(0, 30).map(c => {
              const name = `${c.first_name} ${c.last_name}`.trim() || '?';
              return (
                <button key={c.user_id} onClick={() => onSelectContact(c)} className="flex flex-col items-center gap-1 shrink-0">
                  <span className="relative">
                    <span className={`h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden ring-2 ${c.online ? 'ring-success' : 'ring-border'}`}>
                      {c.avatar_url ? <img src={c.avatar_url} alt={name} className="h-full w-full object-cover" /> : <span className="text-sm font-bold text-primary">{name[0]}</span>}
                    </span>
                    {c.online && <span title="En ligne" className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full bg-success border-2 border-card" />}
                  </span>
                  <span className="text-[11px] font-medium max-w-[60px] truncate text-foreground">{c.first_name || '?'}</span>
                </button>
              );
            })}
          </div>
        </section>
      );
    default:
      return null;
  }
}

function HeroCards({ signedIn, contacts }: { signedIn: boolean; contacts: any[] }) {
  const { data: properties } = useFeaturedProperties();
  const { data: leads } = useZwandakoLeads(40, true);
  const prop = properties?.[0];
  const lead = leads?.[0];
  const propImg = prop?._embedded?.['wp:featuredmedia']?.[0]?.source_url || prop?.jetpack_featured_media_url;
  const shown = contacts.slice(0, 4);
  const rows = [
    { icon: UserPlus, label: 'Inviter des amis', href: '/contacts' },
    { icon: Megaphone, label: 'Publier une annonce', href: '/publish' },
    { icon: Share2, label: 'Partager avec le groupe', href: '/contacts' },
  ];
  return (
    <div className="hidden xl:flex absolute right-9 top-11 items-start gap-10 2xl:right-16">
      <div className="w-[296px] bg-card/95 backdrop-blur rounded-2xl shadow-2xl p-5">
        <div className="flex items-center gap-2.5 mb-3">
          <WhathouseLogo className="h-7 w-7 text-navy dark:text-foreground" />
          <p className="text-[19px] font-bold text-navy dark:text-foreground">Mon groupe</p>
          <span className="text-[12px] font-semibold text-success bg-success/15 px-2 py-0.5 rounded-md">Actif</span>
        </div>
        {signedIn && shown.length > 0 && (
          <div className="flex items-center gap-1.5 mb-3">
            {shown.map(c => (
              <span key={c.user_id} className="h-12 w-12 rounded-full bg-primary/10 text-primary overflow-hidden flex items-center justify-center text-sm font-bold">
                {c.avatar_url ? <img src={c.avatar_url} alt="" className="h-full w-full object-cover" /> : (c.first_name?.[0] || '?')}
              </span>
            ))}
            {contacts.length > shown.length && (
              <span className="h-12 w-12 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-bold">+{contacts.length - shown.length}</span>
            )}
          </div>
        )}
        <div className="space-y-0.5">
          {rows.map(r => (
            <Link key={r.label} to={r.href} className="flex items-center gap-3.5 px-2 py-1.5 rounded-lg text-[15px] text-navy dark:text-foreground hover:bg-primary/10 transition-colors">
              <r.icon className="h-5 w-5 text-primary" />{r.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-7 w-[300px]">
        {prop && (
          <a href={prop.link} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3.5 bg-card/95 backdrop-blur rounded-2xl shadow-2xl p-3.5 hover:-translate-y-0.5 transition-transform">
            <span className="h-[62px] w-[68px] rounded-xl bg-muted overflow-hidden shrink-0">
              {propImg && <img src={propImg} alt="" className="h-full w-full object-cover" />}
            </span>
            <span className="min-w-0">
              <span className="block text-[15px] font-bold text-navy dark:text-foreground">Nouvelle annonce</span>
              <span className="block text-[13px] text-muted-foreground line-clamp-2 leading-snug">{strip(prop.title?.rendered)}</span>
            </span>
          </a>
        )}
        {lead && (
          <Link to="/offre-immo" className="flex items-center gap-3.5 bg-card/95 backdrop-blur rounded-2xl shadow-2xl p-3.5 ml-4 hover:-translate-y-0.5 transition-transform">
            <span className="h-[58px] w-[58px] rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Handshake className="h-7 w-7" />
            </span>
            <span className="min-w-0">
              <span className="block text-[15px] font-bold text-navy dark:text-foreground">Client intéressé</span>
              <span className="block text-[13px] text-muted-foreground truncate">{leadTitle(lead)}</span>
              <span className="block text-[13px] text-muted-foreground truncate">{leadCity(lead)}</span>
            </span>
          </Link>
        )}
      </div>
    </div>
  );
}

/** Accueil plein écran : Colonne 2 (bannière), actions, Colonne 3 (annonces) et Colonne 4 (groupes). */
export function HomeDesktop(props: Props) {
  const { signedIn, contacts, isSearching, searchNode } = props;
  const { blocks } = useSiteBlocks();
  const hero = heroOf(blocks, 'home_hero');
  const col3 = blocksOf(blocks, 'home_col3');
  const col4 = blocksOf(blocks, 'home_col4');

  return (
    <div className="min-h-full bg-background animate-fade-in" data-no-swipe>
      {/* Colonne 2 — bannière */}
      <section className="relative h-[340px] overflow-hidden">
        <img src={hero.config?.image_url || heroAsset.url} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/75 to-transparent w-[62%]" />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-background to-transparent" />
        <div className="relative mx-auto max-w-[1680px] h-full px-9">
          <div className="pl-12 pt-8 max-w-[640px]">
            <h1 className="text-[64px] leading-[1.05] font-extrabold tracking-tight text-navy dark:text-foreground">{hero.title}</h1>
            <p className="mt-2 text-[34px] leading-[1.2] font-bold text-navy dark:text-foreground">
              {hero.config?.tagline} <span className="text-primary">{hero.config?.highlight}</span>
            </p>
            {hero.config?.text && (
              <p className="mt-3 text-[17px] leading-snug text-navy/90 dark:text-foreground/80">{hero.config.text}</p>
            )}
            <div className="mt-5 flex items-center gap-7">
              <Link to="/create-group" className="h-12 px-6 rounded-xl bg-primary text-primary-foreground text-[15px] font-semibold flex items-center gap-3 shadow-lg hover:opacity-90 transition">
                <Users className="h-5 w-5" />Créer un groupe<ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/onboarding" className="h-12 px-6 rounded-xl bg-card text-navy dark:text-foreground text-[15px] font-semibold flex items-center gap-3 shadow-lg hover:bg-muted transition">
                <Play className="h-4 w-4 fill-current" />Découvrir la plateforme
              </Link>
            </div>
          </div>
          <HeroCards signedIn={signedIn} contacts={contacts} />
        </div>
      </section>

      <div className="relative mx-auto max-w-[1680px] px-9 pb-8 -mt-3 space-y-4">
        {/* Actions rapides */}
        <nav className="bg-card rounded-2xl shadow-md grid grid-cols-4 divide-x divide-border py-4" aria-label="Actions rapides">
          {QUICK_ACTIONS.map(a => (
            <Link key={a.title} to={a.href} className="group flex items-center gap-5 px-8 xl:px-12">
              <a.icon className="h-10 w-10 text-primary shrink-0" strokeWidth={2.2} />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold text-navy dark:text-foreground truncate">{a.title}</span>
                <span className="block text-[13px] text-muted-foreground truncate">{a.text}</span>
              </span>
              <ChevronRight className="h-5 w-5 text-navy dark:text-foreground group-hover:translate-x-1 transition-transform" />
            </Link>
          ))}
        </nav>

        <div className="grid grid-cols-[minmax(0,1fr)_400px] gap-8 items-start">
          {/* Colonne 3 */}
          <div className="space-y-4 min-w-0">
            {isSearching ? (
              <section className="bg-card rounded-2xl shadow-md p-6">
                <SectionTitle icon={<WhathouseLogo className="h-7 w-7" />} title="Résultats de recherche" />
                {searchNode}
              </section>
            ) : (
              col3.map(b => <Block key={b.id} b={b} wide p={props} />)
            )}
          </div>

          {/* Colonne 4 — reste visible pendant le défilement */}
          <aside className="sticky top-4 self-start space-y-4 max-h-[calc(100dvh-76px-2rem)] overflow-y-auto no-scrollbar px-1 -mx-1 pb-2">
            {col4.map(b => <Block key={b.id} b={b} wide={false} p={props} />)}
          </aside>
        </div>

        {/* Bandeau de confiance */}
        <div className="bg-card rounded-2xl shadow-md grid grid-cols-4 divide-x divide-border py-4">
          {TRUST.map(t => (
            <div key={t.l1} className="flex items-center justify-center gap-5 px-6">
              <t.icon className="h-9 w-9 text-primary shrink-0" strokeWidth={1.8} />
              <p className="text-[14px] leading-snug text-navy dark:text-foreground">{t.l1}<br />{t.l2}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
