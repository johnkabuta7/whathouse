import { Link, useLocation } from 'react-router-dom';
import {
  Home, Megaphone, Users, Building2, LayoutDashboard, FileText, Bell, BarChart3, Settings, ShieldCheck, LogIn, CalendarDays,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useIsAppAdmin } from '@/hooks/use-data';
import { cn } from '@/lib/utils';
import { HomeExtraColumn } from '@/components/home/HomeExtraColumn';

type Item = { label: string; icon: any; path: string; section?: string; also?: string[] };

const MAIN: Item[] = [
  { label: 'Accueil', icon: Home, path: '/' },
  { label: 'Annonces', icon: Megaphone, path: '/affaires' },
  { label: 'Groupes', icon: Users, path: '/contacts', also: ['/group', '/create-group'] },
  { label: 'Offre Immo', icon: Building2, path: '/offre-immo' },
];
const SPACE: Item[] = [
  { label: 'Tableau de bord', icon: LayoutDashboard, path: '/tableau-de-bord' },
  { label: 'Mes annonces', icon: FileText, path: '/tableau-de-bord', section: 'annonces' },
  { label: 'Rendez-vous', icon: CalendarDays, path: '/tableau-de-bord', section: 'rdv' },
  { label: 'Notifications', icon: Bell, path: '/tableau-de-bord', section: 'notifications' },
  { label: 'Statistiques', icon: BarChart3, path: '/tableau-de-bord', section: 'statistiques' },
  { label: 'Paramètres', icon: Settings, path: '/tableau-de-bord', section: 'parametres' },
];

// Écran peu haut : les titres de rubrique deviennent de simples traits de séparation.
const heading = 'shrink-0 px-4 pt-1.5 pb-0.5 text-[10px] uppercase tracking-wider text-navy-foreground/50 short:h-px short:p-0 short:my-1 short:mx-3 short:overflow-hidden short:bg-navy-foreground/15 short:text-transparent short:first:hidden';
// Les lignes se resserrent sur un écran peu haut : tout le menu se lit sans défiler.
const item = 'h-10 short:h-7 shrink min-h-[24px] flex items-center gap-3 px-4 rounded-lg text-[14px] xl:text-[15px] transition-colors';

/** Colonne 3 : le menu du site et celui de l'espace personnel réunis, visible sur toutes les pages. */
export function SiteSideNav({ className }: { className?: string }) {
  const { user } = useAuth();
  const { data: isAdmin } = useIsAppAdmin();
  const { pathname, search } = useLocation();
  const section = new URLSearchParams(search).get('section');

  const isActive = (l: Item) => {
    if (l.path === '/') return pathname === '/';
    if (l.path === '/tableau-de-bord') {
      if (pathname !== l.path) return false;
      return l.section ? section === l.section : !SPACE.some(s => s.section && s.section === section);
    }
    return pathname.startsWith(l.path) || (l.also || []).some(p => pathname.startsWith(p));
  };
  const row = (l: Item) => {
    const active = isActive(l);
    return (
      <Link
        key={l.label}
        to={l.section ? `${l.path}?section=${l.section}` : l.path}
        aria-current={active ? 'page' : undefined}
        className={cn(item, active ? 'bg-primary text-primary-foreground font-medium' : 'text-navy-foreground/90 hover:bg-navy-foreground/10')}
      >
        <l.icon className="h-[18px] w-[18px] shrink-0" /><span className="truncate">{l.label}</span>
      </Link>
    );
  };

  return (
    <nav
      aria-label="Menu principal"
      className={cn('flex flex-col gap-px overflow-y-auto no-scrollbar rounded-2xl bg-navy text-navy-foreground shadow-md p-2 pb-3', className)}
    >
      <div className="flex flex-col gap-px shrink-0">
      <p className={heading}>Navigation</p>
      {MAIN.map(row)}
      <p className={heading}>Mon espace</p>
      {user ? SPACE.map(row) : row({ label: 'Se connecter', icon: LogIn, path: '/login' })}
      {isAdmin && (
        <>
          <p className={heading}>Site</p>
          {row({ label: 'Administration', icon: ShieldCheck, path: '/admin/dashboard' })}
        </>
      )}
      </div>
      <div className="min-h-0 overflow-y-auto no-scrollbar"><HomeExtraColumn zone="home_nav" /></div>
    </nav>
  );
}
