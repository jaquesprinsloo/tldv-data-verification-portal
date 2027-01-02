ALTER TABLE public.booking_confirmations
  ADD COLUMN IF NOT EXISTS outlook_event_id text,
  ADD COLUMN IF NOT EXISTS outlook_synced_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS booking_confirmations_outlook_event_id_unique
  ON public.booking_confirmations (outlook_event_id)
  WHERE outlook_event_id IS NOT NULL;