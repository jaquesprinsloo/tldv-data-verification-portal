import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, MapPin, Users, RefreshCw } from "lucide-react";
import { formatTimeLabel, listOrNA } from "@/lib/bookingConfirmation";
import { isPortalDuplicate, outlookLocal, outlookOnDay, type OutlookEvent } from "@/lib/outlookCalendar";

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
  outlook?: OutlookEvent;
}

const AppointmentsCalendar = ({ outlookAllowed = false }: { outlookAllowed?: boolean }) => {
  const [month, setMonth] = useState(startOfMonth(new Date()));
  const [selected, setSelected] = useState<Date | null>(new Date());
  const rangeStart = format(startOfWeek(startOfMonth(month), { weekStartsOn: 1 }), 'yyyy-MM-dd');
  const rangeEnd = format(endOfWeek(endOfMonth(month), { weekStartsOn: 1 }), 'yyyy-MM-dd');
  const outlook = useQuery({
    queryKey: ['outlook-calendar', rangeStart, rangeEnd], enabled: outlookAllowed,
    staleTime: 60000, refetchInterval: 120000, retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('outlook-calendar', {
        body: { start: `${rangeStart}T00:00:00+02:00`, end: `${rangeEnd}T23:59:59+02:00` },
      });
      if (error || !data?.ok) throw new Error('Outlook could not be loaded. App bookings are still shown. Try Refresh Outlook.');
      return data.events as OutlookEvent[];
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
        };
      });
    },
  });

  const outlookEvents: CalendarEvent[] = (outlookAllowed && !outlook.isError ? outlook.data || [] : [])
    .filter(e => !isPortalDuplicate(e, bookings))
    .map(e => ({ id: `outlook-${e.id}`, title: e.subject || 'Untitled Outlook event',
      date: outlookLocal(e.start.dateTime).slice(0, 10), time: outlookLocal(e.start.dateTime).slice(11, 16),
      reference: '', examiners: [], service: '', quantity: 0,
      location: e.location?.displayName || 'No location specified', notes: e.bodyPreview,
      status: e.isCancelled ? 'Cancelled' : 'Outlook', sent: false, outlook: e }));
  const events = [...bookings, ...outlookEvents].sort((a,b) => a.time.localeCompare(b.time));

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [month]);

  const eventsOn = (day: Date) =>
    events.filter((e) => e.outlook ? outlookOnDay(e.outlook, format(day, 'yyyy-MM-dd')) : e.date && isSameDay(parseISO(e.date), day));

  const selectedEvents = selected ? eventsOn(selected) : [];
  const monthEvents = events.filter((e) => e.outlook
    ? eachDayOfInterval({start: startOfMonth(month), end: endOfMonth(month)}).some(day => outlookOnDay(e.outlook!, format(day, 'yyyy-MM-dd')))
    : e.date && isSameMonth(parseISO(e.date), month));

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarDays className="h-5 w-5 text-primary" /> {format(month, "MMMM yyyy")}
              </CardTitle>
              <CardDescription className="text-xs">
                {monthEvents.length} event{monthEvents.length === 1 ? "" : "s"} this month ·{" "}
                {monthEvents.filter((e) => e.outlook).length} from Outlook · times in South Africa
              </CardDescription>
            </div>
            <div className="flex items-center gap-1">
              {outlookAllowed && <Button variant="outline" size="sm" disabled={outlook.isFetching} onClick={() => outlook.refetch()}>
                <RefreshCw className={`mr-1 h-3 w-3 ${outlook.isFetching ? 'animate-spin' : ''}`} />Refresh Outlook
              </Button>}
              <Button aria-label="Previous month" variant="outline" size="icon" onClick={() => setMonth(subMonths(month, 1))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={() => setMonth(startOfMonth(new Date()))}>
                Today
              </Button>
              <Button aria-label="Next month" variant="outline" size="icon" onClick={() => setMonth(addMonths(month, 1))}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {outlookAllowed && <p role={outlook.isError ? 'alert' : 'status'} className="mb-3 text-xs text-muted-foreground">
            {outlook.isError ? outlook.error.message : outlook.isFetching ? 'Loading Outlook events…' : 'Outlook connected · all events · read-only · refreshes every 2 minutes'}
          </p>}
          {isError && <p role="alert" className="mb-3 text-sm text-destructive">App booking confirmations could not be loaded. Please reload the page.</p>}
          {isLoading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1 text-center">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                <div key={d} className="text-[11px] font-semibold text-muted-foreground py-1">
                  {d}
                </div>
              ))}
              {days.map((day) => {
                const dayEvents = eventsOn(day);
                const isCurrentMonth = isSameMonth(day, month);
                const isSelected = selected && isSameDay(day, selected);
                return (
                  <button
                    key={day.toISOString()}
                    type="button"
                    aria-label={format(day, 'EEEE, dd MMMM yyyy')}
                    onClick={() => setSelected(day)}
                    className={`min-h-[64px] sm:min-h-[84px] rounded-md border p-1 text-left transition-colors
                      ${isCurrentMonth ? "bg-card" : "bg-muted/40 text-muted-foreground"}
                      ${isSelected ? "ring-2 ring-primary" : "hover:bg-accent"}`}
                  >
                    <span
                      className={`text-xs font-semibold ${
                        isToday(day) ? "text-primary" : ""
                      }`}
                    >
                      {format(day, "d")}
                    </span>
                    <div className="mt-1 space-y-1">
                      {dayEvents.slice(0, 2).map((e) => (
                        <span
                          key={e.id}
                          className={`block truncate rounded px-1 py-0.5 text-[10px] ${
                            e.outlook ? "bg-accent text-accent-foreground border border-primary/40" : e.sent
                              ? "bg-primary/15 text-primary"
                              : "bg-muted text-muted-foreground border border-dashed"
                          }`}
                        >
                          {e.outlook?.isAllDay ? 'All day' : formatTimeLabel(e.time)} {e.title}
                        </span>
                      ))}
                      {dayEvents.length > 2 && (
                        <span className="block text-[10px] text-muted-foreground">
                          +{dayEvents.length - 2} more
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            {selected ? format(selected, "EEEE, dd MMMM yyyy") : "Select a day"}
          </CardTitle>
          <CardDescription className="text-xs">
            {selectedEvents.length} appointment{selectedEvents.length === 1 ? "" : "s"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {selectedEvents.length === 0 && (
            <p className="text-sm text-muted-foreground py-2">Nothing booked for this day.</p>
          )}
          {selectedEvents.map((e) => (
            <div key={e.id} className="border rounded-lg p-3 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{e.title}</p>
                {e.outlook ? <Badge variant="outline" className="text-[10px]">{e.status === 'Cancelled' ? 'Outlook · Cancelled' : 'Outlook'}</Badge> : e.sent ? (
                  <Badge className="bg-green-600 text-white text-[10px]">Confirmation sent</Badge>
                ) : (
                  <Badge variant="secondary" className="text-[10px]">Draft</Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground font-mono">{e.reference}</p>
              <div className="grid sm:grid-cols-2 gap-1 text-xs text-muted-foreground pt-1">
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" /> {e.outlook?.isAllDay ? 'All day' : `Starts ${formatTimeLabel(e.time)}`}
                  {e.outlook && !e.outlook.isAllDay && ` · Ends ${outlookLocal(e.outlook.end.dateTime).slice(11,16)}`}
                </span>
                <span className="flex items-center gap-1">
                  <Users className="h-3 w-3" /> {e.outlook ? (e.outlook.attendees?.map(a => a.emailAddress.name || a.emailAddress.address).join(', ') || 'No attendees listed') : `${e.quantity} candidate${e.quantity === 1 ? '' : 's'} · ${listOrNA(e.examiners)}`}
                </span>
                <span className="flex items-center gap-1 sm:col-span-2">
                  <MapPin className="h-3 w-3" /> {e.location}
                </span>
              </div>
              <p className="text-xs">{e.service}</p>
              {e.notes && <p className="text-xs text-muted-foreground whitespace-pre-wrap break-words">Notes: {e.notes}</p>}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
};

export default AppointmentsCalendar;
