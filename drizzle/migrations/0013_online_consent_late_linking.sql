CREATE OR REPLACE FUNCTION public.online_consent_targets(_consent_id uuid)
 RETURNS TABLE(target_kind text, target_id uuid, parent_id uuid, order_number text, first_name text, surname text, id_number text, match_kind text)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
 IF coalesce(auth.role(),'') <> 'service_role' AND NOT public.is_master_admin(auth.uid()) THEN RAISE EXCEPTION 'Master Admin access required'; END IF;
 RETURN QUERY WITH targets AS (
 SELECT 'intake'::text kind,c.id tid,i.id pid,i.order_number ord,c.first_name fn,c.surname sn,c.id_number ident FROM public.manual_risk_intake_candidates c JOIN public.manual_risk_intakes i ON i.id=c.intake_id WHERE i.status='pending' AND i.processed_submission_id IS NULL
 -- Released, invoiced and historical archive orders stay eligible so a late consent can still be linked.
 UNION ALL SELECT 'candidate',c.id,s.id,s.order_number,c.first_name,c.surname,c.id_number FROM public.manual_risk_candidates c JOIN public.manual_risk_submissions s ON s.id=c.submission_id WHERE c.superseded_by_candidate_id IS NULL
 ) SELECT t.kind,t.tid,t.pid,t.ord,t.fn,t.sn,t.ident,public.consent_match_kind(o.id_number,o.first_name,o.surname,t.ident,t.fn,t.sn)
 FROM targets t CROSS JOIN public.online_candidate_consents o WHERE o.id=_consent_id
 AND public.consent_match_kind(o.id_number,o.first_name,o.surname,t.ident,t.fn,t.sn) IS NOT NULL
 AND NOT EXISTS(SELECT 1 FROM public.online_consent_reviews r WHERE r.consent_id=o.id AND r.target_id=t.tid AND r.action='rejected')
 AND NOT EXISTS(SELECT 1 FROM public.online_candidate_consents used WHERE used.id<>o.id AND (used.linked_candidate_id=t.tid OR used.linked_intake_candidate_id=t.tid)) ORDER BY t.ord,t.tid;
END $function$;

CREATE OR REPLACE FUNCTION public.refresh_online_consent_matches()
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE o record; t record; matches integer; live_matches integer; claimants integer;
BEGIN
 IF coalesce(auth.role(),'') <> 'service_role' AND NOT public.is_master_admin(auth.uid()) AND pg_trigger_depth()=0 THEN RAISE EXCEPTION 'Master Admin access required'; END IF;
 PERFORM pg_advisory_xact_lock(7292026);
 FOR o IN SELECT id,id_number,first_name,surname FROM public.online_candidate_consents WHERE status='waiting' ORDER BY created_at,id LOOP
 -- A current request or order wins; an archive order links automatically only when nothing current matches.
 SELECT count(*), count(*) FILTER (WHERE NOT (x.target_kind='candidate' AND EXISTS(SELECT 1 FROM public.manual_risk_submissions s WHERE s.id=x.parent_id AND s.is_archive)))
 INTO matches, live_matches FROM public.online_consent_targets(o.id) x WHERE x.match_kind='exact';
 IF live_matches=1 OR (live_matches=0 AND matches=1) THEN
 SELECT * INTO t FROM public.online_consent_targets(o.id) x WHERE x.match_kind='exact'
 AND (live_matches=0 OR NOT (x.target_kind='candidate' AND EXISTS(SELECT 1 FROM public.manual_risk_submissions s WHERE s.id=x.parent_id AND s.is_archive)));
 SELECT count(*) INTO claimants FROM public.online_candidate_consents c WHERE c.status='waiting' AND public.consent_normalize(c.id_number)=public.consent_normalize(o.id_number) AND public.consent_normalize(c.first_name)=public.consent_normalize(o.first_name) AND public.consent_normalize(c.surname)=public.consent_normalize(o.surname);
 IF claimants=1 THEN PERFORM public.attach_online_consent(o.id,t.target_kind,t.target_id,'automatic','Exact ID, first name and surname'); END IF;
 END IF;
 END LOOP;
END $function$;