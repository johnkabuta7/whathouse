import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useMyGroups, useUnreadCounts, useMyGroupJoinRequestCounts } from '@/hooks/use-data';
import { blocksOf, useSiteBlocks, type SiteBlock } from '@/hooks/use-site-blocks';
import { Column, type P } from './HomeDesktop';
import { ZwandakoPropertyDialog } from './ZwandakoPropertyDialog';
import { SliderBanner, EnVedette, useOnlineContacts } from '@/pages/Index';

/** Additional admin-selected content, with the same user-scoped data as the home. */
export function HomeExtraColumn({ zone }: { zone: 'home_nav' | 'home_footer' }) {
  const { blocks } = useSiteBlocks();
  const selected = blocksOf(blocks, zone);
  if (!selected.length) return null;
  return <ExtraContent zone={zone} blocks={selected} />;
}

function ExtraContent({ zone, blocks }: { zone: 'home_nav' | 'home_footer'; blocks: SiteBlock[] }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: contacts } = useOnlineContacts();
  const { data: groups, isLoading } = useMyGroups();
  const { data: unread } = useUnreadCounts();
  const { data: requests } = useMyGroupJoinRequestCounts();
  const [property, setProperty] = useState<any>(null);
  const p: P = {
    signedIn: !!user, contacts: contacts || [], groups: groups || [], groupsLoading: isLoading,
    unreadCounts: unread || {}, requestCounts: requests?.byGroup || {},
    onSelectContact: c => navigate(`/contact/${c.user_id}`), isSearching: false, searchNode: null,
    slider: <SliderBanner className="relative w-full h-[150px] overflow-hidden" />, vedette: <EnVedette />,
    onOpenProperty: setProperty,
  };
  return <section aria-label={zone === 'home_footer' ? 'Colonne 6' : 'Éléments de la colonne 3'}
    className={zone === 'home_footer' ? 'border-t border-border bg-muted/40 p-4 lg:p-6' : 'space-y-3 p-2 text-foreground'}>
    <div className={zone === 'home_footer' ? 'mx-auto max-w-[1680px] grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 [&>*]:min-w-0' : 'space-y-3 [&>*]:min-w-0'}>
      <Column blocks={blocks} wide={false} p={p} />
    </div>
    <ZwandakoPropertyDialog property={property} onClose={() => setProperty(null)} />
  </section>;
}