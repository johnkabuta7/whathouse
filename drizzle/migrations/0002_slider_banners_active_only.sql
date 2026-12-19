DROP POLICY IF EXISTS "Anyone can view active banners" ON public.slider_banners;

CREATE POLICY "Visitors view active banners" ON public.slider_banners
  FOR SELECT TO anon
  USING (active = true);

CREATE POLICY "Users view active banners, admins all" ON public.slider_banners
  FOR SELECT TO authenticated
  USING (active = true OR (select public.is_app_admin((select auth.uid()))));