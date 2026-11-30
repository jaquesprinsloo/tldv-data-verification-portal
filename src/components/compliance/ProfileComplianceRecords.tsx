import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { FileText, ShieldCheck, Download } from "lucide-react";
import { toast } from "sonner";
interface RecordRow {
  id: string;
  first_name: string;
  surname: string;
  company: string;
  position: string;
  status: string;
  signed_at: string;
  document_version: string;
  review_note: string | null;
  reviewed_at: string | null;
  document_hash: string;
  id_hash: string;
  signature_hash: string;
  pdf_hash: string | null;
  evidence: Record<string, unknown>;
}
export default function ProfileComplianceRecords({
  userId,
}: {
  userId: string;
}) {
  const [rows, setRows] = useState<RecordRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [verified, setVerified] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const { data, error } = await supabase.functions.invoke(
        "client-profile-compliance",
        { body: { action: "list", user_id: userId } },
      );
      if (error || data?.error)
        throw new Error(data?.error || "Unable to load signed records.");
      setRows(data.records ?? []);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to load signed records.",
      );
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
    setVerified(false);
    setNote("");
  }, [userId]);
  const openFile = async (id: string, kind: "id" | "pdf") => {
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "client-profile-compliance",
        { body: { action: "file", id, kind } },
      );
      if (error || data?.error)
        throw new Error(data?.error || "Unable to retrieve document.");
      const response = await fetch(data.url);
      if (!response.ok)
        throw new Error("Document link expired. Please try again.");
      const url = URL.createObjectURL(await response.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download =
        kind === "pdf" ? "Signed TLDV Undertaking.pdf" : "Identity Copy";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Document unavailable.");
    } finally {
      setBusy(false);
    }
  };
  const review = async (id: string, decision: "approved" | "rejected") => {
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "client-profile-compliance",
        {
          body: {
            action: "review",
            id,
            decision,
            note,
            identity_verified: verified,
          },
        },
      );
      if (error || data?.error)
        throw new Error(data?.error || "Review could not be saved.");
      toast.success(
        decision === "approved"
          ? "Identity verified. Client-facing access approved."
          : "Registration returned for correction.",
      );
      setVerified(false);
      setNote("");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Unable to review.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="border-t border-border pt-4 space-y-3">
      <h3 className="font-semibold flex items-center gap-2">
        <ShieldCheck className="h-5 w-5" />
        POPIA registration
      </h3>
      {loading ? (
        <p>Loading signed records…</p>
      ) : error ? (
        <div>
          <p role="alert" className="text-destructive">
            {error}
          </p>
          <Button variant="outline" onClick={load}>
            Retry
          </Button>
        </div>
      ) : !rows.length ? (
        <p className="text-sm text-muted-foreground">
          No signed undertaking on record. Client-facing access requires
          registration and approval.
        </p>
      ) : (
        rows.map((row) => (
          <article
            key={row.id}
            className="border-b border-border pb-4 space-y-3"
          >
            <div>
              <p className="font-semibold">
                {row.first_name} {row.surname} — {row.status}
              </p>
              <p className="text-sm">
                {row.company} · {row.position}
              </p>
              <p className="text-xs text-muted-foreground">
                Signed {new Date(row.signed_at).toLocaleString("en-ZA")} ·{" "}
                {row.document_version}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                className="min-h-11"
                disabled={busy}
                onClick={() => openFile(row.id, "pdf")}
              >
                <Download className="mr-2 h-4 w-4" />
                Signed undertaking
              </Button>
              <Button
                variant="outline"
                className="min-h-11"
                disabled={busy}
                onClick={() => openFile(row.id, "id")}
              >
                <FileText className="mr-2 h-4 w-4" />
                ID copy
              </Button>
            </div>
            <details className="text-xs">
              <summary className="cursor-pointer min-h-11 flex items-center">
                Integrity evidence
              </summary>
              <p className="break-all">Document SHA-256: {row.document_hash}</p>
              <p className="break-all mt-2">Signed PDF SHA-256: {row.pdf_hash ?? "Not recorded"}</p>
              <p className="break-all mt-2">ID SHA-256: {row.id_hash}</p>
              <p className="break-all mt-2">
                Signature SHA-256: {row.signature_hash}
              </p>
              {Object.entries(row.evidence).map(([key, value]) => (
                <p key={key} className="break-all mt-2">{key}: {String(value ?? "Not available")}</p>
              ))}
            </details>
            {row.status === "pending" && (
              <div className="space-y-3">
                <div className="flex gap-3 items-start">
                  <Checkbox
                    id={`verify-${row.id}`}
                    checked={verified}
                    disabled={busy}
                    onCheckedChange={(v) => setVerified(v === true)}
                  />
                  <Label htmlFor={`verify-${row.id}`} className="leading-5">
                    I have checked the ID copy against the supplied details and
                    confirmed the appointment is authorised.
                  </Label>
                </div>
                <Input
                  aria-label="Verification note or correction reason"
                  placeholder="Verification note / reason for correction"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={2000}
                  className="min-h-11 text-base"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    className="min-h-11"
                    disabled={busy || !verified}
                    onClick={() => review(row.id, "approved")}
                  >
                    Verify and approve access
                  </Button>
                  <Button
                    className="min-h-11"
                    variant="outline"
                    disabled={busy || !note.trim()}
                    onClick={() => review(row.id, "rejected")}
                  >
                    Return for correction
                  </Button>
                </div>
              </div>
            )}
            {row.review_note && (
              <p className="text-sm">Review: {row.review_note}</p>
            )}
          </article>
        ))
      )}
    </section>
  );
}
