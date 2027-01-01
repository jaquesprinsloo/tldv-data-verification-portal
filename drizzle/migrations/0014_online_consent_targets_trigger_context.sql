CREATE OR REPLACE FUNCTION public.online_consent_targets(_consent_id uuid)
 RETURNS TABLE(target_kind text, target_id uuid, parent_id uuid, order_number text, first_name text, surname text, id_number text, match_kind text)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
 -- Direct calls stay Master Admin/service only; the matching triggers may call it on behalf of any permitted write.
 IF coalesce(auth.role(),'') <> 'service_role' AND NOT public.is_master_admin(auth.uid()) AND pg_trigger_depth()=0 THEN RAISE EXCEPTION 'Master Admin access required'; END IF;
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