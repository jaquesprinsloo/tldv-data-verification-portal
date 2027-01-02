import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.25.76';
import { OutlookSyncError, syncOutlookBooking } from './outlookBooking.ts';

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
const Input = z.object({
  to: z.array(z.string().max(254)).max(10).optional(),
  cc: z.array(z.string().max(254)).max(10).optional(),
  subject: z.string().max(300).optional(),
  html: z.string().max(200_000).optional(),
  ics: z.string().max(20_000).optional(),
  pdfBase64: z.string().max(14_000_000).optional(),
  filename: z.string().max(200).optional(),
  bookingReference: z.string().trim().min(1).max(100),
  outlookOnly: z.boolean().optional().default(false),
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const b64 = (text: string) => {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary);
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const authHeader = req.headers.get('Authorization') || '';
    const jwt = authHeader.replace('Bearer ', '');
    if (!jwt) return json({ error: 'Unauthorized' }, 401);

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );
    const { data: userData, error: userErr } = await admin.auth.getUser(jwt);
    if (userErr || !userData?.user) return json({ error: 'Unauthorized' }, 401);

    const { data: roleRows } = await admin
      .from('user_roles')
      .select('role')
      .eq('user_id', userData.user.id);
    const roles = (roleRows || []).map((r: any) => r.role);
    if (!roles.includes('admin') && !roles.includes('master_admin')) {
      return json({ error: 'Forbidden' }, 403);
    }

    const parsed = Input.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Invalid request', fields: parsed.error.flatten().fieldErrors }, 400);
    const body = parsed.data;

    // Emails and Outlook events may only be created for a booking that exists in the system.
    const ref = body.bookingReference;
    const { data: booking, error: bookingError } = await admin
      .from('booking_confirmations').select('*').eq('booking_reference', ref).maybeSingle();
    if (bookingError || !booking) return json({ error: 'Booking not found' }, 400);

    const syncOutlook = async () => {
      const key = Deno.env.get('MICROSOFT_OUTLOOK_API_KEY');
      const lovableKey = Deno.env.get('LOVABLE_API_KEY');
      if (!key || !lovableKey) return { ok: false as const, error: 'Outlook is not connected. Use Sync Outlook after reconnecting it.' };
      let locationLabel = booking.location_label || 'To be confirmed';
      if (booking.venue_id) {
        const { data: venue, error: venueError } = await admin
          .from('polygraph_venues').select('venue_name,address,city').eq('id', booking.venue_id).maybeSingle();
        if (venueError) console.error('Booking venue lookup failed:', venueError.message);
        if (venue) locationLabel = `${venue.venue_name}${venue.address ? ` — ${venue.address}` : venue.city ? ` — ${venue.city}` : ''}`;
      }
      try {
        const result = await syncOutlookBooking({
          booking,
          locationLabel,
          headers: {
            Authorization: `Bearer ${lovableKey}`,
            'X-Connection-Api-Key': key,
            Prefer: 'outlook.timezone="South Africa Standard Time"',
            Accept: 'application/json',
          },
        });
        const { error: saveError } = await admin.from('booking_confirmations').update({
          outlook_event_id: result.eventId,
          outlook_synced_at: new Date().toISOString(),
        }).eq('id', booking.id);
        if (saveError) throw new OutlookSyncError('The Outlook event was saved but its link could not be stored.', undefined, saveError.message);
        return { ok: true as const, eventId: result.eventId, categories: result.categories };
      } catch (error) {
        const syncError = error as OutlookSyncError;
        console.error(`Outlook booking sync failed for ${ref} [${syncError.status || 'error'}]: ${syncError.details || syncError.message}`);
        return { ok: false as const, error: 'The confirmation was not added to Outlook. Use Sync Outlook to retry.' };
      }
    };

    // A retry can update Outlook without sending the client another email.
    if (body.outlookOnly) {
      const outlook = await syncOutlook();
      return json({ success: outlook.ok, outlook });
    }

    if (!RESEND_API_KEY) return json({ error: 'RESEND_API_KEY is not configured' }, 500);

    const EMAIL_RE = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;
    const toClean = (body.to || []).map((e) => e.trim()).filter((e) => EMAIL_RE.test(e));
    if (!toClean.length) return json({ error: 'No valid recipient email addresses' }, 400);
    const ccClean = (body.cc || []).map((e) => e.trim()).filter((e) => EMAIL_RE.test(e));
    if (toClean.length + ccClean.length > 10) return json({ error: 'Too many recipients' }, 400);
    if (body.pdfBase64 && !body.pdfBase64.startsWith('JVBER')) return json({ error: 'Attachment must be a PDF under 10 MB' }, 400);
    if (body.ics && !body.ics.startsWith('BEGIN:VCALENDAR')) return json({ error: 'Invalid calendar invite' }, 400);
    console.log(`Booking confirmation send by ${userData.user.id} for booking ${booking.id} to ${toClean.length} recipient(s)`);

    const attachments: any[] = [];
    if (body.pdfBase64) {
      attachments.push({
        filename: (String(body.filename || `Booking Confirmation ${ref}`).replace(/[^\w .\-()]/g, '').slice(0, 120).replace(/\.pdf$/i, '') + '.pdf'),
        content: body.pdfBase64,
      });
    }
    if (body.ics) {
      attachments.push({
        filename: 'appointment.ics',
        content: b64(body.ics),
        content_type: 'text/calendar; method=REQUEST; charset=UTF-8',
      });
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${RESEND_API_KEY}` },
      body: JSON.stringify({
        from: 'True Lie Detectors & Vetting <no-reply@tldv.co.za>',
        to: toClean,
        cc: ccClean.length ? ccClean : undefined,
        reply_to: 'admin@tldv.co.za',
        subject: body.subject || 'Booking Confirmation',
        html: body.html || '<p>Booking Confirmation</p>',
        attachments: attachments.length ? attachments : undefined,
      }),
    });

    const text = await res.text();
    if (!res.ok) {
      console.error(`Resend failed [${res.status}]: ${text}`);
      return json({ error: 'Email provider request failed', status: res.status, details: text }, 200);
    }

    const outlook = await syncOutlook();
    return json({ success: true, provider: text, sent_to: toClean, cc: ccClean, outlook });
  } catch (e) {
    console.error('send-booking-confirmation error:', e);
    return json({ error: (e as Error).message || 'Unexpected error' }, 200);
  }
});
