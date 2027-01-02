// Reads the TLDV Website's read-only portal feed for signed-in staff who may open Appointments.
// The shared secret never leaves this function; the browser only receives the website's answer.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2.74.0';
import { z } from 'npm:zod@3.25.76';

const WEBSITE = 'https://www.tldv.co.za';
const APPOINTMENTS_PERMISSION = 'portal.polygraph_vetting';

const Input = z.discriminatedUnion('action', [
  z.object({ action: z.literal('summary') }),
  z.object({ action: z.literal('feed') }),
  z.object({ action: z.literal('booking'), reference: z.string().trim().regex(/^[A-Za-z0-9-]{3,40}$/) }),
]);

const reply = (data: unknown) =>
  new Response(JSON.stringify(data), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return reply({ ok: false, reason: 'invalid' });
  try {
    const authorization = req.headers.get('authorization') || '';
    const caller = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authorization } },
    });
    const { data: auth, error: authError } = await caller.auth.getUser(authorization.replace(/^Bearer\s+/i, ''));
    if (authError || !auth.user) return reply({ ok: false, reason: 'sign_in' });

    // Staff only, and only those allowed to open the Appointments portal.
    const [admin, master, clientFacing, access] = await Promise.all([
      caller.rpc('has_role', { _user_id: auth.user.id, _role: 'admin' }),
      caller.rpc('has_role', { _user_id: auth.user.id, _role: 'master_admin' }),
      caller.rpc('has_role', { _user_id: auth.user.id, _role: 'client_facing' }),
      caller.rpc('check_user_access', { _user_id: auth.user.id, _permission_key: APPOINTMENTS_PERMISSION }),
    ]);
    if (admin.error || master.error || clientFacing.error || access.error) return reply({ ok: false, reason: 'unavailable' });
    // A client-facing profile stays restricted unless it is also a master admin, as everywhere else in the portal.
    if (clientFacing.data !== false && master.data !== true) return reply({ ok: false, reason: 'no_access' });
    if (!(admin.data === true || master.data === true) || access.data !== true) return reply({ ok: false, reason: 'no_access' });

    const text = await req.text();
    if (text.length > 2000) return reply({ ok: false, reason: 'invalid' });
    let body: unknown;
    try { body = JSON.parse(text); } catch { return reply({ ok: false, reason: 'invalid' }); }
    const parsed = Input.safeParse(body);
    if (!parsed.success) return reply({ ok: false, reason: 'invalid' });
    const input = parsed.data;

    const secret = Deno.env.get('Portal_Feed_Secret') || Deno.env.get('PORTAL_FEED_SECRET');
    if (!secret) return reply({ ok: false, reason: 'not_configured' });

    const path =
      input.action === 'summary' ? '/api/public/portal/feed?summary=1'
      : input.action === 'feed' ? '/api/public/portal/feed'
      : `/api/public/portal/booking?reference=${encodeURIComponent(input.reference)}`;

    let response: Response;
    try {
      response = await fetch(`${WEBSITE}${path}`, {
        headers: { Authorization: `Bearer ${secret}`, Accept: 'application/json' },
        // Never follow a redirect: the secret must only ever reach the website itself.
        redirect: 'manual',
        signal: AbortSignal.timeout(12000),
      });
    } catch {
      return reply({ ok: false, reason: 'unavailable' });
    }

    const isJson = (response.headers.get('content-type') || '').includes('application/json');
    if (response.status === 401) { await response.body?.cancel(); return reply({ ok: false, reason: 'rejected' }); }
    if (response.status === 404) {
      // A JSON 404 is the website saying "no such booking"; anything else means it does not offer this yet.
      await response.body?.cancel();
      return reply({ ok: false, reason: input.action === 'booking' && isJson ? 'not_found' : 'not_shared' });
    }
    // Until the website offers single-booking lookups, that address is an ordinary missing page (404, or 406 when asked for JSON).
    if (input.action === 'booking' && (!isJson || response.status >= 400) && response.status < 500) { await response.body?.cancel(); return reply({ ok: false, reason: 'not_shared' }); }
    if (!response.ok || !isJson) {
      console.error('Website feed not read', response.status);
      await response.body?.cancel();
      return reply({ ok: false, reason: 'unavailable' });
    }
    return reply({ ok: true, data: await response.json() });
  } catch (error) {
    console.error('Website feed failed', (error as { code?: string })?.code || 'operation_failed');
    return reply({ ok: false, reason: 'unavailable' });
  }
});
