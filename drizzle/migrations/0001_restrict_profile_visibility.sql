CREATE INDEX IF NOT EXISTS profiles_phone_idx ON public.profiles (phone);

CREATE OR REPLACE FUNCTION public.visible_profile_user_ids()
RETURNS SETOF uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT auth.uid()
  UNION
  SELECT b.user_id FROM public.group_members a
    JOIN public.group_members b ON b.group_id = a.group_id
   WHERE a.user_id = auth.uid()
  UNION
  SELECT g.created_by FROM public.group_members a
    JOIN public.groups g ON g.id = a.group_id
   WHERE a.user_id = auth.uid()
  UNION
  SELECT l.user_id FROM public.group_members a
    JOIN public.listings l ON l.group_id = a.group_id
   WHERE a.user_id = auth.uid()
  UNION
  SELECT p.user_id FROM public.imported_contacts ic
    JOIN public.profiles p ON p.phone = ic.contact_phone
   WHERE ic.user_id = auth.uid() AND ic.contact_phone <> ''
  UNION
  SELECT CASE WHEN c.from_user_id = auth.uid() THEN c.to_user_id ELSE c.from_user_id END
    FROM public.collaboration_requests c
   WHERE auth.uid() IN (c.from_user_id, c.to_user_id)
  UNION
  SELECT CASE WHEN t.owner_id = auth.uid() THEN t.taker_id ELSE t.owner_id END
    FROM public.listing_takes t
   WHERE auth.uid() IN (t.owner_id, t.taker_id)
  UNION
  SELECT r.user_id FROM public.group_join_requests r
    JOIN public.groups g ON g.id = r.group_id
   WHERE g.created_by = auth.uid()
  UNION
  SELECT l.user_id FROM public.listings l WHERE l.is_featured
$$;
REVOKE EXECUTE ON FUNCTION public.visible_profile_user_ids() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.visible_profile_user_ids() TO authenticated, service_role;

ALTER POLICY "Authenticated can view profiles" ON public.profiles
  USING (
    user_id IN (SELECT public.visible_profile_user_ids())
    OR (SELECT public.is_app_admin((SELECT auth.uid())))
  );
ALTER POLICY "Authenticated can view profiles" ON public.profiles RENAME TO "Users view related profiles";

-- Check which of the phone numbers the caller already knows belong to a member.
CREATE OR REPLACE FUNCTION public.find_profiles_by_phones(_phones text[])
RETURNS TABLE(user_id uuid, first_name text, last_name text, phone text, avatar_url text)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF coalesce(array_length(_phones, 1), 0) > 2000 THEN RAISE EXCEPTION 'Too many phone numbers'; END IF;
  RETURN QUERY
    SELECT p.user_id, p.first_name, p.last_name, p.phone, p.avatar_url
      FROM public.profiles p
     WHERE p.phone = ANY(_phones) AND p.phone <> '';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.find_profiles_by_phones(text[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.find_profiles_by_phones(text[]) TO authenticated, service_role;

-- Agent directory for collaboration requests: name and photo only, never the phone.
CREATE OR REPLACE FUNCTION public.list_agent_directory()
RETURNS TABLE(user_id uuid, first_name text, last_name text, avatar_url text, in_my_contacts boolean)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  RETURN QUERY
    SELECT p.user_id, p.first_name, p.last_name, p.avatar_url,
           EXISTS (SELECT 1 FROM public.imported_contacts ic
                    WHERE ic.user_id = auth.uid() AND ic.contact_phone = p.phone AND p.phone <> '') AS in_my_contacts
      FROM public.profiles p
     WHERE p.user_id <> auth.uid()
     ORDER BY p.created_at DESC
     LIMIT 1000;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.list_agent_directory() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.list_agent_directory() TO authenticated, service_role;