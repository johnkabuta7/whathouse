CREATE TABLE public.cities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  province text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.cities TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cities TO authenticated;
GRANT ALL ON public.cities TO service_role;
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read cities" ON public.cities FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins add cities" ON public.cities FOR INSERT TO authenticated
  WITH CHECK ((select public.is_app_admin((select auth.uid()))));
CREATE POLICY "Admins edit cities" ON public.cities FOR UPDATE TO authenticated
  USING ((select public.is_app_admin((select auth.uid()))))
  WITH CHECK ((select public.is_app_admin((select auth.uid()))));
CREATE POLICY "Admins delete cities" ON public.cities FOR DELETE TO authenticated
  USING ((select public.is_app_admin((select auth.uid()))));

INSERT INTO public.cities (name, province) VALUES
  ('Kinshasa', 'Kinshasa'),
  ('Lubumbashi', 'Haut-Katanga'),
  ('Likasi', 'Haut-Katanga'),
  ('Kolwezi', 'Lualaba'),
  ('Goma', 'Nord-Kivu'),
  ('Butembo', 'Nord-Kivu'),
  ('Beni', 'Nord-Kivu'),
  ('Bukavu', 'Sud-Kivu'),
  ('Uvira', 'Sud-Kivu'),
  ('Kisangani', 'Tshopo'),
  ('Matadi', 'Kongo-Central'),
  ('Boma', 'Kongo-Central'),
  ('Moanda', 'Kongo-Central'),
  ('Mbuji-Mayi', 'Kasaï-Oriental'),
  ('Kananga', 'Kasaï-Central'),
  ('Bunia', 'Ituri'),
  ('Kindu', 'Maniema'),
  ('Mbandaka', 'Équateur'),
  ('Kikwit', 'Kwilu'),
  ('Kalemie', 'Tanganyika');

ALTER TABLE public.listings ADD COLUMN city_id uuid REFERENCES public.cities(id) ON DELETE SET NULL;
CREATE INDEX listings_city_id_idx ON public.listings (city_id);

CREATE OR REPLACE FUNCTION public.my_dashboard_stats()
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT CASE WHEN auth.uid() IS NULL THEN NULL ELSE jsonb_build_object(
    'listings', (SELECT count(*) FROM public.listings WHERE user_id = auth.uid()),
    'groups', (SELECT count(*) FROM public.group_members WHERE user_id = auth.uid()),
    'takes', (SELECT count(*) FROM public.listing_takes WHERE owner_id = auth.uid()),
    'likes', (SELECT count(*) FROM public.listing_likes ll JOIN public.listings l ON l.id = ll.listing_id WHERE l.user_id = auth.uid()),
    'monthly', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('month', to_char(s.m, 'YYYY-MM'), 'count', s.c) ORDER BY s.m), '[]'::jsonb)
      FROM (
        SELECT gs AS m,
               (SELECT count(*) FROM public.listings l
                 WHERE l.user_id = auth.uid() AND date_trunc('month', l.created_at) = gs) AS c
        FROM generate_series(date_trunc('month', now()) - interval '11 months', date_trunc('month', now()), interval '1 month') gs
      ) s
    ),
    'cities', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'count', s.c) ORDER BY s.c DESC), '[]'::jsonb)
      FROM (
        SELECT coalesce(ci.name, 'Non précisée') AS name, count(*) AS c
        FROM public.listings l LEFT JOIN public.cities ci ON ci.id = l.city_id
        WHERE l.user_id = auth.uid()
        GROUP BY 1
      ) s
    )
  ) END
$$;
REVOKE EXECUTE ON FUNCTION public.my_dashboard_stats() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_dashboard_stats() TO authenticated, service_role;