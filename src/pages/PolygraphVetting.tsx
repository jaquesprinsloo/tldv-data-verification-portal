import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Building2, CalendarDays, FileCheck, Globe, ListChecks, ScrollText } from "lucide-react";
import { Button } from "@/components/ui/button";
import AdminHeader from "@/components/admin/AdminHeader";
import AppointmentsSchedule from "@/components/admin/AppointmentsSchedule";
import AppointmentsCalendar from "@/components/admin/AppointmentsCalendar";
import BookingConfirmationsTab from "@/components/admin/booking/BookingConfirmationsTab";
import BookingListsManager from "@/components/admin/booking/BookingListsManager";
import VenueManagement from "@/components/admin/VenueManagement";
import WebsiteInboxTab, { WebsiteOverview } from "@/components/admin/website/WebsiteInbox";
import { useWebsiteFeedSummary } from "@/hooks/useWebsiteFeed";
import type { InboxView } from "@/lib/websiteFeed";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { User } from "@supabase/supabase-js";

const TAB_VALUES = ["schedule", "website", "confirmations", "requests", "lists", "venues"];
const tabClass =
  "h-10 gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm";

const PolygraphVetting = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isMasterAdmin, setIsMasterAdmin] = useState(false);
  const [websiteAllowed, setWebsiteAllowed] = useState(false);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
          navigate("/admin/login");
          return;
        }

        const { data: roleData } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", user.id)
          .in("role", ["admin", "master_admin", "client_facing"]);

        if (!roleData || !roleData.some(r => r.role === "admin" || r.role === "master_admin")) {
          await supabase.auth.signOut();
          navigate("/admin/login");
          return;
        }

        const master = roleData.some(r => r.role === "master_admin");
        setIsMasterAdmin(master);
        // Website customers' details are for staff only: a client-facing profile sees them only when it is also a master admin.
        setWebsiteAllowed(master || !roleData.some(r => r.role === "client_facing"));
        setUser(user);
      } catch (error) {
        console.error("Auth error:", error);
        navigate("/admin/login");
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, [navigate]);

  // The calendar always opens first; the chosen tab lives in the address so it survives a refresh.
  const requested = params.get("tab") ?? "";
  const tab = TAB_VALUES.includes(requested) && (requested !== "venues" || isMasterAdmin) && (requested !== "website" || websiteAllowed) ? requested : "schedule";
  const openTab = (value: string, show?: InboxView) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value === "schedule") next.delete("tab"); else next.set("tab", value);
      if (value !== "website") { next.delete("show"); next.delete("q"); }
      else if (show) { next.set("show", show); next.delete("q"); }
      return next;
    });

  const website = useWebsiteFeedSummary(!!user && websiteAllowed);
  const websiteWaiting = website.data?.total ?? 0;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AdminHeader user={user} title="Appointments" />
      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        <Button
          variant="ghost"
          onClick={() => navigate("/admin/portal")}
          className="mb-6"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Dashboard
        </Button>

        {websiteAllowed && (
          <WebsiteOverview
            counts={website.data?.counts}
            loading={website.isLoading}
            problem={website.isError ? (website.error as Error).message : null}
            onOpen={(view) => openTab("website", view)}
          />
        )}

        <Tabs value={tab} onValueChange={(value) => openTab(value)} className="space-y-6">
          <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 rounded-xl bg-muted/60 p-1">
            <TabsTrigger value="schedule" className={tabClass}><CalendarDays className="h-4 w-4" />Calendar</TabsTrigger>
            {websiteAllowed && <TabsTrigger value="website" className={tabClass}>
              <Globe className="h-4 w-4" />Website Inbox
              {websiteWaiting > 0 && (
                <span data-testid="website-tab-count" title={`${websiteWaiting} website item(s) waiting`} aria-label={`${websiteWaiting} website item(s) waiting`}
                  className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                  {websiteWaiting}
                </span>
              )}
            </TabsTrigger>}
            <TabsTrigger value="confirmations" className={tabClass}><FileCheck className="h-4 w-4" />Booking Confirmations</TabsTrigger>
            <TabsTrigger value="requests" className={tabClass}><ScrollText className="h-4 w-4" />Requests</TabsTrigger>
            <TabsTrigger value="lists" className={tabClass}><ListChecks className="h-4 w-4" />Booking Lists</TabsTrigger>
            {isMasterAdmin && <TabsTrigger value="venues" className={tabClass}><Building2 className="h-4 w-4" />Pre-Approved Venues</TabsTrigger>}
          </TabsList>
          <TabsContent value="schedule">
            <AppointmentsCalendar outlookAllowed={websiteAllowed} />
          </TabsContent>
          {websiteAllowed && (
            <TabsContent value="website">
              <WebsiteInboxTab />
            </TabsContent>
          )}
          <TabsContent value="confirmations">
            <BookingConfirmationsTab isMasterAdmin={isMasterAdmin} />
          </TabsContent>
          <TabsContent value="requests">
            <AppointmentsSchedule isMasterAdmin={isMasterAdmin} />
          </TabsContent>
          <TabsContent value="lists">
            <BookingListsManager />
          </TabsContent>
          {isMasterAdmin && (
            <TabsContent value="venues">
              <VenueManagement />
            </TabsContent>
          )}
        </Tabs>
      </main>
    </div>
  );
};

export default PolygraphVetting;
