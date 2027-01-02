export interface OutlookEvent {
  id: string;
  subject: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  isAllDay: boolean;
  isCancelled?: boolean;
  iCalUId?: string;
  categories?: string[];
  location?: { displayName?: string };
  bodyPreview?: string;
  attendees?: { emailAddress: { name?: string; address?: string } }[];
  organizer?: { emailAddress: { name?: string; address?: string } };
}

// The reader requests South Africa Standard Time, independent of the device's timezone.
export function outlookLocal(value: string) {
  if (!value) return '';
  if (!/(Z|[+-]\d\d:\d\d)$/.test(value)) return value.slice(0, 19);
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  return new Date(date.getTime() + 2 * 3600000).toISOString().slice(0, 19);
}

export function outlookOnDay(event: OutlookEvent, day: string) {
  const start = outlookLocal(event.start.dateTime);
  const end = outlookLocal(event.end.dateTime);
  // End is exclusive, including all-day events ending at midnight.
  return start < `${day}T23:59:59` && end > `${day}T00:00:00`;
}

export function isPortalDuplicate(event: OutlookEvent, bookings: { reference: string; date: string; time: string; sent: boolean; outlookEventId?: string | null }[]) {
  const start = outlookLocal(event.start.dateTime);
  return bookings.some(b => b.sent && b.reference && start.slice(0, 10) === b.date && start.slice(11, 16) === b.time &&
    ((b.outlookEventId && event.id === b.outlookEventId) ||
      event.iCalUId?.toLowerCase() === `${b.reference}@tldv.co.za`.toLowerCase() ||
      new RegExp(`(^|[^A-Za-z0-9-])${b.reference.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Za-z0-9-]|$)`, 'i').test(event.subject)));
}
// ---- Outlook colour categories ----
export interface OutlookCategory { name: string; color: string }
export interface EventTag { label: string; hex: string | null }

// Outlook's 25 preset category colours, as Outlook itself shows them.
export const OUTLOOK_PRESETS: Record<string, string> = {
  preset0: '#E74856', preset1: '#FF8C00', preset2: '#FFAB45', preset3: '#FFF100', preset4: '#47D041',
  preset5: '#30C6CC', preset6: '#73AA24', preset7: '#00BCF2', preset8: '#8764B8', preset9: '#F495BF',
  preset10: '#A0AEB2', preset11: '#004B60', preset12: '#B1ADAB', preset13: '#5D5A58', preset14: '#000000',
  preset15: '#750B1C', preset16: '#CA5010', preset17: '#AB620D', preset18: '#C19C00', preset19: '#004B1C',
  preset20: '#004B50', preset21: '#0B6A0B', preset22: '#002050', preset23: '#32145A', preset24: '#5C005C',
};

const words = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
const within = (inner: string[], outer: string[]) => inner.length > 0 && inner.every(w => outer.includes(w));

export function categoryHex(name: string, categories: OutlookCategory[]) {
  const key = words(name).join(' ');
  const match = categories.find(c => words(c.name).join(' ') === key);
  return (match && OUTLOOK_PRESETS[match.color]) || null;
}

// An examiner takes the colour of the Outlook category named after them. A shared category such as
// "Chris & Cathy" covers each person in it; a shared first name alone ("Johan") is never enough.
export function examinerCategory(examiner: string, categories: OutlookCategory[]) {
  const person = words(examiner);
  if (!person.length) return null;
  let best: { category: OutlookCategory; score: number } | null = null;
  for (const category of categories) {
    for (const part of category.name.split(/&|,|\+|\/|\band\b/i)) {
      const named = words(part);
      if (!within(named, person) && !within(person, named)) continue;
      const score = named.join(' ') === person.join(' ') ? 1000 : Math.min(named.length, person.length);
      if (!best || score > best.score) best = { category, score };
    }
  }
  return best?.category ?? null;
}

// The colour labels of one calendar entry: an Outlook event's own categories, or a booking's examiners.
export function eventTags(entry: { outlook?: OutlookEvent; examiners?: string[] }, categories: OutlookCategory[]): EventTag[] {
  if (entry.outlook) return (entry.outlook.categories || []).map(label => ({ label, hex: categoryHex(label, categories) }));
  return (entry.examiners || []).map(label => {
    const category = examinerCategory(label, categories);
    return { label, hex: category ? OUTLOOK_PRESETS[category.color] || null : null };
  });
}

export const primaryHex = (tags: EventTag[]) => tags.find(t => t.hex)?.hex ?? null;

// ---- Month, week and day views ----
export type CalendarView = 'month' | 'week' | 'day';
export const CALENDAR_VIEWS: CalendarView[] = ['month', 'week', 'day'];
const iso = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
const utc = (day: string) => new Date(`${day}T00:00:00Z`);
export const isDay = (value: string | null | undefined): value is string =>
  !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(utc(value).getTime()) && iso(utc(value)) === value;

export function addDays(day: string, amount: number) {
  const d = utc(day);
  d.setUTCDate(d.getUTCDate() + amount);
  return iso(d);
}

// Weeks run Monday to Sunday.
export function weekDays(day: string) {
  const monday = addDays(day, -((utc(day).getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function monthDays(day: string) {
  const first = `${day.slice(0, 8)}01`;
  const d = utc(first);
  const days: string[] = [];
  while (iso(d).slice(0, 7) === first.slice(0, 7)) { days.push(iso(d)); d.setUTCDate(d.getUTCDate() + 1); }
  return days;
}

// Every day drawn in the month grid: whole weeks covering the month.
export function monthGrid(day: string) {
  const days = monthDays(day);
  const start = weekDays(days[0])[0];
  const end = weekDays(days[days.length - 1])[6];
  const grid: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) grid.push(d);
  return grid;
}

// Previous / next: one month, one week or one day, keeping the day of the month where the month has it.
export function shiftDay(view: CalendarView, day: string, direction: 1 | -1) {
  if (view === 'day') return addDays(day, direction);
  if (view === 'week') return addDays(day, 7 * direction);
  const d = utc(`${day.slice(0, 8)}01`);
  d.setUTCMonth(d.getUTCMonth() + direction);
  const days = monthDays(iso(d));
  return days[Math.min(Number(day.slice(8, 10)), days.length) - 1];
}
