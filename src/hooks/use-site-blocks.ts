import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export type Zone = 'home_hero' | 'dashboard_hero' | 'home_col3' | 'home_col4';
export type BlockType =
  | 'hero' | 'zwandako' | 'vedette' | 'conseils' | 'groupes_actifs' | 'contacts'
  | 'slider' | 'groupes_choisis' | 'image' | 'annonce';

export type SiteBlock = {
  id: string;
  zone: Zone;
  type: BlockType;
  title: string;
  config: Record<string, any>;
  sort_order: number;
  active: boolean;
};

/** Éléments que l'administrateur peut cocher dans une colonne de l'accueil. */
export const BLOCK_TYPES: { type: BlockType; label: string; hint: string; defaultTitle: string }[] = [
  { type: 'zwandako', label: 'Annonces à la une sur Zwandako', hint: 'Les dernières annonces publiées sur zwandako.com', defaultTitle: 'À la une sur Zwandako' },
  { type: 'vedette', label: 'Annonces en vedette', hint: 'Les annonces que vous mettez en vedette', defaultTitle: 'En vedette' },
  { type: 'conseils', label: 'Post immobilier', hint: 'Les conseils immobiliers de Zwandako', defaultTitle: 'Post immobilier' },
  { type: 'groupes_actifs', label: 'Groupes actifs', hint: 'Les groupes de la personne connectée', defaultTitle: 'Groupes actifs' },
  { type: 'groupes_choisis', label: 'Groupes choisis', hint: 'Les groupes que vous cochez vous-même', defaultTitle: 'Groupes à découvrir' },
  { type: 'contacts', label: 'Contacts', hint: 'Les contacts de la personne connectée', defaultTitle: 'Mes contacts' },
  { type: 'slider', label: "Slider d'images", hint: 'Les images de la rubrique « Slider d\'accueil »', defaultTitle: 'Slider' },
  { type: 'image', label: 'Image de publicité', hint: 'Une image seule, avec un lien si vous voulez', defaultTitle: 'Publicité' },
  { type: 'annonce', label: 'Annonce créée ici', hint: 'Un titre, un texte, une image et un bouton', defaultTitle: 'Nouvelle annonce' },
];

const d = (id: string, zone: Zone, type: BlockType, title: string, sort_order: number, config: Record<string, any> = {}): SiteBlock =>
  ({ id: `default-${id}`, zone, type, title, config, sort_order, active: true });

/** Disposition utilisée tant que la base n'a pas répondu (ou hors connexion). */
export const DEFAULT_BLOCKS: SiteBlock[] = [
  d('home-hero', 'home_hero', 'hero', 'Whathouse', 0, {
    tagline: 'Connectez, collaborez, partagez pour aller',
    highlight: 'plus loin ensemble.',
    text: "La plateforme qui rassemble les professionnels de l'immobilier pour créer des groupes, partager des annonces et développer votre réseau.",
    image_url: '',
  }),
  d('dash-hero', 'dashboard_hero', 'hero', 'Bienvenue sur Whathouse !', 0, {
    text: 'Gérez vos annonces, suivez vos groupes et trouvez de nouveaux partenaires.',
    image_url: '',
  }),
  d('zwandako', 'home_col3', 'zwandako', 'À la une sur Zwandako', 0),
  d('vedette', 'home_col3', 'vedette', 'En vedette', 1),
  d('conseils', 'home_col3', 'conseils', 'Post immobilier', 2),
  d('groupes', 'home_col4', 'groupes_actifs', 'Groupes actifs', 0),
  d('contacts', 'home_col4', 'contacts', 'Mes contacts', 1),
  d('slider', 'home_col4', 'slider', 'Slider', 2),
];

const COLS = 'id, zone, type, title, config, sort_order, active';

async function fetchBlocks(onlyActive: boolean): Promise<SiteBlock[]> {
  let q = (supabase as any).from('site_blocks').select(COLS);
  if (onlyActive) q = q.eq('active', true);
  const { data, error } = await q.order('sort_order').order('id');
  if (error) throw error;
  return (data as SiteBlock[]) || [];
}

/** Éléments affichés sur le site (lecture publique). Retombe sur la disposition par défaut. */
export function useSiteBlocks() {
  const query = useQuery({ queryKey: ['site_blocks', 'active'], queryFn: () => fetchBlocks(true), staleTime: 0 });
  // Pendant le premier chargement, seules les bannières par défaut s'affichent : les éléments
  // masqués par l'administrateur n'apparaissent jamais. Hors connexion ou en erreur : disposition par défaut.
  const fallback = query.isError || query.fetchStatus === 'paused' ? DEFAULT_BLOCKS : DEFAULT_BLOCKS.filter(b => b.type === 'hero');
  return { ...query, blocks: query.data ?? fallback };
}

/** Tous les éléments, masqués compris (administrateur). */
export function useAllSiteBlocks(enabled = true) {
  return useQuery({ queryKey: ['site_blocks', 'all'], queryFn: () => fetchBlocks(false), enabled });
}

export const blocksOf = (blocks: SiteBlock[], zone: Zone) =>
  blocks.filter(b => b.zone === zone).sort((a, b) => a.sort_order - b.sort_order);

export const heroOf = (blocks: SiteBlock[], zone: 'home_hero' | 'dashboard_hero') =>
  blocks.find(b => b.zone === zone) || DEFAULT_BLOCKS.find(b => b.zone === zone)!;

/** N'accepte que les liens web et les pages de l'application. */
export function safeHref(raw?: string): { href: string; external: boolean } | null {
  const v = (raw || '').trim();
  if (!v) return null;
  if (/^\/(?![\/\\])/.test(v)) return { href: v, external: false };
  if (/^https?:\/\//i.test(v)) return { href: v, external: true };
  return null;
}

export function useSaveSiteBlock() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (b: Partial<SiteBlock> & { id?: string }) => {
      const { id, ...values } = b;
      const table = (supabase as any).from('site_blocks');
      const { error } = id ? await table.update(values).eq('id', id) : await table.insert(values);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['site_blocks'] }),
  });
}

export function useDeleteSiteBlock() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from('site_blocks').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['site_blocks'] }),
  });
}

export type PromotedGroup = { id: string; name: string; description: string | null; image_url: string | null; member_count: number };

/** Groupes cochés par l'administrateur pour l'accueil (personnes connectées). */
export function usePromotedGroups(enabled: boolean) {
  return useQuery({
    queryKey: ['promoted_groups'],
    queryFn: async (): Promise<PromotedGroup[]> => {
      const { data, error } = await (supabase as any).rpc('list_promoted_groups');
      if (error) throw error;
      return (data as PromotedGroup[]) || [];
    },
    enabled,
    staleTime: 60_000,
  });
}
