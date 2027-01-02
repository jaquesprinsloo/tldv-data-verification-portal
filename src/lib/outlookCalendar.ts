export interface OutlookEvent {
  id: string;
  subject: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  isAllDay: boolean;
  isCancelled?: boolean;
  iCalUId?: string;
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

export function isPortalDuplicate(event: OutlookEvent, bookings: { reference: string; date: string; time: string; sent: boolean }[]) {
  const start = outlookLocal(event.start.dateTime);
  return bookings.some(b => b.sent && b.reference && start.slice(0, 10) === b.date && start.slice(11, 16) === b.time &&
    (event.iCalUId?.toLowerCase() === `${b.reference}@tldv.co.za`.toLowerCase() ||
      new RegExp(`(^|[^A-Za-z0-9-])${b.reference.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Za-z0-9-]|$)`, 'i').test(event.subject)));
}