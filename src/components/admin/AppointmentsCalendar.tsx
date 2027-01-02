import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format, parseISO } from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, MapPin, Users, RefreshCw } from "lucide-react";
import { formatTimeLabel, listOrNA } from "@/lib/bookingConfirmation";
import {
  CALENDAR_VIEWS, OUTLOOK_PRESETS, eventTags, isDay, isPortalDuplicate, monthDays, monthGrid, outlookLocal, outlookOnDay,
  primaryHex, shiftDay, weekDays,
  type CalendarView, type EventTag, type OutlookCategory, type OutlookEvent,
} from "@/lib/outlookCalendar";

interface CalendarEvent {
  id: string;
  date: string;
  time: string;
  title: string;
  reference: string;
  examiners: string[];
  service: string;
  quantity: number;
  location: string;
  notes?: string | null;
  status: string;
  sent: boolean;
  outlookEventId?: string | null;
  outlook?: OutlookEvent;
}

type Coloured = CalendarEvent & { tags: EventTag[]; hex: string | null };

const VIEW_LABELS: Record<CalendarView, string> = { month: "Month", week: "Week", day: "Day" };
const fmt = (day: string, pattern: string) => format(parseISO(day), pattern);
const timeLabel = (e: CalendarEvent) => (e.outlook?.isAllDay ? "All day" : formatTimeLabel(e.time));
// Outlook's colour as a tint behind the text, with the full colour as a bar on the left.
const tint = (hex: string | null) => (hex ? { backgroundColor: `${hex}38`, borderLeftColor: hex } : undefined);

const Dot = ({ hex }: { hex: string | null }) => (
  <span aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-foreground/30"
    style={hex ? { backgroundColor: hex } : undefined} />
);

const StatusBadge = ({ e }: { e: CalendarEvent }) =>
  e.outlook ? <Badge variant="outline" className="text-[10px]">{e.status === "Cancelled" ? "Outlook · Cancelled" : "Outlook"}</Badge>
    : e.sent ? <Badge className="bg-green-600 text-white text-[10px]">Confirmation sent</Badge>
      : <Badge variant="secondary" className="text-[10px]">Draft</Badge>;

const Tags = ({ tags }: { tags: EventTag[] }) => tags.length === 0 ? null : (
  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
    {tags.map((t) => <span key={t.label} className="flex items-center gap-1"><Dot hex={t.hex} />{t.label}</span>)}
  </div>
);

const EventCard = ({ e }: { e: Coloured }) => (
  <div className="space-y-1 rounded-lg border border-l-4 p-3" style={tint(e.hex)}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="font-medium break-words">{e.title}</p>
      <StatusBadge e={e} />
    </div>
    {e.reference && <p className="text-xs text-muted-foreground font-mono">{e.reference}</p>}
    <Tags tags={e.tags} />
    <div className="grid sm:grid-cols-2 gap-1 text-xs text-muted-foreground pt-1">
      <span className="flex items-center gap-1">
        <Clock className="h-3 w-3" /> {e.outlook?.isAllDay ? "All day" : `Starts ${formatTimeLabel(e.time)}`}
        {e.outlook && !e.outlook.isAllDay && ` · Ends ${outlookLocal(e.outlook.end.dateTime).slice(11, 16)}`}
      </span>
      <span className="flex items-center gap-1">
        <Users className="h-3 w-3" /> {e.outlook ? (e.outlook.attendees?.map(a => a.emailAddress.name || a.emailAddress.address).join(", ") || "No attendees listed") : `${e.quantity} candidate${e.quantity === 1 ? "" : "s"} · ${listOrNA(e.examiners)}`}
      </span>
      <span className="flex items-center gap-1 sm:col-span-2">
        <MapPin className="h-3 w-3" /> {e.location}
      </span>
    </div>
    {e.service && <p className="text-xs">{e.service}</p>}
    {e.notes && <p className="text-xs text-muted-foreground whitespace-pre-wrap break-words">Notes: {e.notes}</p>}
  </div>
);

const AppointmentsCalendar = ({ outlookAllowed = false }: { outlookAllowed?: boolean }) => {
  // The view and the date live in the address, so a refresh or a shared link opens the same screen.
  const [params, setParams] = useSearchParams();
  const today = outlookLocal(new Date().toISOString()).slice(0, 10);
  const requestedView = params.get("view") as CalendarView;
  const view: CalendarView = CALENDAR_VIEWS.includes(requestedView) ? requestedView : "month";
  const requestedDay = params.get("date");
  const day = isDay(requestedDay) ? requestedDay : today;
  const show = (nextView: CalendarView, nextDay: string) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (nextView === "month") next.delete("view"); else next.set("view", nextView);
      if (nextDay === today) next.delete("date"); else next.set("date", nextDay);
      return next;
    }, { replace: true });

  const grid = monthGrid(day);
  const rangeStart = grid[0];
  const rangeEnd = grid[grid.length - 1];
  const outlook = useQuery({
    queryKey: ['outlook-calendar', rangeStart, rangeEnd], enabled: outlookAllowed,
    staleTime: 60000, refetchInterval: 120000, retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('outlook-calendar', {
        body: { start: `${rangeStart}T00:00:00+02:00`, end: `${rangeEnd}T23:59:59+02:00` },
      });
      if (error || !data?.ok) throw new Error('Outlook could not be loaded. App bookings are still shown. Try Refresh Outlook.');
      return { events: data.events as OutlookEvent[], categories: (data.categories ?? null) as OutlookCategory[] | null };
    },
  });

  const { data: bookings = [], isLoading, isError } = useQuery({
    queryKey: ["appointments-calendar", rangeStart, rangeEnd],
    queryFn: async () => {
      const confirmations: any[] = [];
      let lastId: string | undefined;
      while (true) {
        let query = supabase.from('booking_confirmations' as any).select('*')
          .gte('scheduled_date', rangeStart).lte('scheduled_date', rangeEnd).order('id').limit(500);
        if (lastId) query = query.gt('id', lastId);
        const { data, error } = await query;
        if (error) throw error;
        if (!data?.length) break;
        confirmations.push(...data);
        lastId = (data[data.length - 1] as any).id;
      }
      const venueIds = [...new Set(confirmations.map(c => c.venue_id).filter(Boolean))];
      const venues: any[] = [];
      for (const id of venueIds) {
        const { data, error } = await supabase.from('polygraph_venues' as any).select('id, venue_name, city').eq('id', id).maybeSingle();
        if (error) throw error;
        if (data) venues.push(data);
      }
      const venueMap = new Map((venues || []).map((v: any) => [v.id, v]));
      return ((confirmations || []) as any[]).map((c: any): CalendarEvent => {
        const v = c.venue_id ? venueMap.get(c.venue_id) : null;
        return {
          id: c.id,
          date: c.scheduled_date,
          time: String(c.scheduled_time || "").slice(0, 5),
          title: c.company_name,
          reference: c.booking_reference,
          examiners: c.examiners || [],
          service: c.service_required,
          quantity: c.candidate_quantity,
          location: v
            ? `${(v as any).venue_name}${(v as any).city ? `, ${(v as any).city}` : ""}`
            : c.location_label || "To be confirmed",
          notes: c.special_notes,
          status: c.status,
          sent: c.status === "sent",
          outlookEventId: c.outlook_event_id || null,
        };
      });
    },
  });

  const categories = (outlookAllowed && !outlook.isError && outlook.data?.categories) || [];
  const coloursMissing = outlookAllowed && !!outlook.data && outlook.data.categories === null;
  const outlookEvents: CalendarEvent[] = (outlookAllowed && !outlook.isError ? outlook.data?.events || [] : [])
    .filter(e => !isPortalDuplicate(e, bookings))
    .map(e => ({ id: `outlook-${e.id}`, title: e.subject || 'Untitled Outlook event',
      date: outlookLocal(e.start.dateTime).slice(0, 10), time: outlookLocal(e.start.dateTime).slice(11, 16),
      reference: '', examiners: [], service: '', quantity: 0,
      location: e.location?.displayName || 'No location specified', notes: e.bodyPreview,
      status: e.isCancelled ? 'Cancelled' : 'Outlook', sent: false, outlook: e }));
  const events: Coloured[] = [...bookings, ...outlookEvents]
    .map((e) => { const tags = eventTags(e, categories); return { ...e, tags, hex: primaryHex(tags) }; })
    .sort((a, b) => Number(!!b.outlook?.isAllDay) - Number(!!a.outlook?.isAllDay) || a.time.localeCompare(b.time));

  const eventsOn = (d: string) => events.filter((e) => (e.outlook ? outlookOnDay(e.outlook, d) : e.date === d));
  const week = weekDays(day);
  const periodDays = view === "month" ? monthDays(day) : view === "week" ? week : [day];
  const periodEvents = events.filter((e) => periodDays.some((d) => (e.outlook ? outlookOnDay(e.outlook, d) : e.date === d)));
  const dayEvents = eventsOn(day);
  const title = view === "month" ? fmt(day, "MMMM yyyy")
    : view === "week" ? `${fmt(week[0], week[0].slice(0, 7) === week[6].slice(0, 7) ? "d" : "d MMM")} – ${fmt(week[6], "d MMMM yyyy")}`
      : fmt(day, "EEEE, dd MMMM yyyy");
  const period = view === "month" ? "this month" : view === "week" ? "this week" : "on this day";

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarDays className="h-5 w-5 text-primary" /> {title}
              </CardTitle>
              <CardDescription className="text-xs">
                {periodEvents.length} event{periodEvents.length === 1 ? "" : "s"} {period} ·{" "}
                {periodEvents.filter((e) => e.outlook).length} from Outlook · times in South Africa
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label="Calendar view" className="flex rounded-md border p-0.5">
                {CALENDAR_VIEWS.map((v) => (
                  <Button key={v} size="sm" variant={view === v ? "default" : "ghost"} aria-pressed={view === v}
                    className="h-9 px-3" onClick={() => show(v, day)}>{VIEW_LABELS[v]}</Button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                {outlookAllowed && <Button variant="outline" size="sm" disabled={outlook.isFetching} onClick={() => outlook.refetch()}>
                  <RefreshCw className={`mr-1 h-3 w-3 ${outlook.isFetching ? 'animate-spin' : ''}`} />Refresh Outlook
                </Button>}
                <Button aria-label={`Previous ${view}`} variant="outline" size="icon" onClick={() => show(view, shiftDay(view, day, -1))}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="sm" onClick={() => show(view, today)}>Today</Button>
                <Button aria-label={`Next ${view}`} variant="outline" size="icon" onClick={() => show(view, shiftDay(view, day, 1))}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {outlookAllowed && <p role={outlook.isError ? 'alert' : 'status'} className="mb-3 text-xs text-muted-foreground">
            {outlook.isError ? outlook.error.message : outlook.isFetching ? 'Loading Outlook events…' : 'Outlook connected · all events · read-only · refreshes every 2 minutes'}
            {coloursMissing && ' · Outlook colours could not be loaded'}
          </p>}
          {categories.length > 0 && (
            <div aria-label="Colour key" className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="font-semibold">Colours from Outlook:</span>
              {categories.filter((c) => OUTLOOK_PRESETS[c.color]).map((c) => (
                <span key={c.name} className="flex items-center gap-1"><Dot hex={OUTLOOK_PRESETS[c.color]} />{c.name}</span>
              ))}
              <span className="flex items-center gap-1"><Dot hex={null} />No colour</span>
            </div>
          )}
          {isError && <p role="alert" className="mb-3 text-sm text-destructive">App booking confirmations could not be loaded. Please reload the page.</p>}
          {isLoading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : view === "month" ? (
            <div className="grid grid-cols-7 gap-1 text-center">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                <div key={d} className="text-[11px] font-semibold text-muted-foreground py-1">{d}</div>
              ))}
              {grid.map((d) => {
                const list = eventsOn(d);
                const inMonth = d.slice(0, 7) === day.slice(0, 7);
                return (
                  <div key={d}
                    className={`relative min-h-[64px] sm:min-h-[84px] rounded-md border p-1 text-left transition-colors
                      ${inMonth ? "bg-card" : "bg-muted/40 text-muted-foreground"}
                      ${d === day ? "ring-2 ring-primary" : "hover:bg-accent"}`}>
                    <button type="button" aria-label={fmt(d, 'EEEE, dd MMMM yyyy')} aria-pressed={d === day}
                      onClick={() => show("month", d)}
                      className={`text-xs font-semibold after:absolute after:inset-0 after:content-[''] ${d === today ? "text-primary" : ""}`}>
                      {fmt(d, "d")}
                    </button>
                    <div className="mt-1 space-y-1">
                      {list.slice(0, 2).map((e) => (
                        <span key={e.id} style={tint(e.hex)}
                          className={`block truncate rounded border-l-4 px-1 py-0.5 text-[10px] ${e.hex ? "" : "bg-muted/60"} ${!e.outlook && !e.sent ? "border border-dashed border-l-4 [border-left-style:solid]" : ""}`}>
                          {timeLabel(e)} {e.title}
                        </span>
                      ))}
                      {list.length > 2 && (
                        <button type="button" onClick={() => show("day", d)}
                          aria-label={`Show all ${list.length} appointments on ${fmt(d, 'dd MMMM yyyy')}`}
                          className="relative z-10 block min-h-[24px] w-full rounded text-left text-[10px] font-semibold text-primary underline-offset-2 hover:underline">
                          +{list.length - 2} more
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : view === "week" ? (
            <div className="grid gap-2 md:grid-cols-7">
              {week.map((d) => {
                const list = eventsOn(d);
                return (
                  <section key={d} aria-label={fmt(d, 'EEEE, dd MMMM yyyy')}
                    className={`min-w-0 rounded-md border p-1.5 md:min-h-[320px] ${d === day ? "ring-2 ring-primary" : ""}`}>
                    <Button variant="ghost" size="sm" onClick={() => show("day", d)}
                      className={`mb-1 h-auto min-h-[44px] w-full justify-start px-1.5 py-1 text-left ${d === today ? "text-primary" : ""}`}>
                      <span className="text-xs font-semibold">{fmt(d, "EEE d MMM")}</span>
                      <span className="ml-auto text-[10px] font-normal text-muted-foreground">{list.length || ""}</span>
                    </Button>
                    <div className="space-y-1.5">
                      {list.length === 0 && <p className="px-1.5 text-[11px] text-muted-foreground">Nothing booked</p>}
                      {list.map((e) => (
                        <button key={e.id} type="button" onClick={() => show("day", d)} style={tint(e.hex)}
                          className={`block w-full rounded border-l-4 p-1.5 text-left text-[11px] leading-snug hover:ring-1 hover:ring-primary ${e.hex ? "" : "bg-muted/60"} ${!e.outlook && !e.sent ? "border border-dashed border-l-4 [border-left-style:solid]" : ""}`}>
                          <span className="block font-semibold">{timeLabel(e)}</span>
                          <span className="block break-words">{e.title}</span>
                          {e.tags.length > 0 && <span className="mt-0.5 block text-[10px] text-muted-foreground break-words">{e.tags.map(t => t.label).join(", ")}</span>}
                          {e.location && e.location !== 'No location specified' && <span className="block text-[10px] text-muted-foreground break-words">{e.location}</span>}
                        </button>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              {dayEvents.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Nothing booked for this day.</p>}
              {dayEvents.map((e) => <EventCard key={e.id} e={e} />)}
            </div>
          )}
        </CardContent>
      </Card>

      {view !== "day" && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">{fmt(day, "EEEE, dd MMMM yyyy")}</CardTitle>
                <CardDescription className="text-xs">
                  {dayEvents.length} appointment{dayEvents.length === 1 ? "" : "s"}
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => show("day", day)}>Open day view</Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {dayEvents.length === 0 && <p className="text-sm text-muted-foreground py-2">Nothing booked for this day.</p>}
            {dayEvents.map((e) => <EventCard key={e.id} e={e} />)}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default AppointmentsCalendar;
