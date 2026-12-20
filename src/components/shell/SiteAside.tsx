import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { MessageCircle, Plus, Users } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/contexts/AuthContext';
import { useMyGroups, useUnreadCounts, useMyGroupJoinRequestCounts } from '@/hooks/use-data';
import { useSiteBlocks, blocksOf } from '@/hooks/use-site-blocks';
import { Column, type P } from '@/components/home/HomeDesktop';
import { ZwandakoPropertyDialog } from '@/components/home/ZwandakoPropertyDialog';
import { SliderBanner, EnVedette, useOnlineContacts } from '@/pages/Index';
import { cn } from '@/lib/utils';

function useGroupCounts(ids: string[]) {
  const key = [...ids].sort().join(',');
  return useQuery({
    queryKey: ['groups_stats', key],
    enabled: ids.length > 0,
    queryFn: async () => {
      const [{ data: members }, { data: listings }] = await Promise.all([
        supabase.from('group_members').select('group_id').in('group_id', ids),
        supabase.from('listings').select('group_id').in('group_id', ids),
      ]);
      const m: Record<string, number> = {};
      const l: Record<string, number> = {};
      (members || []).forEach((r: any) => { m[r.group_id] = (m[r.group_id] || 0) + 1; });
      (listings || []).forEach((r: any) => { l[r.group_id] = (l[r.group_id] || 0) + 1; });
      return { members: m, listings: l };
    },
  });
}

function lastActivity(iso: string) {
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(d.getDate())}/${two(d.getMonth() + 1)} · ${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** Les groupes de la personne connectée, listés directement : un clic ouvre la discussion du groupe. */
function GroupsPanel() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const { data: groups, isLoading } = useMyGroups();
  const { data: unread } = useUnreadCounts();
  const { data: requests } = useMyGroupJoinRequestCounts();
  const list = ((groups as any[]) || []).slice().sort((a, b) => new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime());
  const { data: counts } = useGroupCounts(list.map(g => g.id));

  return (
    <section className="bg-card rounded-2xl shadow-md overflow-hidden" aria-label="Mes groupes">
      <div className="flex items-center justify-between px-4 pt-3">
        <h2 className="flex items-center gap-2 text-[16px] font-bold text-navy dark:text-foreground"><MessageCircle className="h-5 w-5 text-primary" />Groupes</h2>
        <Link to="/create-group" aria-label="Créer un groupe" title="Créer un groupe" className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center hover:bg-primary/20 transition">
          <Plus className="h-4 w-4" />
        </Link>
      </div>
      <div className="mt-2 mx-4 h-[3px] rounded-full bg-primary" />
      {!user ? (
        <p className="p-4 text-sm text-muted-foreground">
          <Link to="/login" className="font-semibold text-primary hover:underline">Connectez-vous</Link> pour voir vos groupes et discuter avec leurs membres.
        </p>
      ) : isLoading ? (
        <div className="p-4 space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-14 rounded-lg" />)}</div>
      ) : list.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">
          Vous n'avez pas encore de groupe. <Link to="/contacts" className="font-semibold text-primary hover:underline">Rejoindre un groupe</Link>
        </p>
      ) : (
        <ul className="py-1">
          {list.map(g => {
            const n = (unread || {})[g.id] || 0;
            const req = (requests?.byGroup || {})[g.id] || 0;
            const active = pathname.startsWith(`/group/${g.id}`);
            return (
              <li key={g.id}>
                <Link to={`/group/${g.id}`} aria-current={active ? 'page' : undefined}
                  className={cn('flex items-center gap-3 px-4 py-2.5 transition-colors', active ? 'bg-primary/10' : 'hover:bg-muted/60')}>
                  <span className="h-12 w-12 rounded-full bg-primary/10 text-primary overflow-hidden flex items-center justify-center shrink-0">
                    {g.image_url ? <img src={g.image_url} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Users className="h-5 w-5" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold text-foreground truncate">{g.name}</span>
                    <span className="block text-[12px] text-muted-foreground truncate">
                      {counts?.listings?.[g.id] || 0} annonce(s) · {counts?.members?.[g.id] || 0} membre(s)
                    </span>
                    {g.updated_at && <span className="block text-[11px] text-muted-foreground truncate">Dernière activité {lastActivity(g.updated_at)}</span>}
                  </span>
                  {(n > 0 || req > 0) && (
                    <span className="h-5 min-w-[20px] px-1.5 rounded-full bg-primary text-primary-foreground text-[11px] font-bold flex items-center justify-center shrink-0"
                      title={[n > 0 && `${n} nouvelle(s) annonce(s)`, req > 0 && `${req} demande(s)`].filter(Boolean).join(' · ')}>
                      {n + req > 99 ? '99+' : n + req}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Colonne 5 : les groupes puis les éléments choisis par l'administrateur, visible sur toutes les pages. */
export function SiteAside({ className }: { className?: string }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { blocks } = useSiteBlocks();
  const { data: contacts } = useOnlineContacts();
  const [openProperty, setOpenProperty] = useState<any>(null);
  // La liste des groupes est toujours affichée en tête : l'élément « Groupes actifs » ferait doublon.
  const side = blocksOf(blocks, 'home_col4').filter(b => b.type !== 'groupes_actifs');
  const p: P = {
    signedIn: !!user,
    contacts: contacts || [],
    groups: [], groupsLoading: false, unreadCounts: {}, requestCounts: {},
    onSelectContact: (c: any) => navigate(`/contact/${c.user_id}`),
    isSearching: false, searchNode: null,
    slider: <SliderBanner className="relative w-full h-[150px] overflow-hidden" />,
    vedette: <EnVedette />,
    onOpenProperty: setOpenProperty,
  };
  return (
    <aside className={cn('space-y-4 overflow-y-auto no-scrollbar px-1 -mx-1 pb-2', className)} aria-label="Groupes et à la une">
      <GroupsPanel />
      <Column blocks={side} wide={false} p={p} />
      <ZwandakoPropertyDialog property={openProperty} onClose={() => setOpenProperty(null)} />
    </aside>
  );
}
