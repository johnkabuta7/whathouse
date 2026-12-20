import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Home, Megaphone, Users, Building2, LayoutDashboard, Search, Bell } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useMyGroupJoinRequestCounts, useUnreadCounts } from '@/hooks/use-data';
import { BrandLogo } from '@/components/BrandLogo';
import { cn } from '@/lib/utils';

const NAV = [
  { label: 'Accueil', icon: Home, href: '/' },
  { label: 'Annonces', icon: Megaphone, href: '/affaires' },
  { label: 'Groupes', icon: Users, href: '/contacts' },
  { label: 'Offre Immo', icon: Building2, href: '/offre-immo' },
  { label: 'Tableau de bord', icon: LayoutDashboard, href: '/tableau-de-bord' },
];

export function WhathouseLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path d="M6 22 24 6l18 16v20H6V22Z" stroke="currentColor" strokeWidth="4.5" strokeLinejoin="round" />
      <path d="M18 42V30a6 6 0 0 1 12 0v12" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
    </svg>
  );
}

/** Colonne 1 — barre du haut, visible uniquement sur grand écran. */
export function DesktopHeader() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const qParam = pathname === '/' ? searchParams.get('q') || '' : '';
  const [q, setQ] = useState(qParam);
  useEffect(() => { setQ(qParam); }, [qParam]);

  const { data: requestCounts } = useMyGroupJoinRequestCounts();
  const { data: unreadCounts } = useUnreadCounts();
  const totalUnread = Object.values(unreadCounts || {}).reduce((sum: number, n) => sum + (Number(n) || 0), 0);
  const total = (requestCounts?.total || 0) + totalUnread;

  const goSearch = (value: string, replace: boolean) => {
    const v = value.trim();
    navigate(v ? `/?q=${encodeURIComponent(value)}` : '/', { replace });
  };

  const onBell = () => {
    const byGroup = requestCounts?.byGroup || {};
    const reqId = Object.keys(byGroup).find(id => byGroup[id] > 0);
    if (reqId) return navigate(`/group/${reqId}/members`);
    const unreadId = Object.keys(unreadCounts || {}).find(id => (unreadCounts || {})[id] > 0);
    if (unreadId) return navigate(`/group/${unreadId}`);
    navigate(user ? '/affaires?tab=tableau&sub=notifs' : '/login');
  };

  const name = `${user?.profile?.first_name || ''} ${user?.profile?.last_name || ''}`.trim();

  return (
    <header className="hidden lg:block shrink-0 sticky top-0 z-50 bg-card/95 backdrop-blur border-b border-border">
      <div className="mx-auto max-w-[1680px] h-[76px] px-9 flex items-center gap-8">
        <Link to="/" className="shrink-0" aria-label="Whathouse — accueil">
          <BrandLogo className="h-[46px]" />
        </Link>

        {/* Sur l'accueil, la navigation est dans la colonne de gauche : pas de menu en double. */}
        {pathname !== '/' && <nav className="flex items-stretch gap-5 xl:gap-8 h-full ml-2 xl:ml-8" aria-label="Menu principal">
          {NAV.map(item => {
            const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                to={item.href}
                className={cn(
                  'relative flex items-center gap-2 text-[14px] xl:text-[15px] font-medium whitespace-nowrap transition-colors',
                  active ? 'text-primary' : 'text-navy dark:text-foreground hover:text-primary',
                )}
              >
                <item.icon className="h-5 w-5" />
                {item.label}
                {active && <span className="absolute inset-x-0 bottom-3 h-[3px] rounded-full bg-primary" />}
              </Link>
            );
          })}
        </nav>}

        <form
          onSubmit={e => { e.preventDefault(); goSearch(q, false); }}
          className="relative flex-1 max-w-[380px] ml-auto"
          role="search"
        >
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 h-5 w-5 text-navy/70 dark:text-muted-foreground" />
          <input
            value={q}
            onChange={e => { setQ(e.target.value); if (pathname === '/') goSearch(e.target.value, true); }}
            placeholder="Rechercher un groupe, une annonce..."
            aria-label="Rechercher un groupe, une annonce"
            className="w-full h-11 rounded-full bg-background border border-border pl-14 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </form>

        <button onClick={onBell} aria-label="Notifications" className="relative p-2 rounded-full hover:bg-muted transition shrink-0">
          <Bell className="h-6 w-6 text-navy dark:text-foreground" />
          {total > 0 && (
            <span className="absolute top-0 right-0 h-[18px] min-w-[18px] rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground flex items-center justify-center px-1">
              {total > 99 ? '99+' : total}
            </span>
          )}
        </button>

        {user ? (
          <Link to="/profil" className="flex items-center gap-2.5 shrink-0 rounded-full pl-1 pr-4 py-1 border border-border hover:bg-muted transition">
            <span className="h-9 w-9 rounded-full bg-primary/10 text-primary overflow-hidden flex items-center justify-center text-sm font-bold">
              {user.profile?.avatar_url
                ? <img src={user.profile.avatar_url} alt="" className="h-full w-full object-cover" />
                : (name[0] || 'P').toUpperCase()}
            </span>
            <span className="text-sm font-semibold text-foreground max-w-[140px] truncate">{name || 'Mon profil'}</span>
          </Link>
        ) : (
          <div className="flex items-center gap-4 shrink-0">
            <Link to="/login" className="h-11 px-6 rounded-xl border-[1.5px] border-primary text-primary text-[15px] font-semibold flex items-center hover:bg-primary/5 transition">
              Se connecter
            </Link>
            <Link to="/login" className="h-11 px-6 rounded-xl bg-primary text-primary-foreground text-[15px] font-semibold flex items-center hover:opacity-90 transition">
              S'inscrire
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
