export const OUTLOOK_GATEWAY = 'https://connector-gateway.lovable.dev/microsoft_outlook';
const TIME_ZONE = 'South Africa Standard Time';

export interface OutlookBooking {
  id: string;
  booking_reference: string;
  attention_name: string;
  company_name: string;
  scheduled_date: string;
  scheduled_time: string;
  examiners: string[];
  service_required: string;
  polygraph_types: string[];
  vetting_types: string[];
  candidate_quantity: number;
  special_notes?: string | null;
  outlook_event_id?: string | null;
}

export class OutlookSyncError extends Error {
  status?: number;
  details?: string;
  constructor(message: string, status?: number, details?: string) {
    super(message);
    this.name = 'OutlookSyncError';
    this.status = status;
    this.details = details;
  }
}

const words = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
const within = (inner: string[], outer: string[]) => inner.length > 0 && inner.every((word) => outer.includes(word));

// The same conservative name matching as the calendar: a shared first name alone is not enough.
export function outlookCategoryForExaminer(examiner: string, categories: { displayName?: unknown }[]) {
  const person = words(examiner);
  if (!person.length) return null;
  let best: { name: string; score: number } | null = null;
  for (const category of categories) {
    if (typeof category.displayName !== 'string') continue;
    for (const part of category.displayName.split(/&|,|\+|\/|\band\b/i)) {
      const named = words(part);
      if (!within(named, person) && !within(person, named)) continue;
      const score = named.join(' ') === person.join(' ') ? 1000 : Math.min(named.length, person.length);
      if (!best || score > best.score) best = { name: category.displayName, score };
    }
  }
  return best?.name ?? null;
}

const list = (values: unknown) => Array.isArray(values) && values.length ? values.join(', ') : 'N/A';

export function buildOutlookEvent(booking: OutlookBooking, locationLabel: string, categories: { displayName?: unknown }[]) {
  const date = String(booking.scheduled_date || '');
  const time = String(booking.scheduled_time || '').slice(0, 5);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    throw new OutlookSyncError('The booking date or time is invalid.');
  }
  const startMs = Date.parse(`${date}T${time}:00+02:00`);
  if (!Number.isFinite(startMs)) throw new OutlookSyncError('The booking date or time is invalid.');
  const hours = Math.max(1, Math.min(8, Number(booking.candidate_quantity) || 1));
  const endLocal = new Date(startMs + hours * 3600000 + 2 * 3600000).toISOString().slice(0, 19);
  const reference = String(booking.booking_reference).trim();
  const categoryNames = Array.from(new Set((booking.examiners || [])
    .map((examiner) => outlookCategoryForExaminer(examiner, categories))
    .filter((name): name is string => !!name)));
  const description = [
    `Booking Reference: ${reference}`,
    `Attention: ${booking.attention_name}`,
    `Company: ${booking.company_name}`,
    `Examiner(s): ${list(booking.examiners)}`,
    `Service Required: ${booking.service_required}`,
    `Polygraph Examination Type: ${list(booking.polygraph_types)}`,
    `Vetting Type: ${list(booking.vetting_types)}`,
    `Candidate Quantity: ${booking.candidate_quantity}`,
    `Location: ${locationLabel || 'To be confirmed'}`,
    booking.special_notes ? `Special Notes: ${booking.special_notes}` : '',
    '',
    'This appointment was added by the TLDV portal when the booking confirmation was sent.',
  ].filter(Boolean).join('\n');

  return {
    // The reference in the subject also lets the portal recognise this event if a retry follows a lost response.
    subject: `${booking.service_required} — ${booking.company_name} — ${reference}`,
    body: { contentType: 'text', content: description },
    start: { dateTime: `${date}T${time}:00`, timeZone: TIME_ZONE },
    end: { dateTime: endLocal, timeZone: TIME_ZONE },
    location: { displayName: locationLabel || 'To be confirmed' },
    categories: categoryNames,
    isAllDay: false,
    showAs: 'busy',
    isReminderOn: true,
    reminderMinutesBeforeStart: 60,
    // No attendees: the confirmation email already carries the invitation, so Outlook must not send another one.
  };
}

type Headers = Record<string, string>;
type Fetcher = typeof fetch;

async function readAll(resource: string, search: string, headers: Headers, fetcher: Fetcher) {
  const items: any[] = [];
  const visited = new Set<string>();
  let path = `${resource}?${search}`;
  while (path) {
    if (visited.has(path) || visited.size >= 100) throw new OutlookSyncError('Outlook returned an incomplete list.');
    visited.add(path);
    const response = await fetcher(`${OUTLOOK_GATEWAY}${path}`, {
      headers, redirect: 'error', signal: AbortSignal.timeout(15000),
    });
    const text = await response.text();
    if (!response.ok) throw new OutlookSyncError(`Outlook request failed (${response.status}).`, response.status, text);
    let page: any;
    try { page = JSON.parse(text); } catch { throw new OutlookSyncError('Outlook returned an unreadable response.'); }
    if (!Array.isArray(page.value)) throw new OutlookSyncError('Outlook returned an incomplete list.');
    items.push(...page.value);
    path = '';
    if (page['@odata.nextLink']) {
      const next = new URL(page['@odata.nextLink']);
      if (next.origin !== 'https://graph.microsoft.com' || next.pathname !== `/v1.0${resource}`) {
        throw new OutlookSyncError('Outlook returned an invalid pagination link.');
      }
      path = `${resource}${next.search}`;
    }
  }
  return items;
}

async function writeEvent(method: 'POST' | 'PATCH', path: string, event: unknown, headers: Headers, fetcher: Fetcher, allowMissing = false) {
  const response = await fetcher(`${OUTLOOK_GATEWAY}${path}`, {
    method,
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(event),
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  const text = await response.text();
  if (allowMissing && response.status === 404) return null;
  if (!response.ok) throw new OutlookSyncError(`Outlook event save failed (${response.status}).`, response.status, text);
  try { return text ? JSON.parse(text) : {}; } catch { throw new OutlookSyncError('Outlook returned an unreadable event response.'); }
}

async function findExistingEventId(booking: OutlookBooking, event: ReturnType<typeof buildOutlookEvent>, headers: Headers, fetcher: Fetcher) {
  const query = new URLSearchParams({
    startDateTime: `${event.start.dateTime}+02:00`,
    endDateTime: `${event.end.dateTime}+02:00`,
    '$top': '100',
    '$select': 'id,subject,iCalUId,bodyPreview,start,end',
  });
  const events = await readAll('/me/calendarView', query.toString(), headers, fetcher);
  const reference = booking.booking_reference.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const referenceInSubject = new RegExp(`(^|[^A-Za-z0-9-])${reference}([^A-Za-z0-9-]|$)`, 'i');
  const found = events.find((item) =>
    item?.iCalUId?.toLowerCase() === `${booking.booking_reference}@tldv.co.za`.toLowerCase() ||
    (typeof item?.subject === 'string' && referenceInSubject.test(item.subject)) ||
    (typeof item?.bodyPreview === 'string' && item.bodyPreview.includes(`Booking Reference: ${booking.booking_reference}`)));
  return typeof found?.id === 'string' && found.id ? found.id : null;
}

export async function syncOutlookBooking({ booking, locationLabel, headers, fetcher = fetch }: {
  booking: OutlookBooking;
  locationLabel: string;
  headers: Headers;
  fetcher?: Fetcher;
}) {
  const categories = await readAll('/me/outlook/masterCategories', new URLSearchParams({ '$top': '200' }).toString(), headers, fetcher);
  const event = buildOutlookEvent(booking, locationLabel, categories);
  let eventId = booking.outlook_event_id || await findExistingEventId(booking, event, headers, fetcher);

  if (eventId) {
    const updated = await writeEvent('PATCH', `/me/events/${encodeURIComponent(eventId)}`, event, headers, fetcher, true);
    if (updated) return { ok: true as const, eventId, categories: event.categories };
    // The saved event may have been removed in Outlook. Look for another copy before creating a new one.
    eventId = await findExistingEventId(booking, event, headers, fetcher);
    if (eventId) {
      await writeEvent('PATCH', `/me/events/${encodeURIComponent(eventId)}`, event, headers, fetcher);
      return { ok: true as const, eventId, categories: event.categories };
    }
  }

  const created = await writeEvent('POST', '/me/events', event, headers, fetcher);
  if (typeof created?.id !== 'string' || !created.id) throw new OutlookSyncError('Outlook did not return the new event ID.');
  return { ok: true as const, eventId: created.id, categories: event.categories };
}
