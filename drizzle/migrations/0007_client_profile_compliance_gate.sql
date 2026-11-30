CREATE TABLE public.client_profile_compliance (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 first_name text NOT NULL, surname text NOT NULL, identity_number text NOT NULL, company text NOT NULL, position text NOT NULL, phone text NOT NULL, email text NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 document_version text NOT NULL, document_text text NOT NULL, document_hash text NOT NULL,
 id_path text NOT NULL, id_hash text NOT NULL, signature_path text NOT NULL, signature_hash text NOT NULL, pdf_path text NOT NULL,
 signed_at timestamptz NOT NULL DEFAULT now(), evidence jsonb NOT NULL DEFAULT '{}',
 reviewed_at timestamptz, reviewed_by uuid, review_note text,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.client_profile_compliance TO authenticated;
GRANT ALL ON public.client_profile_compliance TO service_role;
ALTER TABLE public.client_profile_compliance ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or master compliance read" ON public.client_profile_compliance FOR SELECT TO authenticated USING(user_id=auth.uid() OR public.is_master_admin(auth.uid()));
CREATE UNIQUE INDEX client_compliance_one_active ON public.client_profile_compliance(user_id) WHERE status IN ('pending','approved');
CREATE TABLE public.client_compliance_access_log (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), registration_id uuid NOT NULL REFERENCES public.client_profile_compliance(id) ON DELETE CASCADE,
 actor_id uuid NOT NULL, action text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.client_compliance_access_log TO authenticated;
GRANT ALL ON public.client_compliance_access_log TO service_role;
ALTER TABLE public.client_compliance_access_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Master compliance log read" ON public.client_compliance_access_log FOR SELECT TO authenticated USING(public.is_master_admin(auth.uid()));
CREATE OR REPLACE FUNCTION public.client_compliance_access_allowed(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public._can_inspect_user(_user_id) AND (
 NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role='client_facing')
 OR EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role='master_admin')
 OR EXISTS(SELECT 1 FROM public.client_profile_compliance WHERE user_id=_user_id AND status='approved'))
$$;
GRANT EXECUTE ON FUNCTION public.client_compliance_access_allowed(uuid) TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid,_role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public._can_inspect_user(_user_id) AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role)
 AND (_role <> 'client_facing' OR public.client_compliance_access_allowed(_user_id))
$$;
DO $$ DECLARE t record; BEGIN
 FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename NOT IN ('profiles','user_roles','client_profile_compliance','client_compliance_access_log') LOOP
 EXECUTE format('CREATE POLICY "Client compliance required" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (public.client_compliance_access_allowed(auth.uid())) WITH CHECK (public.client_compliance_access_allowed(auth.uid()))',t.tablename);
 END LOOP;
END $$;
CREATE POLICY "Client compliance storage gate" ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated USING(bucket_id='client-profile-compliance' OR public.client_compliance_access_allowed(auth.uid())) WITH CHECK(bucket_id='client-profile-compliance' OR public.client_compliance_access_allowed(auth.uid()));
CREATE POLICY "Client compliance identity upload" ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='client-profile-compliance' AND (storage.foldername(name))[1]=auth.uid()::text AND (storage.foldername(name))[2]='identity' AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role='client_facing') AND NOT EXISTS(SELECT 1 FROM public.client_profile_compliance WHERE user_id=auth.uid() AND status IN ('pending','approved')));
COMMENT ON TABLE public.client_profile_compliance IS 'Immutable signed registration evidence, service-only writes; identity verification requires master approval.';