import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2.74.0';
import { z } from 'npm:zod@3.25.76';
import { optionalColours } from './optionalColours.ts';

const APPOINTMENTS_PERMISSION = 'portal.polygraph_vetting';
const GATEWAY = 'https://connector-gateway.lovable.dev/microsoft_outlook';
const Input = z.object({ start: z.string().datetime({ offset: true }), end: z.string().datetime({ offset: true }) })
  .refine(({ start, end }) => { const span = Date.parse(end) - Date.parse(start); return span > 0 && span <= 45 * 86400000; });
const reply = (data: unknown) => new Response(JSON.stringify(data), {
  status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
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
    const key = Deno.env.get('MICROSOFT_OUTLOOK_API_KEY');
    const lovableKey = Deno.env.get('LOVABLE_API_KEY');
    if (!key || !lovableKey) return reply({ ok: false, reason: 'not_configured' });
    const headers = { Authorization: `Bearer ${lovableKey}`, 'X-Connection-Api-Key': key,
      Prefer: 'outlook.timezone="South Africa Standard Time"', Accept: 'application/json' };
    // Reads every page of one Outlook list. Never returns a partial list, or forwards credentials to a provider-controlled URL.
    const readAll = async (resource: string, search: string) => {
      const items: unknown[] = [];
      const visited = new Set<string>();
      let path = `${resource}?${search}`;
      while (path) {
        if (visited.has(path) || visited.size >= 100) return { ok: false as const, reason: 'incomplete' };
        visited.add(path);
        const response = await fetch(`${GATEWAY}${path}`, { headers, redirect: 'error', signal: AbortSignal.timeout(15000) });
        if (!response.ok) {
          const details = await response.text();
          console.error(`Outlook ${resource} failed [${response.status}]: ${details}`);
          return { ok: false as const, reason: 'provider', status: response.status, details };
        }
        const page = await response.json();
        if (!Array.isArray(page.value)) return { ok: false as const, reason: 'incomplete' };
        items.push(...page.value);
        path = '';
        if (page['@odata.nextLink']) {
          const next = new URL(page['@odata.nextLink']);
          if (next.origin !== 'https://graph.microsoft.com' || next.pathname !== `/v1.0${resource}`) {
            return { ok: false as const, reason: 'incomplete' };
          }
          path = `${resource}${next.search}`;
        }
      }
      return { ok: true as const, items };
    };

    const query = new URLSearchParams({
      startDateTime: parsed.data.start, endDateTime: parsed.data.end,
      '$top': '250', '$select': 'id,subject,start,end,isAllDay,isCancelled,location,bodyPreview,attendees,organizer,iCalUId,categories',
    });
    const [calendar, colours] = await Promise.all([
      readAll('/me/calendarView', query.toString()),
      optionalColours(() => readAll('/me/outlook/masterCategories', new URLSearchParams({ '$top': '200' }).toString())),
    ]);
    if (!calendar.ok) return reply(calendar);
    const events = calendar.items;
    // Colours are an extra: the events are still shown, uncoloured, when the category list cannot be read.
    const categories = colours.ok
      ? colours.items.flatMap((c) => {
        const item = c as { displayName?: unknown; color?: unknown };
        return typeof item.displayName === 'string' && item.displayName.trim()
          ? [{ name: item.displayName, color: typeof item.color === 'string' ? item.color : 'none' }] : [];
      })
      : null;
    return reply({ ok: true, events, categories, fetchedAt: new Date().toISOString() });
  } catch (error) {
    console.error('Outlook calendar unavailable', (error as Error).name);
    return reply({ ok: false, reason: 'unavailable' });
  }
});
