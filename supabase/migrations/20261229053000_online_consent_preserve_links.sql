-- Preserve immutable online attachments when a stale upload or OneDrive result saves an older list.
CREATE OR REPLACE FUNCTION public.preserve_online_consent_attachments() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE f jsonb;
BEGIN
 FOR f IN SELECT value FROM jsonb_array_elements(coalesce(OLD.indemnity_files,'[]')) LOOP
 IF f->>'source'='online_consent' AND EXISTS(SELECT 1 FROM public.online_candidate_consents o WHERE o.id::text=f->>'online_consent_id' AND o.status='linked')
 AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(NEW.indemnity_files,'[]')) n WHERE n->>'path'=f->>'path') THEN NEW.indemnity_files:=coalesce(NEW.indemnity_files,'[]')||jsonb_build_array(f); END IF;
 END LOOP;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.preserve_online_consent_attachments() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER preserve_submission_online_consent BEFORE UPDATE OF indemnity_files ON public.manual_risk_submissions FOR EACH ROW EXECUTE FUNCTION public.preserve_online_consent_attachments();
CREATE TRIGGER preserve_intake_online_consent BEFORE UPDATE OF indemnity_files ON public.manual_risk_intakes FOR EACH ROW EXECUTE FUNCTION public.preserve_online_consent_attachments();
CREATE TRIGGER intake_identity_consent_match AFTER UPDATE OF id_number,first_name,surname ON public.manual_risk_intake_candidates FOR EACH STATEMENT EXECUTE FUNCTION public.online_consent_match_event();
CREATE TRIGGER candidate_identity_consent_match AFTER UPDATE OF id_number,first_name,surname ON public.manual_risk_candidates FOR EACH STATEMENT EXECUTE FUNCTION public.online_consent_match_event();
