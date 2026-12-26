CREATE TABLE public.online_consent_sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), token_hash text NOT NULL UNIQUE, ip_hash text NOT NULL,
 terms jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL DEFAULT (now() + interval '2 hours'),
 state text NOT NULL DEFAULT 'ready', upload_paths jsonb NOT NULL DEFAULT '{}'::jsonb
);
GRANT ALL ON public.online_consent_sessions TO service_role;
ALTER TABLE public.online_consent_sessions ENABLE ROW LEVEL SECURITY;
CREATE INDEX online_consent_sessions_ip_created ON public.online_consent_sessions(ip_hash, created_at DESC);
CREATE INDEX online_consent_sessions_expiry ON public.online_consent_sessions(expires_at);
CREATE TABLE public.online_candidate_consents (
 id uuid PRIMARY KEY, session_id uuid NOT NULL UNIQUE, requester_type text NOT NULL, requester_name text NOT NULL, requesting_person text,
 first_name text NOT NULL, surname text NOT NULL, id_number text NOT NULL, gender text NOT NULL, cellphone text NOT NULL, physical_address text NOT NULL,
 previously_convicted boolean NOT NULL, conviction_details text, status text NOT NULL DEFAULT 'waiting',
 terms_snapshot jsonb NOT NULL, terms_hash text NOT NULL, identity_path text NOT NULL, selfie_path text NOT NULL, signature_path text NOT NULL, consent_pdf_path text NOT NULL,
 evidence jsonb NOT NULL, signed_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.online_candidate_consents TO authenticated;
GRANT ALL ON public.online_candidate_consents TO service_role;
ALTER TABLE public.online_candidate_consents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Master reads online consents" ON public.online_candidate_consents FOR SELECT TO authenticated USING ((select public.is_master_admin((select auth.uid()))));
CREATE INDEX online_candidate_consents_identity ON public.online_candidate_consents(id_number, first_name, surname);
CREATE INDEX online_candidate_consents_waiting ON public.online_candidate_consents(status, created_at DESC, id);
CREATE OR REPLACE FUNCTION public.start_online_consent_session(_token_hash text, _ip_hash text, _terms jsonb) RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(_ip_hash, 0));
 IF (SELECT count(*) FROM public.online_consent_sessions WHERE ip_hash = _ip_hash AND created_at > now() - interval '1 hour') >= 10 THEN RAISE EXCEPTION 'Too many consent starts. Please try again later.'; END IF;
 INSERT INTO public.online_consent_sessions(token_hash,ip_hash,terms) VALUES (_token_hash,_ip_hash,_terms) RETURNING id INTO v_id;
 RETURN v_id;
END; $$;
REVOKE ALL ON FUNCTION public.start_online_consent_session(text,text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_online_consent_session(text,text,jsonb) TO service_role;
CREATE POLICY "Master reads online consent evidence" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'online-candidate-consents' AND (select public.is_master_admin((select auth.uid()))));