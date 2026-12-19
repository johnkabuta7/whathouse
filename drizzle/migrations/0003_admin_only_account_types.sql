CREATE OR REPLACE FUNCTION public.protect_profile_privileges()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Changes made by another database trigger (signup, star for group creators)
  -- and by the backend itself (no signed-in user) pass through.
  IF pg_trigger_depth() > 1 OR auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF public.is_app_admin(auth.uid()) THEN
    IF TG_OP = 'UPDATE' AND NEW.user_id = auth.uid()
       AND NEW.account_type IS DISTINCT FROM OLD.account_type THEN
      RAISE EXCEPTION 'Vous ne pouvez pas modifier votre propre type de compte';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.account_type := 'agent';
    NEW.stars := 0;
    NEW.show_stars := true;
  ELSE
    NEW.user_id := OLD.user_id;
    NEW.account_type := OLD.account_type;
    NEW.stars := OLD.stars;
    NEW.show_stars := OLD.show_stars;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.protect_profile_privileges() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS protect_profile_privileges_trigger ON public.profiles;
CREATE TRIGGER protect_profile_privileges_trigger
BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privileges();

CREATE OR REPLACE FUNCTION public.sync_admin_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.account_type = 'admin' THEN
    IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = NEW.user_id AND role = 'admin') THEN
      DELETE FROM public.user_roles WHERE user_id = NEW.user_id;
      INSERT INTO public.user_roles(user_id, role) VALUES (NEW.user_id, 'admin');
    END IF;
  ELSIF TG_OP = 'UPDATE' AND OLD.account_type = 'admin' THEN
    DELETE FROM public.user_roles WHERE user_id = NEW.user_id AND role = 'admin';
  END IF;
  RETURN NEW;
END;
$$;

ALTER POLICY "Admins see join requests" ON public.group_join_requests
  TO authenticated
  USING (
    user_id = (select auth.uid())
    OR public.is_group_creator(group_id, (select auth.uid()))
    OR (select public.is_app_admin((select auth.uid())))
  );

ALTER POLICY "Admins update join requests" ON public.group_join_requests
  TO authenticated
  USING (
    public.is_group_creator(group_id, (select auth.uid()))
    OR (select public.is_app_admin((select auth.uid())))
  );

CREATE INDEX IF NOT EXISTS group_join_requests_status_idx ON public.group_join_requests (status, created_at DESC);