CREATE TABLE public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL,
  starts_at timestamptz NOT NULL,
  client_name text,
  client_phone text,
  location text,
  notes text,
  done boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX appointments_user_starts_idx ON public.appointments (user_id, starts_at);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.appointments TO authenticated;
GRANT ALL ON public.appointments TO service_role;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own appointments" ON public.appointments FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users add own appointments" ON public.appointments FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users edit own appointments" ON public.appointments FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own appointments" ON public.appointments FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.take_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  source text NOT NULL CHECK (source IN ('lead', 'listing')),
  ref_id text NOT NULL,
  title text,
  outcome text NOT NULL DEFAULT 'en_cours' CHECK (outcome IN ('en_cours', 'visite', 'conclu', 'sans_suite')),
  content text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, source, ref_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.take_reports TO authenticated;
GRANT ALL ON public.take_reports TO service_role;
ALTER TABLE public.take_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own reports" ON public.take_reports FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users add own reports" ON public.take_reports FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users edit own reports" ON public.take_reports FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own reports" ON public.take_reports FOR DELETE TO authenticated USING (user_id = (select auth.uid()));