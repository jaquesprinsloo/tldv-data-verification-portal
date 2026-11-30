import { ReactNode, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import ClientRegistration, { ComplianceStatus } from "./ClientRegistration";
import { needsClientCompliance } from "@/lib/clientCompliancePolicy";
export default function ClientComplianceGate({
  children,
}: {
  children: ReactNode;
}) {
  const location = useLocation();
  const [status, setStatus] = useState<ComplianceStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const protectedPage =
    (location.pathname.startsWith("/admin/") &&
      !["/admin/login", "/admin/reset-password"].includes(location.pathname)) ||
    location.pathname === "/examiner";
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      setLoading(true);
      setStatus(null);
      setRevision((r) => r + 1);
    });
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => {
    let active = true;
    if (!protectedPage) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    const check = async () => {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError && authError.name !== "AuthSessionMissingError") throw authError;
      if (!user) {
        if (active) setStatus({ required: false });
        return;
      }
      const { data: roles, error: roleError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);
      if (roleError) throw roleError;
      if (!needsClientCompliance((roles ?? []).map((row) => row.role))) {
        if (active) setStatus({ required: false });
        return;
      }
      const { data, error } = await supabase.functions.invoke(
        "client-profile-compliance",
        { body: { action: "status" } },
      );
      if (error || data?.error)
        throw new Error("Unable to confirm your registration. Please retry.");
      if (typeof data?.required !== "boolean")
        throw new Error("Registration check unavailable.");
      if (active) setStatus(data);
    };
    void check()
      .catch(() => {
        if (active)
          setError(
            "Unable to confirm your registration. No client records have been opened.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [protectedPage, revision, location.pathname]);
  if (!protectedPage) return <>{children}</>;
  if (loading)
    return (
      <main className="min-h-svh bg-background flex items-center justify-center text-foreground">
        Checking profile registration…
      </main>
    );
  if (error)
    return (
      <main className="min-h-svh bg-background text-foreground p-8">
        <p role="alert">{error}</p>
        <Button
          className="mt-4 min-h-11"
          onClick={() => setRevision((r) => r + 1)}
        >
          Retry
        </Button>
      </main>
    );
  if (status?.required && status.registration?.status !== "approved")
    return (
      <ClientRegistration
        status={status}
        onRefresh={() => setRevision((r) => r + 1)}
      />
    );
  return <>{children}</>;
}
