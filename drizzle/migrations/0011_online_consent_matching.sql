ALTER TABLE public.online_candidate_consents
 ADD COLUMN linked_intake_candidate_id uuid REFERENCES public.manual_risk_intake_candidates(id) ON DELETE SET NULL,
 ADD COLUMN linked_candidate_id uuid REFERENCES public.manual_risk_candidates(id) ON DELETE SET NULL,
 ADD COLUMN linked_at timestamptz,
 ADD COLUMN linked_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
 ADD COLUMN link_method text;
CREATE INDEX online_consents_intake_link ON public.online_candidate_consents(linked_intake_candidate_id);
CREATE UNIQUE INDEX online_consents_candidate_link ON public.online_candidate_consents(linked_candidate_id) WHERE linked_candidate_id IS NOT NULL;
CREATE UNIQUE INDEX online_consents_unique_intake_link ON public.online_candidate_consents(linked_intake_candidate_id) WHERE linked_intake_candidate_id IS NOT NULL;
CREATE INDEX online_consents_linked_by ON public.online_candidate_consents(linked_by);
CREATE TABLE public.online_consent_reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), consent_id uuid NOT NULL REFERENCES public.online_candidate_consents(id) ON DELETE CASCADE,
 target_kind text NOT NULL, target_id uuid NOT NULL, action text NOT NULL, reason text NOT NULL DEFAULT '',
 reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.online_consent_reviews TO authenticated;
GRANT ALL ON public.online_consent_reviews TO service_role;
ALTER TABLE public.online_consent_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Master reads consent reviews" ON public.online_consent_reviews FOR SELECT TO authenticated USING ((select public.is_master_admin((select auth.uid()))));
CREATE INDEX online_consent_reviews_consent ON public.online_consent_reviews(consent_id, created_at, id);
CREATE INDEX online_consent_reviews_target ON public.online_consent_reviews(target_id);
CREATE INDEX online_consent_reviews_actor ON public.online_consent_reviews(reviewed_by);
CREATE OR REPLACE FUNCTION public.consent_normalize(_value text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT lower(regexp_replace(btrim(coalesce(_value,'')), '\s+', ' ', 'g')) $$;
CREATE INDEX online_consents_normalized_identity ON public.online_candidate_consents(public.consent_normalize(id_number),public.consent_normalize(first_name),public.consent_normalize(surname));
CREATE INDEX consent_intake_identity ON public.manual_risk_intake_candidates(public.consent_normalize(id_number),public.consent_normalize(first_name),public.consent_normalize(surname));
CREATE INDEX consent_candidate_identity ON public.manual_risk_candidates(public.consent_normalize(id_number),public.consent_normalize(first_name),public.consent_normalize(surname));
CREATE OR REPLACE FUNCTION public.consent_edit_distance(_a text,_b text) RETURNS integer LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE a text:=public.consent_normalize(_a); b text:=public.consent_normalize(_b); prev integer[]; cur integer[]; i integer; j integer;
BEGIN
 IF length(a)>200 OR length(b)>200 OR abs(length(a)-length(b))>2 THEN RETURN 3; END IF;
 IF a=b THEN RETURN 0; END IF; IF a='' OR b='' THEN RETURN greatest(length(a),length(b)); END IF;
 prev:=ARRAY(SELECT generate_series(0,length(b)));
 FOR i IN 1..length(a) LOOP cur:=ARRAY[i]; FOR j IN 1..length(b) LOOP cur:=array_append(cur,least(prev[j+1]+1,cur[j]+1,prev[j]+CASE WHEN substr(a,i,1)=substr(b,j,1) THEN 0 ELSE 1 END)); END LOOP; prev:=cur; END LOOP;
 RETURN prev[length(b)+1];
END $$;
CREATE OR REPLACE FUNCTION public.consent_match_kind(_id1 text,_first1 text,_last1 text,_id2 text,_first2 text,_last2 text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT CASE WHEN public.consent_normalize(_id1)='' OR public.consent_normalize(_first1)='' OR public.consent_normalize(_last1)='' OR public.consent_normalize(_id2)='' OR public.consent_normalize(_first2)='' OR public.consent_normalize(_last2)='' THEN NULL
 WHEN public.consent_normalize(_id1)=public.consent_normalize(_id2) AND public.consent_normalize(_first1)=public.consent_normalize(_first2) AND public.consent_normalize(_last1)=public.consent_normalize(_last2) THEN 'exact'
 WHEN public.consent_normalize(_first1)=public.consent_normalize(_first2) AND public.consent_normalize(_last1)=public.consent_normalize(_last2) AND public.consent_edit_distance(_id1,_id2) BETWEEN 1 AND 2 THEN 'near'
 WHEN public.consent_normalize(_id1)=public.consent_normalize(_id2) AND public.consent_edit_distance(_first1,_first2)+public.consent_edit_distance(_last1,_last2) BETWEEN 1 AND 2 THEN 'near' END
$$;
-- Internal target lookup is master/service-only; anonymous callers can never discover candidates.
CREATE OR REPLACE FUNCTION public.online_consent_targets(_consent_id uuid) RETURNS TABLE(target_kind text,target_id uuid,parent_id uuid,order_number text,first_name text,surname text,id_number text,match_kind text) LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF coalesce(auth.role(),'') <> 'service_role' AND NOT public.is_master_admin(auth.uid()) THEN RAISE EXCEPTION 'Master Admin access required'; END IF;
 RETURN QUERY WITH targets AS (
 SELECT 'intake'::text kind,c.id tid,i.id pid,i.order_number ord,c.first_name fn,c.surname sn,c.id_number ident FROM public.manual_risk_intake_candidates c JOIN public.manual_risk_intakes i ON i.id=c.intake_id WHERE i.status='pending' AND i.processed_submission_id IS NULL
 UNION ALL SELECT 'candidate',c.id,s.id,s.order_number,c.first_name,c.surname,c.id_number FROM public.manual_risk_candidates c JOIN public.manual_risk_submissions s ON s.id=c.submission_id WHERE NOT s.is_archive AND c.superseded_by_candidate_id IS NULL
 ) SELECT t.kind,t.tid,t.pid,t.ord,t.fn,t.sn,t.ident,public.consent_match_kind(o.id_number,o.first_name,o.surname,t.ident,t.fn,t.sn)
 FROM targets t CROSS JOIN public.online_candidate_consents o WHERE o.id=_consent_id
 AND public.consent_match_kind(o.id_number,o.first_name,o.surname,t.ident,t.fn,t.sn) IS NOT NULL
 AND NOT EXISTS(SELECT 1 FROM public.online_consent_reviews r WHERE r.consent_id=o.id AND r.target_id=t.tid AND r.action='rejected')
 AND NOT EXISTS(SELECT 1 FROM public.online_candidate_consents used WHERE used.id<>o.id AND (used.linked_candidate_id=t.tid OR used.linked_intake_candidate_id=t.tid)) ORDER BY t.ord,t.tid;
END $$;
-- File metadata stays in the normal indemnity list, so all existing previews/downloads include it.
CREATE OR REPLACE FUNCTION public.attach_online_consent(_consent_id uuid,_kind text,_target uuid,_method text,_reason text DEFAULT '') RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o public.online_candidate_consents; pid uuid; file jsonb;
BEGIN
 IF coalesce(auth.role(),'') <> 'service_role' AND NOT public.is_master_admin(auth.uid()) AND pg_trigger_depth()=0 THEN RAISE EXCEPTION 'Master Admin access required'; END IF;
 SELECT * INTO o FROM public.online_candidate_consents WHERE id=_consent_id FOR UPDATE;
 IF NOT FOUND OR o.status<>'waiting' THEN RAISE EXCEPTION 'Consent is no longer waiting'; END IF;
 IF _kind='candidate' THEN SELECT submission_id INTO pid FROM public.manual_risk_candidates WHERE id=_target;
 ELSIF _kind='intake' THEN SELECT intake_id INTO pid FROM public.manual_risk_intake_candidates WHERE id=_target; ELSE RAISE EXCEPTION 'Invalid target'; END IF;
 IF pid IS NULL THEN RAISE EXCEPTION 'Target no longer exists'; END IF;
 file:=jsonb_build_object('name','Online Consent - '||o.first_name||' '||o.surname||'.pdf','path','online-consents/'||o.id||'/consent.pdf','uploaded_at',o.signed_at,'source','online_consent','online_consent_id',o.id,'content_type','application/pdf','candidate_id',_target);
 IF _kind='candidate' THEN UPDATE public.manual_risk_submissions SET indemnity_files=coalesce(indemnity_files,'[]')||jsonb_build_array(file) WHERE id=pid;
 ELSE UPDATE public.manual_risk_intakes SET indemnity_files=coalesce(indemnity_files,'[]')||jsonb_build_array(file) WHERE id=pid; END IF;
 UPDATE public.online_candidate_consents SET status='linked',linked_candidate_id=CASE WHEN _kind='candidate' THEN _target END,linked_intake_candidate_id=CASE WHEN _kind='intake' THEN _target END,linked_at=now(),linked_by=auth.uid(),link_method=_method WHERE id=o.id;
 INSERT INTO public.online_consent_reviews(consent_id,target_kind,target_id,action,reason,reviewed_by) VALUES(o.id,_kind,_target,_method,_reason,auth.uid());
END $$;
CREATE OR REPLACE FUNCTION public.refresh_online_consent_matches() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o record; t record; matches integer; claimants integer;
BEGIN
 IF coalesce(auth.role(),'') <> 'service_role' AND NOT public.is_master_admin(auth.uid()) AND pg_trigger_depth()=0 THEN RAISE EXCEPTION 'Master Admin access required'; END IF;
 PERFORM pg_advisory_xact_lock(7292026);
 FOR o IN SELECT id,id_number,first_name,surname FROM public.online_candidate_consents WHERE status='waiting' ORDER BY created_at,id LOOP
 SELECT count(*) INTO matches FROM public.online_consent_targets(o.id) WHERE match_kind='exact';
 IF matches=1 THEN
 SELECT * INTO t FROM public.online_consent_targets(o.id) WHERE match_kind='exact';
 SELECT count(*) INTO claimants FROM public.online_candidate_consents c WHERE c.status='waiting' AND public.consent_normalize(c.id_number)=public.consent_normalize(o.id_number) AND public.consent_normalize(c.first_name)=public.consent_normalize(o.first_name) AND public.consent_normalize(c.surname)=public.consent_normalize(o.surname);
 IF claimants=1 THEN PERFORM public.attach_online_consent(o.id,t.target_kind,t.target_id,'automatic','Exact ID, first name and surname'); END IF;
 END IF;
 END LOOP;
END $$;
CREATE OR REPLACE FUNCTION public.online_consent_match_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN PERFORM public.refresh_online_consent_matches(); RETURN NULL; END $$;
CREATE TRIGGER consent_saved_match AFTER INSERT ON public.online_candidate_consents FOR EACH STATEMENT EXECUTE FUNCTION public.online_consent_match_event();
CREATE TRIGGER intake_candidates_match AFTER INSERT ON public.manual_risk_intake_candidates FOR EACH STATEMENT EXECUTE FUNCTION public.online_consent_match_event();
CREATE TRIGGER candidates_match AFTER INSERT ON public.manual_risk_candidates FOR EACH STATEMENT EXECUTE FUNCTION public.online_consent_match_event();
CREATE OR REPLACE FUNCTION public.transfer_online_consent() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 -- A processed intake retains its source candidate until discarded; the signed consent moves to the real check.
 UPDATE public.online_candidate_consents o SET linked_candidate_id=c.id,linked_intake_candidate_id=NULL
 FROM public.manual_risk_intake_candidates ic JOIN public.manual_risk_intakes i ON i.id=ic.intake_id JOIN public.manual_risk_candidates c ON c.submission_id=i.processed_submission_id
 WHERE o.linked_intake_candidate_id=ic.id AND public.consent_match_kind(ic.id_number,ic.first_name,ic.surname,c.id_number,c.first_name,c.surname)='exact';
 RETURN NULL;
END $$;
CREATE TRIGGER candidates_transfer_consent AFTER INSERT ON public.manual_risk_candidates FOR EACH STATEMENT EXECUTE FUNCTION public.transfer_online_consent();
CREATE OR REPLACE FUNCTION public.review_online_consent(_consent_id uuid,_target_kind text,_target_id uuid,_action text,_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.is_master_admin(auth.uid()) THEN RAISE EXCEPTION 'Only Master Admin may review matches'; END IF;
 IF _action NOT IN ('approved','rejected') OR length(btrim(coalesce(_reason,'')))<3 OR length(_reason)>1000 THEN RAISE EXCEPTION 'Provide a review reason'; END IF;
 PERFORM pg_advisory_xact_lock(7292026);
 IF NOT EXISTS(SELECT 1 FROM public.online_candidate_consents WHERE id=_consent_id AND status='waiting') THEN RAISE EXCEPTION 'Consent is no longer waiting'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.online_consent_targets(_consent_id) WHERE target_kind=_target_kind AND target_id=_target_id) THEN RAISE EXCEPTION 'Match is no longer available'; END IF;
 IF _action='approved' THEN PERFORM public.attach_online_consent(_consent_id,_target_kind,_target_id,'manual',_reason);
 ELSE INSERT INTO public.online_consent_reviews(consent_id,target_kind,target_id,action,reason,reviewed_by) VALUES(_consent_id,_target_kind,_target_id,'rejected',_reason,auth.uid()); END IF;
END $$;
-- Prevent bypassing the file/evidence purge by deleting a linked check directly.
CREATE OR REPLACE FUNCTION public.guard_linked_consent_deletion() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.online_candidate_consents WHERE linked_candidate_id=OLD.id OR linked_intake_candidate_id=OLD.id) THEN RAISE EXCEPTION 'Remove the linked online consent and evidence before deleting this candidate'; END IF;
 RETURN OLD;
END $$;
CREATE TRIGGER candidate_consent_purge_guard BEFORE DELETE ON public.manual_risk_candidates FOR EACH ROW EXECUTE FUNCTION public.guard_linked_consent_deletion();
CREATE TRIGGER intake_consent_purge_guard BEFORE DELETE ON public.manual_risk_intake_candidates FOR EACH ROW EXECUTE FUNCTION public.guard_linked_consent_deletion();
-- Only linked signed PDFs are visible to approved client-facing profiles; waiting IDs/selfies stay master-only.
CREATE POLICY "Online consent copies require a linked check" ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated USING (
 bucket_id<>'manual-risk-indemnities' OR name NOT LIKE 'online-consents/%' OR (select public.is_master_admin((select auth.uid()))) OR
 EXISTS(SELECT 1 FROM public.manual_risk_submissions s CROSS JOIN LATERAL jsonb_array_elements(s.indemnity_files) f WHERE f->>'path'=storage.objects.name)
);
CREATE POLICY "Online consent copies are server managed" ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK(bucket_id<>'manual-risk-indemnities' OR name NOT LIKE 'online-consents/%');
CREATE POLICY "Online consent copies cannot be changed" ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated USING(bucket_id<>'manual-risk-indemnities' OR name NOT LIKE 'online-consents/%') WITH CHECK(bucket_id<>'manual-risk-indemnities' OR name NOT LIKE 'online-consents/%');
CREATE POLICY "Online consent copies require evidence purge" ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated USING(bucket_id<>'manual-risk-indemnities' OR name NOT LIKE 'online-consents/%');
REVOKE ALL ON FUNCTION public.online_consent_targets(uuid),public.attach_online_consent(uuid,text,uuid,text,text),public.refresh_online_consent_matches(),public.review_online_consent(uuid,text,uuid,text,text),public.online_consent_match_event(),public.transfer_online_consent(),public.guard_linked_consent_deletion() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.online_consent_targets(uuid),public.refresh_online_consent_matches(),public.review_online_consent(uuid,text,uuid,text,text) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.attach_online_consent(uuid,text,uuid,text,text) TO service_role;
