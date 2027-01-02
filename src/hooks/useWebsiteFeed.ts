import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { FEED_PROBLEMS, normalizeBooking, normalizeCounts, normalizeFeed, waitingTotal, type FeedProblem } from "@/lib/websiteFeed";

/** A problem the screen can explain in plain words. */
export class WebsiteFeedError extends Error {
  constructor(public reason: FeedProblem) {
    super(FEED_PROBLEMS[reason] ?? FEED_PROBLEMS.unavailable);
  }
}

async function ask(body: Record<string, string>): Promise<unknown> {
  const { data, error } = await supabase.functions.invoke("website-booking-feed", { body });
  if (error) throw new WebsiteFeedError("unavailable");
  if (!data?.ok) throw new WebsiteFeedError((data?.reason as FeedProblem) in FEED_PROBLEMS ? data.reason : "unavailable");
  return data.data;
}

const refresh = { staleTime: 60_000, refetchInterval: 120_000, retry: false, refetchOnWindowFocus: true } as const;

/** Counts only: for the dashboard card and the tab badge. */
export function useWebsiteFeedSummary(enabled: boolean) {
  return useQuery({
    queryKey: ["website-feed", "summary"],
    queryFn: async () => {
      const counts = normalizeCounts((await ask({ action: "summary" }) as { counts?: unknown })?.counts);
      return { counts, total: waitingTotal(counts) };
    },
    enabled,
    ...refresh,
  });
}

/** Everything waiting on the website, with contact details. */
export function useWebsiteFeed(enabled: boolean) {
  return useQuery({
    queryKey: ["website-feed", "full"],
    queryFn: async () => normalizeFeed(await ask({ action: "feed" })),
    enabled,
    ...refresh,
  });
}

/** One booking by its reference, waiting or not, with the emails sent for it. */
export function useWebsiteBooking(reference: string) {
  return useQuery({
    queryKey: ["website-feed", "booking", reference],
    queryFn: async () => normalizeBooking((await ask({ action: "booking", reference }) as { booking?: unknown })?.booking),
    enabled: reference.length > 0,
    retry: false,
    staleTime: 60_000,
  });
}
