BEGIN;

-- Keep the version outside the JSON used by the selection RPC's exact CAS.
-- Existing selections keep a null version until replaced. No history rewrite.
ALTER TABLE public.reading_records ADD COLUMN selection_id uuid;
CREATE FUNCTION public.stamp_one_verse_selection() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.one_verse IS NULL THEN
    NEW.selection_id := NULL;
  ELSIF TG_OP = 'INSERT' OR OLD.one_verse IS NULL OR
     (OLD.one_verse->'book', OLD.one_verse->'chapter', OLD.one_verse->'verse', OLD.one_verse->'trackType')
     IS DISTINCT FROM
     (NEW.one_verse->'book', NEW.one_verse->'chapter', NEW.one_verse->'verse', NEW.one_verse->'trackType') THEN
    NEW.selection_id := gen_random_uuid();
  ELSE
    NEW.selection_id := OLD.selection_id;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.stamp_one_verse_selection() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER stamp_one_verse_selection BEFORE INSERT OR UPDATE OF one_verse, selection_id ON public.reading_records
  FOR EACH ROW EXECUTE FUNCTION public.stamp_one_verse_selection();

-- Caller sends only the selection identity and one change. Keep RLS in force.
CREATE FUNCTION public.save_one_verse_progress(
  p_owner uuid, p_day integer, p_target jsonb, p_kind text, p_value jsonb, p_base text
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  owner_id uuid := auth.uid();
  v jsonb;
  selection uuid;
  methods jsonb;
  note jsonb;
  stamp text;
BEGIN
  IF owner_id IS NULL OR owner_id IS DISTINCT FROM p_owner THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF p_day IS NULL OR p_day NOT BETWEEN 1 AND 365 THEN RAISE EXCEPTION 'INVALID_DAY'; END IF;

  SELECT one_verse, selection_id INTO v, selection FROM public.reading_records
    WHERE user_id = owner_id AND day_index = p_day FOR UPDATE;
  IF NOT FOUND OR v IS NULL OR jsonb_typeof(v) IS DISTINCT FROM 'object'
     OR p_target IS DISTINCT FROM jsonb_build_object(
       'book',v->'book','chapter',v->'chapter','verse',v->'verse',
       'trackType',v->'trackType','selectionId',selection)
  THEN RAISE EXCEPTION 'STALE_SELECTION'; END IF;

  stamp := to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"');
  IF p_kind = 'memory' THEN
    IF p_value IS NULL OR p_value NOT IN ('"voice"'::jsonb, '"writing"'::jsonb)
      THEN RAISE EXCEPTION 'INVALID_METHOD'; END IF;
    methods := CASE WHEN jsonb_typeof(v->'memorizedMethods') = 'array'
                    THEN v->'memorizedMethods' ELSE '[]'::jsonb END;
    -- A lost response or another successful attempt already advanced the
    -- timestamp. Replaying the same method from that snapshot is a no-op.
    IF v->>'isMemorized' = 'true' AND methods @> jsonb_build_array(p_value)
       AND v->>'memorizedAt' IS DISTINCT FROM p_base THEN RETURN v; END IF;
    IF NOT methods @> jsonb_build_array(p_value) THEN methods := methods || jsonb_build_array(p_value); END IF;
    v := v || jsonb_build_object('isMemorized',true,'memorizedAt',stamp,'memorizedMethods',methods);
  ELSIF p_kind IN ('meditation','prayer','thanks','application') THEN
    IF jsonb_typeof(p_value) IS DISTINCT FROM (CASE WHEN p_kind = 'application' THEN 'array' ELSE 'string' END)
      THEN RAISE EXCEPTION 'INVALID_MEMO'; END IF;
    note := CASE jsonb_typeof(v->'memo')
      WHEN 'object' THEN v->'memo'
      WHEN 'string' THEN jsonb_build_object('meditation',v->'memo')
      ELSE '{}'::jsonb END;
    IF v->>'memoUpdatedAt' IS DISTINCT FROM p_base THEN
      IF note->p_kind = p_value THEN RETURN v; END IF;
      RAISE EXCEPTION 'STALE_MEMO';
    END IF;
    v := v || jsonb_build_object('memo',note || jsonb_build_object(p_kind,p_value),'memoUpdatedAt',stamp);
  ELSE
    RAISE EXCEPTION 'INVALID_CHANGE';
  END IF;

  UPDATE public.reading_records SET one_verse = v
    WHERE user_id = owner_id AND day_index = p_day RETURNING one_verse INTO v;
  IF NOT FOUND THEN RAISE EXCEPTION 'WRITE_FAILED'; END IF;
  RETURN v;
END $$;
REVOKE ALL ON FUNCTION public.save_one_verse_progress(uuid,integer,jsonb,text,jsonb,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_one_verse_progress(uuid,integer,jsonb,text,jsonb,text) TO authenticated;
COMMIT;
