CREATE TABLE public.site_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zone text NOT NULL CHECK (zone IN ('home_hero','dashboard_hero','home_col3','home_col4')),
  type text NOT NULL CHECK (type IN ('hero','zwandako','vedette','conseils','groupes_actifs','contacts','slider','groupes_choisis','image','annonce')),
  title text NOT NULL DEFAULT '',
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX site_blocks_zone_order_idx ON public.site_blocks (zone, sort_order);

GRANT SELECT ON public.site_blocks TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_blocks TO authenticated;
GRANT ALL ON public.site_blocks TO service_role;

ALTER TABLE public.site_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Visitors view active site blocks" ON public.site_blocks
  FOR SELECT TO anon USING (active = true);
CREATE POLICY "Users view active site blocks, admins all" ON public.site_blocks
  FOR SELECT TO authenticated USING (active = true OR (select public.is_app_admin((select auth.uid()))));
CREATE POLICY "Admins add site blocks" ON public.site_blocks
  FOR INSERT TO authenticated WITH CHECK ((select public.is_app_admin((select auth.uid()))));
CREATE POLICY "Admins edit site blocks" ON public.site_blocks
  FOR UPDATE TO authenticated USING ((select public.is_app_admin((select auth.uid())))) WITH CHECK ((select public.is_app_admin((select auth.uid()))));
CREATE POLICY "Admins delete site blocks" ON public.site_blocks
  FOR DELETE TO authenticated USING ((select public.is_app_admin((select auth.uid()))));

CREATE TRIGGER site_blocks_set_updated_at BEFORE UPDATE ON public.site_blocks
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.site_blocks (zone, type, title, config, sort_order) VALUES
  ('home_hero', 'hero', 'Whathouse', jsonb_build_object(
     'tagline', 'Connectez, collaborez, partagez pour aller',
     'highlight', 'plus loin ensemble.',
     'text', 'La plateforme qui rassemble les professionnels de l''immobilier pour créer des groupes, partager des annonces et développer votre réseau.',
     'image_url', ''), 0),
  ('dashboard_hero', 'hero', 'Bienvenue sur Whathouse !', jsonb_build_object(
     'text', 'Gérez vos annonces, suivez vos groupes et trouvez de nouveaux partenaires.',
     'image_url', ''), 0),
  ('home_col3', 'zwandako', 'À la une sur Zwandako', '{}'::jsonb, 0),
  ('home_col3', 'vedette', 'En vedette', '{}'::jsonb, 1),
  ('home_col3', 'conseils', 'Post immobilier', '{}'::jsonb, 2),
  ('home_col4', 'groupes_actifs', 'Groupes actifs', '{}'::jsonb, 0),
  ('home_col4', 'contacts', 'Mes contacts', '{}'::jsonb, 1),
  ('home_col4', 'slider', 'Slider', '{}'::jsonb, 2);

CREATE OR REPLACE FUNCTION public.list_promoted_groups()
RETURNS TABLE(id uuid, name text, description text, image_url text, member_count integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT g.id, g.name, g.description, g.image_url,
         (SELECT count(*)::int FROM public.group_members m WHERE m.group_id = g.id)
  FROM public.groups g
  WHERE auth.uid() IS NOT NULL
    AND g.id::text IN (
      SELECT e.value
      FROM public.site_blocks b
      CROSS JOIN LATERAL jsonb_array_elements_text(
        CASE WHEN jsonb_typeof(b.config -> 'group_ids') = 'array' THEN b.config -> 'group_ids' ELSE '[]'::jsonb END
      ) AS e(value)
      WHERE b.active AND b.type = 'groupes_choisis'
    )
  ORDER BY g.name
$$;
REVOKE EXECUTE ON FUNCTION public.list_promoted_groups() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.list_promoted_groups() TO authenticated, service_role;