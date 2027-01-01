ALTER TABLE public.manual_risk_intakes ADD COLUMN IF NOT EXISTS consent_method text NOT NULL DEFAULT 'uploaded';
ALTER TABLE public.manual_risk_submissions ADD COLUMN IF NOT EXISTS consent_method text NOT NULL DEFAULT 'uploaded';
ALTER TABLE public.manual_risk_intakes ADD CONSTRAINT manual_risk_intakes_consent_method_check CHECK (consent_method IN ('uploaded','digital'));
ALTER TABLE public.manual_risk_submissions ADD CONSTRAINT manual_risk_submissions_consent_method_check CHECK (consent_method IN ('uploaded','digital'));