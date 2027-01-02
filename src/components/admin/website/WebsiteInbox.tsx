import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  Banknote, Building2, CalendarCheck, CalendarClock, Car, CheckCircle2, ChevronDown, ExternalLink, Inbox,
  Mail, MapPin, MessageSquare, Phone, RefreshCw, Search, Undo2, User,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { useWebsiteBooking, useWebsiteFeed, WebsiteFeedError } from "@/hooks/useWebsiteFeed";
import {
  INBOX_VIEWS, WEBSITE_ADMIN_URL, bookingStatusLabel, clientTypeLabel, dayLabel, emailStatusLabel, enquiryLabel, inboxView,
  momentLabel, proofLabel, randLabel, testsLabel, viewCount, visibleBookings, visibleEnquiries, visibleRefunds, whereLabel,
  type FeedBooking, type FeedCounts, type FeedEmail, type InboxView,
} from "@/lib/websiteFeed";

const TILES: { view: InboxView; label: string; hint: string; icon: typeof Inbox }[] = [
  { view: "date_to_confirm", label: "Dates to confirm", hint: "New requests waiting for a date and time", icon: CalendarClock },
  { view: "proof_to_check", label: "Proofs to check", hint: "Proof of payment uploaded by the client", icon: Banknote },
  { view: "travel_to_confirm", label: "Travel to confirm", hint: "Travel amount still to be sent", icon: Car },
  { view: "ready_to_confirm", label: "Ready to confirm", hint: "Paid and checked: final confirmation", icon: CalendarCheck },
  { view: "enquiries", label: "Enquiries", hint: "New messages and large or weekend requests", icon: MessageSquare },
  { view: "refunds", label: "Refunds", hint: "Refund details submitted by a client", icon: Undo2 },
];

/** The at-a-glance strip above the Appointments tabs. Each tile opens the inbox narrowed to it. */
export function WebsiteOverview({ counts, loading, problem, onOpen }: {
  counts: FeedCounts | undefined; loading: boolean; problem: string | null; onOpen: (view: InboxView) => void;
}) {
  return (
    <section aria-label="Waiting on the website" className="mb-6">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Waiting on the website</h2>
        {problem && <p className="text-xs text-destructive">{problem}</p>}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {TILES.map(({ view, label, hint, icon: Icon }) => {
          const value = counts ? viewCount(counts, view) : 0;
          const active = value > 0;
          return (
            <button
              key={view}
              type="button"
              data-testid={`website-tile-${view}`}
              title={hint}
              onClick={() => onOpen(view)}
              className={cn(
                "flex min-h-[76px] items-center gap-3 rounded-xl border bg-card p-3 text-left transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active ? "border-primary/60 shadow-sm" : "border-border",
              )}
            >
              <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg", active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                {loading && !counts ? <Skeleton className="mb-1 h-6 w-8" /> : (
                  <span className={cn("block text-2xl font-bold leading-none", active ? "text-foreground" : "text-muted-foreground")}>{counts ? value : "–"}</span>
                )}
                <span className="mt-1 block text-xs leading-tight text-muted-foreground">{label}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

const Detail = ({ icon: Icon, label, children }: { icon: typeof Inbox; label: string; children: React.ReactNode }) => (
  <div className="flex min-w-0 items-start gap-2 text-sm">
    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="break-words font-medium">{children}</div>
    </div>
  </div>
);

const OpenOnWebsite = ({ href, label = "Open on website" }: { href: string; label?: string }) => (
  <Button asChild size="sm" className="min-h-[44px] sm:min-h-0">
    <a href={href} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-2 h-4 w-4" />{label}</a>
  </Button>
);

function EmailTrail({ emails }: { emails: FeedEmail[] | null }) {
  if (emails === null) {
    return <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">The website does not share its sent emails yet. Once it does, every email sent for this booking will be listed here.</p>;
  }
  if (emails.length === 0) return <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">No emails have been sent for this booking yet.</p>;
  return (
    <ol className="space-y-2">
      {emails.map((email) => (
        <li key={email.id} className="rounded-lg border bg-muted/30 p-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">{email.label}</p>
            <Badge variant="outline">{emailStatusLabel(email.status)}</Badge>
          </div>
          {email.subject && <p className="mt-1 break-words">{email.subject}</p>}
          <p className="mt-1 text-xs text-muted-foreground">
            {[email.to && `To ${email.to}`, email.sentAt ? momentLabel(email.sentAt) : email.scheduledFor ? `Scheduled for ${momentLabel(email.scheduledFor)}` : ""].filter(Boolean).join(" · ")}
          </p>
          {email.body && (
            <Collapsible>
              <CollapsibleTrigger className="mt-2 flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                <ChevronDown className="h-3 w-3" />Read the email
              </CollapsibleTrigger>
              <CollapsibleContent>
                <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-md bg-background p-3 font-sans text-xs">{email.body}</pre>
              </CollapsibleContent>
            </Collapsible>
          )}
        </li>
      ))}
    </ol>
  );
}

function BookingCard({ booking }: { booking: FeedBooking }) {
  const [open, setOpen] = useState(false);
  return (
    <Card data-testid="website-booking">
      <CardContent className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-sm font-semibold">{booking.reference || "No reference"}</p>
            <p className="break-words text-lg font-bold leading-tight">{booking.companyName || booking.contactName}</p>
            {booking.companyName && <p className="text-sm text-muted-foreground">{booking.contactName}</p>}
          </div>
          <Badge variant="secondary">{bookingStatusLabel(booking.status)}</Badge>
        </div>
        {booking.reasons.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {booking.reasons.map((reason) => (
              <Badge key={reason.code} className="bg-primary text-primary-foreground">{reason.label}</Badge>
            ))}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Detail icon={User} label="Client">{clientTypeLabel(booking.clientType) || "Not stated"}</Detail>
          <Detail icon={Phone} label="Phone">
            {booking.contactPhone ? <a className="text-primary hover:underline" href={`tel:${booking.contactPhone.replace(/[^\d+]/g, "")}`}>{booking.contactPhone}</a> : "Not given"}
          </Detail>
          <Detail icon={Mail} label="Email">
            {booking.contactEmail ? <a className="text-primary hover:underline" href={`mailto:${booking.contactEmail}`}>{booking.contactEmail}</a> : "Not given"}
          </Detail>
          <Detail icon={CheckCircle2} label="Tests">{testsLabel(booking)}</Detail>
          <Detail icon={MapPin} label="Where">{whereLabel(booking)}</Detail>
          <Detail icon={Banknote} label="Total (incl VAT)">{randLabel(booking.totalCents)}<span className="block text-xs font-normal text-muted-foreground">Proof of payment: {proofLabel(booking.proofOfPayment)}</span></Detail>
          <Detail icon={CalendarClock} label={booking.appointmentStart ? "Appointment" : "Dates asked for"}>
            {booking.appointmentStart ? momentLabel(booking.appointmentStart) : booking.preferredDates.length ? booking.preferredDates.map(dayLabel).join("; ") : "None given"}
          </Detail>
          {booking.alternativeDates.length > 0 && <Detail icon={CalendarCheck} label="Alternative dates offered">{booking.alternativeDates.map(dayLabel).join("; ")}</Detail>}
          {booking.submittedAt && <Detail icon={Inbox} label="Received">{momentLabel(booking.submittedAt)}</Detail>}
        </div>
        <Collapsible open={open} onOpenChange={setOpen}>
          <div className="flex flex-wrap items-center gap-2 border-t pt-4">
            <OpenOnWebsite href={booking.adminUrl} label="Open booking on website" />
            <CollapsibleTrigger asChild>
              <Button variant="outline" size="sm" className="min-h-[44px] sm:min-h-0">
                <Mail className="mr-2 h-4 w-4" />Emails sent{booking.emails ? ` (${booking.emails.length})` : ""}
                <ChevronDown className={cn("ml-2 h-4 w-4 transition-transform", open && "rotate-180")} />
              </Button>
            </CollapsibleTrigger>
          </div>
          <CollapsibleContent className="pt-3"><EmailTrail emails={booking.emails} /></CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  );
}

/** Any booking by its reference, waiting or not: the paper trail for a finished booking lives here. */
function FindBooking() {
  const [typed, setTyped] = useState("");
  const [reference, setReference] = useState("");
  const lookup = useWebsiteBooking(reference);
  const valid = /^[A-Za-z0-9-]{3,40}$/.test(typed.trim());
  return (
    <Card>
      <CardContent className="space-y-3 p-4 sm:p-5">
        <div>
          <h3 className="font-semibold">Find any booking</h3>
          <p className="text-sm text-muted-foreground">Enter a booking reference to see its details and the emails sent, even when nothing is waiting on it.</p>
        </div>
        <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(event) => { event.preventDefault(); if (valid) setReference(typed.trim().toUpperCase()); }}>
          <Input aria-label="Booking reference" placeholder="TLDV-Q-000123" value={typed} onChange={(event) => setTyped(event.target.value)} className="sm:max-w-xs" />
          <Button type="submit" variant="outline" disabled={!valid || lookup.isFetching}><Search className="mr-2 h-4 w-4" />{lookup.isFetching ? "Looking…" : "Find booking"}</Button>
        </form>
        {reference && lookup.isError && <p role="alert" className="text-sm text-destructive">{(lookup.error as Error).message}</p>}
        {reference && lookup.data && !lookup.isFetching && (lookup.data.id ? <BookingCard booking={lookup.data} /> : <p role="alert" className="text-sm text-destructive">No booking with that reference was found on the website.</p>)}
      </CardContent>
    </Card>
  );
}

const Section = ({ title, count, children }: { title: string; count: number; children: React.ReactNode }) => (
  <section className="space-y-3">
    <h3 className="flex items-center gap-2 text-base font-semibold">{title}<Badge variant="secondary">{count}</Badge></h3>
    {children}
  </section>
);

export default function WebsiteInboxTab() {
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const view = inboxView(params.get("show"));
  const search = params.get("q") ?? "";
  const feed = useWebsiteFeed(true);

  const setParam = (key: string, value: string) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value) next.set(key, value); else next.delete(key);
      return next;
    }, { replace: true });

  const bookings = feed.data ? visibleBookings(feed.data, view, search) : [];
  const enquiries = feed.data ? visibleEnquiries(feed.data, view, search) : [];
  const refunds = feed.data ? visibleRefunds(feed.data, view, search) : [];
  const references = new Map((feed.data?.bookings ?? []).map((booking) => [booking.id, booking.reference]));
  const nothing = feed.data && bookings.length + enquiries.length + refunds.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
          {INBOX_VIEWS.map((option) => {
            const total = feed.data ? viewCount(feed.data.counts, option.key) : 0;
            return (
              <Button key={option.key} type="button" size="sm" variant={view === option.key ? "default" : "outline"} aria-pressed={view === option.key}
                onClick={() => setParam("show", option.key === "all" ? "" : option.key)} className="min-h-[44px] sm:min-h-0">
                {option.label}{feed.data ? <span className="ml-2 text-xs opacity-80">{total}</span> : null}
              </Button>
            );
          })}
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1 lg:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Search waiting items" placeholder="Search name, company or reference" value={search} onChange={(event) => setParam("q", event.target.value)} className="pl-9" />
          </div>
          <Button type="button" variant="outline" size="icon" aria-label="Refresh" title="Refresh" disabled={feed.isFetching}
            onClick={() => queryClient.invalidateQueries({ queryKey: ["website-feed"] })}>
            <RefreshCw className={cn("h-4 w-4", feed.isFetching && "animate-spin")} />
          </Button>
        </div>
      </div>

      {feed.isLoading && <div className="space-y-3"><Skeleton className="h-40 w-full" /><Skeleton className="h-40 w-full" /></div>}

      {feed.isError && (
        <Card><CardContent className="space-y-3 p-6 text-center">
          <p role="alert" className="font-medium text-destructive">{feed.error instanceof WebsiteFeedError ? feed.error.message : "The website could not be reached just now."}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="outline" size="sm" onClick={() => feed.refetch()}><RefreshCw className="mr-2 h-4 w-4" />Try again</Button>
            <OpenOnWebsite href={WEBSITE_ADMIN_URL} label="Open the website's booking screens" />
          </div>
        </CardContent></Card>
      )}

      {nothing && (
        <Card><CardContent className="p-8 text-center">
          <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
          <p className="font-semibold">{search || view !== "all" ? "Nothing matches this view" : "Nothing is waiting on the website"}</p>
          <p className="text-sm text-muted-foreground">{search || view !== "all" ? "Clear the search or choose Everything to see all waiting items." : "New booking requests, proofs of payment, enquiries and refunds appear here as they arrive."}</p>
        </CardContent></Card>
      )}

      {bookings.length > 0 && <Section title="Bookings needing action" count={bookings.length}>{bookings.map((booking) => <BookingCard key={booking.id} booking={booking} />)}</Section>}

      {enquiries.length > 0 && (
        <Section title="New enquiries" count={enquiries.length}>
          {enquiries.map((enquiry) => (
            <Card key={enquiry.id} data-testid="website-enquiry"><CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div className="min-w-0 space-y-1">
                <Badge className="bg-primary text-primary-foreground">{enquiryLabel(enquiry.kind)}</Badge>
                <p className="break-words text-lg font-bold leading-tight">{enquiry.companyName || enquiry.contactName}</p>
                <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  {enquiry.companyName && <span className="inline-flex items-center gap-1"><Building2 className="h-3.5 w-3.5" />{enquiry.contactName}</span>}
                  {enquiry.contactPhone && <a className="inline-flex items-center gap-1 text-primary hover:underline" href={`tel:${enquiry.contactPhone.replace(/[^\d+]/g, "")}`}><Phone className="h-3.5 w-3.5" />{enquiry.contactPhone}</a>}
                  {enquiry.contactEmail && <a className="inline-flex items-center gap-1 break-all text-primary hover:underline" href={`mailto:${enquiry.contactEmail}`}><Mail className="h-3.5 w-3.5" />{enquiry.contactEmail}</a>}
                  {enquiry.receivedAt && <span>Received {momentLabel(enquiry.receivedAt)}</span>}
                </p>
              </div>
              <OpenOnWebsite href={enquiry.adminUrl} label="Open enquiries on website" />
            </CardContent></Card>
          ))}
        </Section>
      )}

      {refunds.length > 0 && (
        <Section title="Refund requests" count={refunds.length}>
          {refunds.map((refund) => (
            <Card key={refund.id} data-testid="website-refund"><CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div>
                <p className="font-mono text-sm font-semibold">{references.get(refund.bookingId) || "Booking no longer waiting"}</p>
                <p className="text-sm text-muted-foreground">Refund details submitted{refund.submittedAt ? ` ${momentLabel(refund.submittedAt)}` : ""}. Bank details are only shown on the website.</p>
              </div>
              <OpenOnWebsite href={refund.adminUrl} label="Open refunds on website" />
            </CardContent></Card>
          ))}
        </Section>
      )}

      <FindBooking />
    </div>
  );
}
