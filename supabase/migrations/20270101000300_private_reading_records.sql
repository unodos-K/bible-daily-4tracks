BEGIN;
SET LOCAL lock_timeout = '5s';

-- Keep original rows owner-only even if a previous permissive SELECT policy exists.
ALTER TABLE public.reading_records ENABLE ROW LEVEL SECURITY;
ALTER POLICY "Anyone can view read records" ON public.reading_records
  TO authenticated USING (user_id = (SELECT auth.uid()));
ALTER POLICY "Anyone can view read records" ON public.reading_records RENAME TO reading_self_select;
REVOKE SELECT ON public.reading_records FROM PUBLIC, anon;
GRANT SELECT ON public.reading_records TO authenticated;
CREATE POLICY reading_self_boundary ON public.reading_records AS RESTRICTIVE FOR SELECT TO PUBLIC
  USING (user_id = (SELECT auth.uid()));

-- Only the current, completed choice is shared. Never return the user's JSON.
CREATE FUNCTION journey_private.friend_one_verses(p_authors uuid[])
RETURNS TABLE (user_id uuid, day_index integer, read_date date, completed_at timestamptz,
  reference text, "displayText" text, "rawText" text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT r.user_id, r.day_index::integer, r.read_date, r.completed_at,
    r.one_verse->>'reference', r.one_verse->>'displayText', r.one_verse->>'rawText'
  FROM public.reading_records r
  WHERE r.user_id = ANY(p_authors)
    AND r.completed_at IS NOT NULL AND r.one_verse IS NOT NULL
    AND r.user_id <> (SELECT auth.uid())
    AND EXISTS (SELECT FROM public.friendships f
      WHERE f.user_id=(SELECT auth.uid()) AND f.friend_id=r.user_id AND f.status='accepted')
    AND EXISTS (SELECT FROM public.friendships f
      WHERE f.friend_id=(SELECT auth.uid()) AND f.user_id=r.user_id AND f.status='accepted')
$$;
REVOKE ALL ON FUNCTION journey_private.friend_one_verses(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION journey_private.friend_one_verses(uuid[]) TO authenticated;

CREATE FUNCTION public.friend_one_verses(p_authors uuid[])
RETURNS TABLE (user_id uuid, day_index integer, read_date date, completed_at timestamptz,
  reference text, "displayText" text, "rawText" text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT * FROM journey_private.friend_one_verses($1)
$$;
REVOKE ALL ON FUNCTION public.friend_one_verses(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.friend_one_verses(uuid[]) TO authenticated;

-- Do not reveal private practice or streaks through the notification inbox.
-- Keep existing rows for the owner's archive and administrative audit.
CREATE POLICY notifications_private_activity ON public.notifications AS RESTRICTIVE
  FOR SELECT TO authenticated USING (type NOT IN ('memorization_completed','reading_streak_achieved'));
COMMIT;
