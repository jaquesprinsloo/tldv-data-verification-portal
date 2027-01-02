// Pure rules for showing the TLDV Website's bookings, enquiries and refunds inside the portal.
// The website stays the source of bookings: the portal reads, counts and links, it never edits.
// Covered by src/lib/websiteFeed.test.mjs.

export const WEBSITE_ORIGIN = "https://www.tldv.co.za";
export const WEBSITE_ADMIN_URL = `${WEBSITE_ORIGIN}/admin/`;

export type FeedReason = { code: string; label: string };

export type FeedEmail = {
  id: string;
  label: string;
  subject: string;
  to: string;
  status: string;
  sentAt: string | null;
  scheduledFor: string | null;
  body: string | null;
};

export type FeedBooking = {
  id: string;
  reference: string;
  status: string;
  reasons: FeedReason[];
  clientType: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  companyName: string | null;
  testType: string;
  numberOfTests: number;
  location: string;
  onsiteAddress: string | null;
  preferredDates: string[];
  alternativeDates: string[];
  appointmentStart: string | null;
  proofOfPayment: string;
  totalCents: number | null;
  submittedAt: string | null;
  adminUrl: string;
  /** null = the website does not share its sent emails yet; [] = it does and none were sent. */
  emails: FeedEmail[] | null;
};

export type FeedEnquiry = {
  id: string;
  kind: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  companyName: string | null;
  receivedAt: string | null;
  adminUrl: string;
};

export type FeedRefund = { id: string; bookingId: string; submittedAt: string | null; adminUrl: string };

export type FeedCounts = {
  bookings: number;
  datesToConfirm: number;
  proofsToCheck: number;
  travelToConfirm: number;
  readyToConfirm: number;
  enquiries: number;
  refunds: number;
};

export type WebsiteFeed = {
  generatedAt: string | null;
  total: number;
  counts: FeedCounts;
  adminUrl: string;
  bookings: FeedBooking[];
  enquiries: FeedEnquiry[];
  refunds: FeedRefund[];
};

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const textOrNull = (value: unknown): string | null => (typeof value === "string" && value ? value : null);
const count = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

/** Only links to the website itself are ever offered; anything else falls back to its admin home. */
export function websiteLink(url: unknown): string {
  try {
    const parsed = new URL(text(url));
    return parsed.origin === WEBSITE_ORIGIN ? parsed.toString() : WEBSITE_ADMIN_URL;
  } catch {
    return WEBSITE_ADMIN_URL;
  }
}

export function normalizeEmails(value: unknown): FeedEmail[] | null {
  if (!Array.isArray(value)) return null;
  return value.map((item, index) => {
    const row = record(item);
    return {
      id: text(row.id) || String(index),
      label: text(row.label) || humanize(text(row.template)) || "Email",
      subject: text(row.subject),
      to: text(row.to),
      status: text(row.status) || "sent",
      sentAt: textOrNull(row.sentAt),
      scheduledFor: textOrNull(row.scheduledFor),
      body: textOrNull(row.body),
    };
  });
}

export function normalizeBooking(value: unknown): FeedBooking {
  const row = record(value);
  return {
    id: text(row.id),
    reference: text(row.reference),
    status: text(row.status),
    reasons: list(row.reasons).map((reason) => ({ code: text(record(reason).code), label: text(record(reason).label) })).filter((reason) => reason.code),
    clientType: text(row.clientType),
    contactName: text(row.contactName),
    contactEmail: text(row.contactEmail),
    contactPhone: text(row.contactPhone),
    companyName: textOrNull(row.companyName),
    testType: text(row.testType),
    numberOfTests: count(row.numberOfTests),
    location: text(row.location),
    onsiteAddress: textOrNull(row.onsiteAddress),
    preferredDates: list(row.preferredDates).map(text).filter(Boolean),
    alternativeDates: list(row.alternativeDates).map(text).filter(Boolean),
    appointmentStart: textOrNull(row.appointmentStart),
    proofOfPayment: text(row.proofOfPayment) || "none",
    totalCents: typeof row.totalCents === "number" && Number.isFinite(row.totalCents) ? row.totalCents : null,
    submittedAt: textOrNull(row.submittedAt),
    adminUrl: websiteLink(row.adminUrl),
    emails: normalizeEmails(row.emails),
  };
}

export function normalizeCounts(value: unknown): FeedCounts {
  const row = record(value);
  return {
    bookings: count(row.bookings),
    datesToConfirm: count(row.datesToConfirm),
    proofsToCheck: count(row.proofsToCheck),
    travelToConfirm: count(row.travelToConfirm),
    readyToConfirm: count(row.readyToConfirm),
    enquiries: count(row.enquiries),
    refunds: count(row.refunds),
  };
}

/**
 * The number on the badge: each waiting booking once (however many reasons it has),
 * plus new enquiries and refund requests.
 */
export const waitingTotal = (counts: FeedCounts): number => counts.bookings + counts.enquiries + counts.refunds;

export function normalizeFeed(value: unknown): WebsiteFeed {
  const row = record(value);
  const counts = normalizeCounts(row.counts);
  return {
    generatedAt: textOrNull(row.generatedAt),
    total: waitingTotal(counts),
    counts,
    adminUrl: websiteLink(row.adminUrl),
    bookings: list(row.bookings).map(normalizeBooking).filter((booking) => booking.id),
    enquiries: list(row.enquiries).map((item) => {
      const enquiry = record(item);
      return {
        id: text(enquiry.id),
        kind: text(enquiry.kind),
        contactName: text(enquiry.contactName),
        contactEmail: text(enquiry.contactEmail),
        contactPhone: textOrNull(enquiry.contactPhone),
        companyName: textOrNull(enquiry.companyName),
        receivedAt: textOrNull(enquiry.receivedAt),
        adminUrl: websiteLink(enquiry.adminUrl),
      };
    }).filter((enquiry) => enquiry.id),
    refunds: list(row.refunds).map((item) => {
      const refund = record(item);
      return { id: text(refund.id), bookingId: text(refund.bookingId), submittedAt: textOrNull(refund.submittedAt), adminUrl: websiteLink(refund.adminUrl) };
    }).filter((refund) => refund.id),
  };
}

/** What the inbox can be narrowed to. */
export const INBOX_VIEWS = [
  { key: "all", label: "Everything" },
  { key: "date_to_confirm", label: "Dates to confirm" },
  { key: "proof_to_check", label: "Proofs to check" },
  { key: "travel_to_confirm", label: "Travel to confirm" },
  { key: "ready_to_confirm", label: "Ready to confirm" },
  { key: "enquiries", label: "Enquiries" },
  { key: "refunds", label: "Refunds" },
] as const;
export type InboxView = (typeof INBOX_VIEWS)[number]["key"];
export const inboxView = (value: string | null): InboxView =>
  INBOX_VIEWS.some((view) => view.key === value) ? (value as InboxView) : "all";

export const viewCount = (counts: FeedCounts, view: InboxView): number =>
  view === "all" ? waitingTotal(counts)
  : view === "date_to_confirm" ? counts.datesToConfirm
  : view === "proof_to_check" ? counts.proofsToCheck
  : view === "travel_to_confirm" ? counts.travelToConfirm
  : view === "ready_to_confirm" ? counts.readyToConfirm
  : view === "enquiries" ? counts.enquiries
  : counts.refunds;

const matches = (search: string, ...fields: (string | null)[]) => {
  const needle = search.trim().toLowerCase();
  return !needle || fields.some((field) => (field ?? "").toLowerCase().includes(needle));
};

export function visibleBookings(feed: WebsiteFeed, view: InboxView, search: string): FeedBooking[] {
  if (view === "enquiries" || view === "refunds") return [];
  return feed.bookings.filter(
    (booking) =>
      (view === "all" || booking.reasons.some((reason) => reason.code === view)) &&
      matches(search, booking.reference, booking.contactName, booking.companyName, booking.contactEmail, booking.contactPhone),
  );
}
export function visibleEnquiries(feed: WebsiteFeed, view: InboxView, search: string): FeedEnquiry[] {
  if (view !== "all" && view !== "enquiries") return [];
  return feed.enquiries.filter((enquiry) => matches(search, enquiry.contactName, enquiry.companyName, enquiry.contactEmail, enquiry.contactPhone));
}
export function visibleRefunds(feed: WebsiteFeed, view: InboxView, search: string): FeedRefund[] {
  if (view !== "all" && view !== "refunds") return [];
  const references = new Map(feed.bookings.map((booking) => [booking.id, booking.reference]));
  return feed.refunds.filter((refund) => matches(search, references.get(refund.bookingId) ?? "", refund.bookingId));
}

export function humanize(value: string): string {
  const words = value.replace(/[_-]+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "";
}

const STATUS_LABELS: Record<string, string> = {
  awaiting_payment: "Awaiting payment",
  date_requested: "Date requested",
  alternative_offered: "Alternative date offered",
  date_confirmed: "Date confirmed",
  paid: "Paid",
  reinstated: "Reinstated",
  confirmed: "Confirmed",
};
export const bookingStatusLabel = (status: string) => STATUS_LABELS[status] ?? (humanize(status) || "Unknown");

const ENQUIRY_LABELS: Record<string, string> = {
  six_plus_tests: "More than 5 tests",
  five_plus_sensitive_tests: "More than 4 sensitive tests",
  weekend_public_holiday: "Weekend or public holiday request",
  contact_message: "Contact form message",
};
export const enquiryLabel = (kind: string) => ENQUIRY_LABELS[kind] ?? (humanize(kind) || "Enquiry");

const CLIENT_LABELS: Record<string, string> = { private: "Private individual", small_company: "Small company", corporate: "Corporate" };
export const clientTypeLabel = (type: string) => CLIENT_LABELS[type] ?? humanize(type);

const PROOF_LABELS: Record<string, string> = { none: "Not uploaded", uploaded: "Uploaded, to be checked", checked: "Checked" };
export const proofLabel = (status: string) => PROOF_LABELS[status] ?? humanize(status);

const EMAIL_STATUS_LABELS: Record<string, string> = {
  sent: "Sent",
  scheduled: "Scheduled",
  failed: "Not delivered",
  suppressed: "Not sent (address blocked)",
  cancelled: "Cancelled before sending",
};
export const emailStatusLabel = (status: string) => EMAIL_STATUS_LABELS[status] ?? (humanize(status) || "Sent");

export const testsLabel = (booking: Pick<FeedBooking, "testType" | "numberOfTests">) =>
  `${booking.numberOfTests || 1} ${booking.testType === "sensitive" ? "sensitive" : "standard"} test${(booking.numberOfTests || 1) === 1 ? "" : "s"}`;

export const whereLabel = (booking: Pick<FeedBooking, "location" | "onsiteAddress">) =>
  booking.location === "office" ? "Hillcrest office" : `On site${booking.onsiteAddress ? `: ${booking.onsiteAddress}` : ""}`;

/** "R 1 995.00": rand with cents, spaces between thousands. Null while travel is still to be confirmed. */
export function randLabel(cents: number | null): string {
  if (cents === null) return "To be confirmed";
  const [whole, fraction] = (Math.round(cents) / 100).toFixed(2).split(".");
  return `R ${whole.replace(/\B(?=(\d{3})+(?!\d))/g, " ")}.${fraction}`;
}

const SAST = "Africa/Johannesburg";
/** A calendar day ("2027-01-06") as "Wed, 6 Jan 2027", never shifted by the reader's time zone. */
export function dayLabel(day: string): string {
  const date = new Date(`${day.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return day;
  return new Intl.DateTimeFormat("en-ZA", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(date);
}
/** A moment in South African time: "Wed, 6 Jan 2027, 09:00". */
export function momentLabel(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-ZA", { timeZone: SAST, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
}

export type FeedProblem = "sign_in" | "no_access" | "not_configured" | "rejected" | "unavailable" | "not_shared" | "not_found" | "invalid";
export const FEED_PROBLEMS: Record<FeedProblem, string> = {
  sign_in: "Sign in again to see the website's bookings.",
  no_access: "Your profile does not have access to the website's bookings.",
  not_configured: "The website connection is not set up yet.",
  rejected: "The website did not accept the portal's secret. The same value must be saved in both projects.",
  unavailable: "The website could not be reached just now. Try again in a moment.",
  not_shared: "The website does not share this yet.",
  not_found: "No booking with that reference was found on the website.",
  invalid: "That request could not be read.",
};
