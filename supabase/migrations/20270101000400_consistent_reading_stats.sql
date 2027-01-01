BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE OR REPLACE FUNCTION journey_private.journey_summary(s jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
 SELECT jsonb_build_object(
   'days',coalesce(jsonb_agg(jsonb_build_array(day_index,completed_at) ORDER BY day_index)
     FILTER (WHERE completed_at IS NOT NULL AND day_index BETWEEN 1 AND 365),'[]'),
   'verses',count(one_verse),
   'memory',count(*) FILTER(WHERE one_verse->'isMemorized'='true'::jsonb),
   'memos',count(*) FILTER(WHERE CASE jsonb_typeof(one_verse->'memo')
      WHEN 'string' THEN one_verse->>'memo' ~ '[^[:space:]]'
      WHEN 'object' THEN
        EXISTS (SELECT FROM jsonb_each(one_verse->'memo') m
          WHERE m.key IN ('meditation','prayer','thanks') AND jsonb_typeof(m.value)='string'
            AND m.value #>> '{}' ~ '[^[:space:]]')
        OR EXISTS (SELECT FROM jsonb_array_elements(
          CASE WHEN jsonb_typeof(one_verse#>'{memo,application}')='array'
            THEN one_verse#>'{memo,application}' ELSE '[]'::jsonb END) a
          WHERE jsonb_typeof(a->'checked')='boolean' AND jsonb_typeof(a->'text')='string'
            AND a->>'text' ~ '[^[:space:]]')
      ELSE false END),
   'marks',jsonb_array_length(s->'marks'), 'likes',jsonb_array_length(s->'likes'),
   'history',jsonb_array_length(s->'history')
 ) FROM jsonb_to_recordset(s->'records') AS r(day_index integer,completed_at text,one_verse jsonb)
$$;

CREATE OR REPLACE FUNCTION public.admin_summary()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET timezone = 'Asia/Seoul'
AS $$
DECLARE
  today_kst date := (now() AT TIME ZONE 'Asia/Seoul')::date;
  total_users bigint;
  today_one_verse_users bigint;
  today_memorized_users bigint;
  legacy_one_verse bigint;
  completed_without_one_verse bigint;
  malformed_one_verse bigint;
  orphan_likes bigint;
  asymmetric_friendships bigint;
BEGIN
  PERFORM public.admin_require_access();

  SELECT count(*) INTO total_users FROM public.profiles;
  -- Some installations predate the administrator corrections table.
  IF to_regclass('public.admin_audit_logs') IS NULL THEN
    SELECT count(DISTINCT user_id) INTO today_one_verse_users
    FROM public.reading_records
    WHERE one_verse IS NOT NULL AND (completed_at AT TIME ZONE 'Asia/Seoul')::date = today_kst;
  ELSE
    -- Administrative dates change archive/progress, not evidence of user activity.
    -- For corrected rows retain the completion timestamp before the first correction.
    SELECT count(DISTINCT r.user_id) INTO today_one_verse_users
    FROM public.reading_records r
    LEFT JOIN LATERAL (SELECT a.before_values FROM public.admin_audit_logs a
      WHERE a.target_user_id=r.user_id AND a.day_index=r.day_index ORDER BY a.id LIMIT 1) original ON true
    WHERE r.one_verse IS NOT NULL AND r.completed_at IS NOT NULL
      AND ((CASE WHEN original.before_values IS NOT NULL
        THEN (original.before_values->>'completed_at')::timestamptz
        ELSE r.completed_at END) AT TIME ZONE 'Asia/Seoul')::date = today_kst;
  END IF;
  SELECT count(DISTINCT user_id) INTO today_memorized_users
  FROM public.reading_records
  WHERE one_verse->'isMemorized' = 'true'::jsonb
    AND CASE WHEN pg_catalog.pg_input_is_valid(one_verse->>'memorizedAt', 'timestamptz')
      THEN ((one_verse->>'memorizedAt')::timestamptz AT TIME ZONE 'Asia/Seoul')::date = today_kst
      ELSE false END;
  SELECT count(*) INTO legacy_one_verse
  FROM public.reading_records WHERE one_verse IS NOT NULL AND completed_at IS NULL;
  SELECT count(*) INTO completed_without_one_verse
  FROM public.reading_records WHERE completed_at IS NOT NULL AND one_verse IS NULL;
  SELECT count(*) INTO malformed_one_verse
  FROM public.reading_records
  WHERE one_verse IS NOT NULL
    AND (jsonb_typeof(one_verse) <> 'object'
      OR NOT (one_verse ? 'book')
      OR NOT (one_verse ? 'chapter')
      OR NOT (one_verse ? 'verse'));
  SELECT count(*) INTO orphan_likes
  FROM public.one_verse_likes l
  LEFT JOIN public.reading_records r
    ON r.user_id = l.author_id AND r.day_index = l.day_index AND r.one_verse IS NOT NULL
  WHERE r.user_id IS NULL;
  SELECT count(*) INTO asymmetric_friendships
  FROM public.friendships f
  WHERE f.status = 'accepted'
    AND NOT EXISTS (
      SELECT 1 FROM public.friendships reciprocal
      WHERE reciprocal.user_id = f.friend_id
        AND reciprocal.friend_id = f.user_id
        AND reciprocal.status = 'accepted'
    );

  RETURN jsonb_build_object(
    'todayKst', today_kst,
    'totalUsers', total_users,
    'todayOneVerseUsers', today_one_verse_users,
    'todayMemorizedUsers', today_memorized_users,
    'checks', jsonb_build_object(
      'oneVerseWithoutCompletion', legacy_one_verse,
      'completedWithoutOneVerse', completed_without_one_verse,
      'malformedOneVerse', malformed_one_verse,
      'orphanLikes', orphan_likes,
      'asymmetricFriendships', asymmetric_friendships
    )
  );
END;
$$;
REVOKE ALL ON FUNCTION journey_private.journey_summary(jsonb) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.admin_summary() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_summary() TO authenticated;
COMMIT;
