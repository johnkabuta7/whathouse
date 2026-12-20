import { Link } from 'react-router-dom';
import {
  Home, Megaphone, Users, Building2, LayoutDashboard, FileText, Bell, BarChart3, Settings, ShieldCheck, LogIn,
} from 'lucide-react';
import { useIsAppAdmin } from '@/hooks/use-data';
import { cn } from '@/lib/utils';

const MAIN = [
  { label: 'Accueil', icon: Home, href: '/', active: true },
  { label: 'Annonces', icon: Megaphone, href: '/affaires' },
  { label: 'Groupes', icon: Users, href: '/contacts' },
  { label: 'Offre Immo', icon: Building2, href: '/offre-immo' },
];
const SPACE = [
  { label: 'Tableau de bord', icon: LayoutDashboard, href: '/tableau-de-bord' },
  { label: 'Mes annonces', icon: FileText, href: '/tableau-de-bord?section=annonces' },
  { label: 'Notifications', icon: Bell, href: '/tableau-de-bord?section=notifications' },
  { label: 'Statistiques', icon: BarChart3, href: '/tableau-de-bord?section=statistiques' },
  { label: 'Paramètres', icon: Settings, href: '/tableau-de-bord?section=parametres' },
];

const heading = 'px-4 pt-4 pb-1.5 text-[11px] uppercase tracking-wider text-navy-foreground/50';
const item = 'flex items-center gap-3.5 h-11 px-4 rounded-lg text-[15px] transition-colors';

/** Colonne 3 de l'accueil : le menu du site et celui du tableau de bord réunis, toujours visible. */
export function HomeSideNav({ signedIn }: { signedIn: boolean }) {
  const { data: isAdmin } = useIsAppAdmin();
  const row = (l: { label: string; icon: any; href: string; active?: boolean }) => (
    <Link
      key={l.href}
      to={l.href}
      aria-current={l.active ? 'page' : undefined}
      className={cn(item, l.active ? 'bg-primary text-primary-foreground font-medium' : 'text-navy-foreground/90 hover:bg-navy-foreground/10')}
    >
      <l.icon className="h-5 w-5 shrink-0" /><span className="truncate">{l.label}</span>
    </Link>
  );
  return (
    <nav
      aria-label="Menu principal"
      className="sticky top-4 self-start max-h-[calc(100dvh-76px-2rem)] overflow-y-auto no-scrollbar rounded-2xl bg-navy text-navy-foreground shadow-md p-2.5 pb-4"
    >
      <p className={cn(heading, 'pt-2.5')}>Navigation</p>
      <div className="space-y-1">{MAIN.map(row)}</div>
      {signedIn ? (
        <>
          <p className={heading}>Mon espace</p>
          <div className="space-y-1">{SPACE.map(row)}</div>
        </>
      ) : (
        <>
          <p className={heading}>Mon espace</p>
          <div className="space-y-1">{row({ label: 'Se connecter', icon: LogIn, href: '/login' })}</div>
        </>
      )}
      {isAdmin && (
        <>
          <p className={heading}>Site</p>
          <div className="space-y-1">{row({ label: 'Administration', icon: ShieldCheck, href: '/admin/dashboard' })}</div>
        </>
      )}
    </nav>
  );
}
