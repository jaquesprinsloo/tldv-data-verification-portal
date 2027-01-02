import { test, expect } from 'bun:test';
import { buildOutlookEvent, outlookCategoryForExaminer, syncOutlookBooking } from '../../supabase/functions/send-booking-confirmation/outlookBooking.ts';

const booking = (overrides = {}) => ({
  id: 'booking-1', booking_reference: 'BC-20270105-TEST', attention_name: 'A Client',
  company_name: 'Example Store', scheduled_date: '2027-01-05', scheduled_time: '09:00:00',
  examiners: ['Ruan van Deventer'], service_required: 'Polygraph Examinations',
  polygraph_types: ['Screening'], vetting_types: [], candidate_quantity: 2,
  special_notes: 'Report to reception', ...overrides,
});
const categories = [{ displayName: 'Ruan', color: 'preset0' }, { displayName: 'Chris & Cathy', color: 'preset4' }, { displayName: 'Johan Vermaak', color: 'preset22' }];
const response = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

test('Outlook events use examiner categories, SAST times and no duplicate attendees', () => {
  const event = buildOutlookEvent(booking({ examiners: ['Ruan van Deventer', 'Chris Sonnekus', 'Johan De Lange'] }), 'Test venue', categories);
  expect(event.categories).toEqual(['Ruan', 'Chris & Cathy']);
  expect(event.start).toEqual({ dateTime: '2027-01-05T09:00:00', timeZone: 'South Africa Standard Time' });
  expect(event.end.dateTime).toBe('2027-01-05T11:00:00');
  expect(event.subject).toContain('BC-20270105-TEST');
  expect(event.body.content).toContain('Booking Reference: BC-20270105-TEST');
  expect(event.attendees).toBeUndefined();
  expect(outlookCategoryForExaminer('Johan De Lange', categories)).toBe(null);
});

test('a new booking finds no existing event and creates one', async () => {
  const calls = [];
  const fetcher = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET', body: init.body });
    if (url.includes('/masterCategories')) return response({ value: categories });
    if (url.includes('/calendarView')) return response({ value: [] });
    if (url.endsWith('/me/events')) return response({ id: 'outlook-event-1' });
    throw new Error(`Unexpected request: ${url}`);
  };
  const result = await syncOutlookBooking({ booking: booking(), locationLabel: 'Test venue', headers: {}, fetcher });
  expect(result).toEqual({ ok: true, eventId: 'outlook-event-1', categories: ['Ruan'] });
  expect(calls.map((c) => c.method)).toEqual(['GET', 'GET', 'POST']);
  expect(JSON.parse(calls[2].body).categories).toEqual(['Ruan']);
});

test('a retry updates the saved Outlook event instead of creating another', async () => {
  const calls = [];
  const fetcher = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET' });
    if (url.includes('/masterCategories')) return response({ value: categories });
    if (url.includes('/me/events/outlook-event-1')) return response({ id: 'outlook-event-1' });
    throw new Error(`Unexpected request: ${url}`);
  };
  const result = await syncOutlookBooking({ booking: booking({ outlook_event_id: 'outlook-event-1' }), locationLabel: 'Test venue', headers: {}, fetcher });
  expect(result.eventId).toBe('outlook-event-1');
  expect(calls.map((c) => c.method)).toEqual(['GET', 'PATCH']);
});

test('a lost event link adopts a matching Outlook event rather than duplicating it', async () => {
  const calls = [];
  const fetcher = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET' });
    if (url.includes('/masterCategories')) return response({ value: categories });
    if (url.includes('/calendarView')) return response({ value: [{ id: 'found-event', subject: 'Polygraph Examinations — Example Store — BC-20270105-TEST' }] });
    if (url.includes('/me/events/found-event')) return response({ id: 'found-event' });
    throw new Error(`Unexpected request: ${url}`);
  };
  const result = await syncOutlookBooking({ booking: booking(), locationLabel: 'Test venue', headers: {}, fetcher });
  expect(result.eventId).toBe('found-event');
  expect(calls.map((c) => c.method)).toEqual(['GET', 'GET', 'PATCH']);
});

test('a deleted Outlook event is recreated only after no matching event remains', async () => {
  const calls = [];
  const fetcher = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET' });
    if (url.includes('/masterCategories')) return response({ value: categories });
    if (url.includes('/me/events/deleted-event')) return response({ error: 'not found' }, 404);
    if (url.includes('/calendarView')) return response({ value: [] });
    if (url.endsWith('/me/events')) return response({ id: 'replacement-event' });
    throw new Error(`Unexpected request: ${url}`);
  };
  const result = await syncOutlookBooking({ booking: booking({ outlook_event_id: 'deleted-event' }), locationLabel: 'Test venue', headers: {}, fetcher });
  expect(result.eventId).toBe('replacement-event');
  expect(calls.map((c) => c.method)).toEqual(['GET', 'PATCH', 'GET', 'POST']);
});
