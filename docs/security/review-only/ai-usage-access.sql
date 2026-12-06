-- Review-only SQL. Do not apply to production until staging tests pass.
-- Intended caller: trusted server clients which validate the user's token first.
BEGIN;
CREATE OR REPLACE FUNCTION public.consume_ai_use(_user_id uuid, _feature text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE _tier text; _limit int; _used int;
BEGIN
  IF _user_id IS NULL OR _feature IS NULL OR length(btrim(_feature)) = 0 OR length(_feature) > 128 THEN
    RAISE EXCEPTION 'invalid input' USING errcode = '22023';
  END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(_user_id::text));
  SELECT tier INTO _tier FROM public.subscriptions WHERE user_id = _user_id AND status = 'active';
  _limit := CASE _tier WHEN 'tier2' THEN 50 WHEN 'tier1' THEN 25 ELSE 0 END;
  SELECT count(*) INTO _used FROM public.ai_usage WHERE user_id = _user_id AND created_at >= pg_catalog.date_trunc('month', pg_catalog.now());
  IF _used >= _limit THEN
    RETURN pg_catalog.jsonb_build_object('allowed',false,'used',_used,'limit',_limit,'tier',COALESCE(_tier,'free'));
  END IF;
  INSERT INTO public.ai_usage(user_id,feature) VALUES (_user_id,_feature);
  RETURN pg_catalog.jsonb_build_object('allowed',true,'used',_used+1,'limit',_limit,'tier',COALESCE(_tier,'free'));
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.consume_ai_use(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_ai_use(uuid,text) TO service_role;
COMMIT;
