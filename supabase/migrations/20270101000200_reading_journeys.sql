BEGIN;

-- Keep privileged code outside the Data API. Only the five owner-checked
-- entry points are callable by authenticated users. No direct table access.
CREATE SCHEMA journey_private;
REVOKE ALL ON SCHEMA journey_private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA journey_private TO authenticated;

-- Existing primary keys continue to describe only the active plan. NULL is
-- the original plan, including accounts created before this migration.
ALTER TABLE public.reading_settings ADD COLUMN journey_id uuid;
CREATE TABLE public.reading_archives (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  start_date date NOT NULL,
  closed_at timestamptz NOT NULL DEFAULT now(),
  plan_version text NOT NULL DEFAULT 'four-tracks-365-v1',
  summary jsonb NOT NULL,
  snapshot jsonb NOT NULL
);
CREATE INDEX reading_archives_owner ON public.reading_archives(user_id, closed_at DESC);
ALTER TABLE public.reading_archives ENABLE ROW LEVEL SECURITY;
-- No direct writes or broad friend visibility. RPCs always derive the owner from auth.uid().
REVOKE ALL ON public.reading_archives FROM PUBLIC, anon, authenticated;
-- Older apps must never be able to run the previous non-atomic reset.
REVOKE DELETE ON public.reading_records FROM anon, authenticated;
REVOKE UPDATE, DELETE ON public.reading_settings FROM anon, authenticated;

-- Serialize writes with rollover, including inserts into a previously empty Day.
-- A suspended reader from a past period must not write into today's Day 1.
CREATE FUNCTION journey_private.guard_reading_journey() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE owner_id uuid; active uuid;
BEGIN
  IF TG_TABLE_NAME = 'one_verse_likes' THEN
    owner_id := coalesce(NEW.author_id,OLD.author_id);
  ELSE
    owner_id := coalesce(NEW.user_id,OLD.user_id);
  END IF;
  SELECT journey_id INTO active FROM public.reading_settings WHERE user_id=owner_id FOR SHARE;
  IF TG_TABLE_NAME = 'one_verse_likes' THEN
    IF TG_OP = 'INSERT' AND active IS NOT NULL AND NOT EXISTS (
      SELECT FROM public.reading_records WHERE user_id=owner_id AND day_index=NEW.day_index
        AND completed_at IS NOT NULL AND one_verse IS NOT NULL
    ) THEN RAISE EXCEPTION 'STALE_JOURNEY'; END IF;
  ELSIF active IS NOT NULL AND owner_id = auth.uid()
    AND current_setting('app.journey',true) IS DISTINCT FROM active::text
  THEN
    -- Memory and memo updates already check selection_id under a row lock.
    IF TG_TABLE_NAME='reading_records' AND TG_OP='UPDATE' THEN
      IF (NEW.one_verse->'book', NEW.one_verse->'chapter', NEW.one_verse->'verse', NEW.one_verse->'trackType')
         IS NOT DISTINCT FROM
         (OLD.one_verse->'book', OLD.one_verse->'chapter', OLD.one_verse->'verse', OLD.one_verse->'trackType')
      THEN RETURN NEW; END IF;
    END IF;
    RAISE EXCEPTION 'STALE_JOURNEY';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION journey_private.guard_reading_journey() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_reading_journey BEFORE INSERT OR UPDATE ON public.reading_records
  FOR EACH ROW EXECUTE FUNCTION journey_private.guard_reading_journey();
CREATE TRIGGER guard_reading_marks BEFORE INSERT OR DELETE ON public.one_verse_candidates
  FOR EACH ROW EXECUTE FUNCTION journey_private.guard_reading_journey();
CREATE TRIGGER guard_reading_likes BEFORE INSERT OR DELETE ON public.one_verse_likes
  FOR EACH ROW EXECUTE FUNCTION journey_private.guard_reading_journey();

-- Selection and Mark requests after a restart carry the plan seen by the reader.
CREATE FUNCTION journey_private.write_journey_verse(p_owner uuid, p_journey uuid, p_day integer,
  p_action text, p_verse jsonb, p_expected jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL OR uid IS DISTINCT FROM p_owner THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  PERFORM FROM public.reading_settings WHERE user_id=uid AND journey_id=p_journey FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'STALE_JOURNEY'; END IF;
  PERFORM set_config('app.journey',p_journey::text,true);
  IF p_action='select' THEN
    RETURN public.set_one_verse_selection(p_day,p_verse,p_expected);
  ELSIF p_action='mark' THEN
    INSERT INTO public.one_verse_candidates
      (user_id,day_index,track_type,book,chapter,verse,raw_text,display_text,chunks,reference)
    VALUES (uid,p_day,p_verse->>'trackType',p_verse->>'book',(p_verse->>'chapter')::integer,
      (p_verse->>'verse')::integer,p_verse->>'rawText',p_verse->>'displayText',
      p_verse->'chunks',p_verse->>'reference') ON CONFLICT DO NOTHING;
  ELSIF p_action='unmark' THEN
    DELETE FROM public.one_verse_candidates WHERE user_id=uid AND day_index=p_day
      AND book=p_verse->>'book' AND chapter=(p_verse->>'chapter')::integer AND verse=(p_verse->>'verse')::integer;
  ELSE RAISE EXCEPTION 'INVALID_ACTION'; END IF;
  RETURN true;
END $$;

-- Keep the full source records private. Summaries contain no text, prayers or user IDs.
CREATE FUNCTION journey_private.journey_snapshot(uid uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = '' AS $$
 SELECT jsonb_build_object(
  'records',coalesce((SELECT jsonb_agg(to_jsonb(r)-'user_id' ORDER BY r.day_index)
    FROM public.reading_records r WHERE r.user_id=uid AND (r.completed_at IS NOT NULL OR r.one_verse IS NOT NULL)), '[]'),
  'marks',coalesce((SELECT jsonb_agg(to_jsonb(m)-'user_id' ORDER BY m.created_at)
    FROM public.one_verse_candidates m WHERE m.user_id=uid),'[]'),
  'history',coalesce((SELECT jsonb_agg(to_jsonb(h)-'user_id' ORDER BY h.archived_at)
    FROM public.one_verse_selection_history h WHERE h.user_id=uid),'[]'),
  'likes',coalesce((SELECT jsonb_agg(to_jsonb(l)-'author_id')
    FROM public.one_verse_likes l WHERE l.author_id=uid),'[]')
 )
$$;
CREATE FUNCTION journey_private.journey_summary(s jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
 SELECT jsonb_build_object(
   'days',coalesce(jsonb_agg(jsonb_build_array(day_index,completed_at) ORDER BY day_index)
     FILTER (WHERE completed_at IS NOT NULL AND day_index BETWEEN 1 AND 365),'[]'),
   'verses',count(one_verse),
   'memory',count(*) FILTER(WHERE one_verse->>'isMemorized'='true'),
   'memos',count(*) FILTER(WHERE CASE jsonb_typeof(one_verse->'memo')
      WHEN 'string' THEN btrim(one_verse->>'memo') <> ''
      WHEN 'object' THEN EXISTS (SELECT FROM jsonb_each(one_verse->'memo') AS m
        WHERE m.value NOT IN ('[]','null','false') AND btrim(m.value #>> '{}') <> '')
      ELSE false END),
   'marks',jsonb_array_length(s->'marks'), 'likes',jsonb_array_length(s->'likes'),
   'history',jsonb_array_length(s->'history')
 ) FROM jsonb_to_recordset(s->'records') AS r(day_index integer,completed_at text,one_verse jsonb)
$$;
REVOKE ALL ON FUNCTION journey_private.journey_snapshot(uuid), journey_private.journey_summary(jsonb) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION journey_private.reading_journeys(p_owner uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = '' AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL OR uid IS DISTINCT FROM p_owner THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  RETURN (SELECT coalesce(jsonb_agg(j ORDER BY closed DESC NULLS FIRST),'[]') FROM (
    SELECT journey_private.journey_summary(journey_private.journey_snapshot(uid)) ||
      jsonb_build_object('id',journey_id,'start',start_date,'closed',NULL) j, NULL::timestamptz closed
      FROM public.reading_settings WHERE user_id=uid
    UNION ALL
    SELECT summary || jsonb_build_object('id',id,'start',start_date,'closed',closed_at), closed_at
      FROM public.reading_archives WHERE user_id=uid
  ) plans);
END $$;

CREATE FUNCTION journey_private.reading_journey_detail(p_owner uuid, p_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = '' AS $$
DECLARE uid uuid := auth.uid(); s jsonb;
BEGIN
  IF uid IS NULL OR uid IS DISTINCT FROM p_owner THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF EXISTS (SELECT FROM public.reading_settings WHERE user_id=uid AND journey_id IS NOT DISTINCT FROM p_id)
    THEN s := journey_private.journey_snapshot(uid);
  ELSE
    SELECT snapshot INTO s FROM public.reading_archives WHERE user_id=uid AND id=p_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'JOURNEY_NOT_FOUND'; END IF;
  END IF;
  RETURN s-'likes';
END $$;

CREATE FUNCTION journey_private.start_reading_journey(p_owner uuid,p_expected uuid,p_start date)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid uuid := auth.uid(); previous public.reading_settings%ROWTYPE;
  next_id uuid := gen_random_uuid(); archive_id uuid; s jsonb; summary jsonb;
  today date := (now() AT TIME ZONE 'Asia/Seoul')::date;
BEGIN
  IF uid IS NULL OR uid IS DISTINCT FROM p_owner THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT * INTO previous FROM public.reading_settings WHERE user_id=uid FOR UPDATE;
  IF NOT FOUND THEN
    IF p_expected IS NOT NULL OR p_start IS NOT NULL OR EXISTS (SELECT FROM public.reading_records WHERE user_id=uid)
      OR EXISTS (SELECT FROM public.one_verse_candidates WHERE user_id=uid)
      OR EXISTS (SELECT FROM public.one_verse_selection_history WHERE user_id=uid)
      OR EXISTS (SELECT FROM public.one_verse_likes WHERE author_id=uid)
    THEN RAISE EXCEPTION 'STALE_JOURNEY'; END IF;
    INSERT INTO public.reading_settings(user_id,start_date,journey_id) VALUES(uid,today,next_id);
    RETURN next_id;
  END IF;
  IF previous.journey_id IS DISTINCT FROM p_expected OR previous.start_date IS DISTINCT FROM p_start
    THEN RAISE EXCEPTION 'STALE_JOURNEY'; END IF;
  archive_id := coalesce(previous.journey_id,gen_random_uuid());
  PERFORM set_config('app.journey',archive_id::text,true);
  s := journey_private.journey_snapshot(uid);
  IF EXISTS (SELECT FROM jsonb_each(s) x WHERE jsonb_array_length(x.value)>0) THEN
    summary := journey_private.journey_summary(s);
    INSERT INTO public.reading_archives(id,user_id,start_date,summary,snapshot)
      VALUES(archive_id,uid,previous.start_date,summary,s);
    -- Detach old Day links and free notification de-duplication keys without replaying activity.
    UPDATE public.notifications SET event_key='archive:'||archive_id||':'||event_key,
      related_day_index=NULL, metadata=metadata || jsonb_build_object('archived',true)
      WHERE event_key NOT LIKE 'archive:%' AND (
        (recipient_id=uid AND type='one_verse_liked') OR
        (actor_id=uid AND type IN ('one_verse_completed','memorization_completed','reading_streak_achieved')));
  END IF;
  DELETE FROM public.one_verse_likes WHERE author_id=uid;
  DELETE FROM public.one_verse_candidates WHERE user_id=uid;
  DELETE FROM public.one_verse_selection_history WHERE user_id=uid;
  DELETE FROM public.reading_records WHERE user_id=uid;
  UPDATE public.reading_settings SET start_date=today,journey_id=next_id,updated_at=now() WHERE user_id=uid;
  IF NOT FOUND THEN RAISE EXCEPTION 'RESTART_FAILED'; END IF;
  RETURN next_id;
END $$;

CREATE FUNCTION journey_private.delete_reading_archive(p_owner uuid,p_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL OR uid IS DISTINCT FROM p_owner THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  DELETE FROM public.reading_archives WHERE user_id=uid AND id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'JOURNEY_NOT_FOUND'; END IF;
  DELETE FROM public.notifications WHERE event_key LIKE ('archive:'||p_id||':%') AND
    (recipient_id=uid OR actor_id=uid);
  RETURN true;
END $$;

REVOKE ALL ON FUNCTION journey_private.reading_journeys(uuid), journey_private.reading_journey_detail(uuid,uuid),
 journey_private.start_reading_journey(uuid,uuid,date), journey_private.delete_reading_archive(uuid,uuid),
 journey_private.write_journey_verse(uuid,uuid,integer,text,jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION journey_private.reading_journeys(uuid), journey_private.reading_journey_detail(uuid,uuid),
 journey_private.start_reading_journey(uuid,uuid,date), journey_private.delete_reading_archive(uuid,uuid),
 journey_private.write_journey_verse(uuid,uuid,integer,text,jsonb,jsonb) TO authenticated;

CREATE FUNCTION public.write_journey_verse(p_owner uuid, p_journey uuid, p_day integer, p_action text, p_verse jsonb, p_expected jsonb)
RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  SELECT journey_private.write_journey_verse($1, $2, $3, $4, $5, $6)
$$;

CREATE FUNCTION public.reading_journeys(p_owner uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT journey_private.reading_journeys($1)
$$;

CREATE FUNCTION public.reading_journey_detail(p_owner uuid, p_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT journey_private.reading_journey_detail($1, $2)
$$;

CREATE FUNCTION public.start_reading_journey(p_owner uuid, p_expected uuid, p_start date)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  SELECT journey_private.start_reading_journey($1, $2, $3)
$$;

CREATE FUNCTION public.delete_reading_archive(p_owner uuid, p_id uuid)
RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  SELECT journey_private.delete_reading_archive($1, $2)
$$;

REVOKE ALL ON FUNCTION public.reading_journeys(uuid), public.reading_journey_detail(uuid,uuid),
 public.start_reading_journey(uuid,uuid,date), public.delete_reading_archive(uuid,uuid),
 public.write_journey_verse(uuid,uuid,integer,text,jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reading_journeys(uuid), public.reading_journey_detail(uuid,uuid),
 public.start_reading_journey(uuid,uuid,date), public.delete_reading_archive(uuid,uuid),
 public.write_journey_verse(uuid,uuid,integer,text,jsonb,jsonb) TO authenticated;
COMMIT;
