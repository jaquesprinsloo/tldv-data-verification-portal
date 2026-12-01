import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ShieldCheck,
  Clock,
  LogOut,
  RefreshCw,
  FileCheck2,
} from "lucide-react";
import { toast } from "sonner";
import logo from "@/assets/tldv-logo-primary.png";
import {
  RegistrationSchema,
  UNDERTAKING_VERSION,
  UNDERTAKING_SECTIONS,
  UNDERTAKING_TITLE,
  INFORMATION_OFFICER,
  PRIVACY_CONTACT,
} from "@/lib/clientCompliancePolicy";
import SignatureField from "./SignatureField";
import { signOutImmediately } from "@/lib/portalSignOut";
import RegistrationReadAloud from "./RegistrationReadAloud";

const CONFIRMATIONS = [
  "I am the appointed profile holder and am authorised by the named employer to request checks and receive relevant records.",
  "I have read the privacy notice, understand why my identity copy and signing evidence are required, and acknowledge the described processing.",
  "I have read and accept this undertaking, confirm my details and ID copy are mine, and intend my signature to constitute electronic acceptance.",
] as const;

const REGISTRATION_PASSAGES = [
  { title: "Client profile registration. Your details", text: "Enter your first names, surname and ID or passport number exactly as they appear on your identity document. Provide your company or employer, position or job title, and work contact number. Upload a clear identity document copy as a PDF, JPG or PNG, up to 10 megabytes, for master-admin verification." },
  { title: UNDERTAKING_TITLE, text: `Version ${UNDERTAKING_VERSION}. Information Officer: ${INFORMATION_OFFICER}. Contact: ${PRIVACY_CONTACT}.` },
  ...UNDERTAKING_SECTIONS.map(([title, text], index) => ({ title: `Section ${index + 1}. ${title}`, text })),
  { title: "Confirm and sign", text: CONFIRMATIONS.join(" ") + " Draw your signature, then select Sign and submit for verification. The signing time is recorded automatically in UTC. No client records are available until verification is approved." },
];
export type ComplianceStatus = {
  required: boolean;
  email?: string;
  registration?: {
    id: string;
    status: string;
    signed_at: string;
    review_note?: string | null;
  } | null;
};
export default function ClientRegistration({
  status,
  onRefresh,
}: {
  status: ComplianceStatus;
  onRefresh: () => void;
}) {
  const [fields, setFields] = useState({
    first_name: "",
    surname: "",
    identity_number: "",
    company: "",
    position: "",
    phone: "",
  });
  const [authority, setAuthority] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [acceptance, setAcceptance] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [signature, setSignature] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = status.registration?.status === "pending";
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);
  const logout = async () => {
    await signOutImmediately();
    window.location.assign("/admin/login");
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (
      !file ||
      !["application/pdf", "image/jpeg", "image/png"].includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      setError("Upload a clear PDF, JPG or PNG copy of your ID, up to 10 MB.");
      return;
    }
    const input = {
      ...fields,
      authority,
      privacy,
      acceptance,
      version: UNDERTAKING_VERSION,
      signature,
      id_path: "validation",
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      language: navigator.language,
    };
    const validation = RegistrationSchema.safeParse(input);
    if (!validation.success) {
      setError(
        "Complete your details, draw your signature and tick all three confirmations.",
      );
      return;
    }
    setBusy(true);
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Please sign in again.");
      const ext =
        file.type === "application/pdf"
          ? "pdf"
          : file.type === "image/png"
            ? "png"
            : "jpg";
      const path = `${user.id}/identity/${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("client-profile-compliance")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      const { data, error: submitError } = await supabase.functions.invoke(
        "client-profile-compliance",
        {
          body: {
            action: "submit",
            registration: { ...validation.data, id_path: path },
          },
        },
      );
      if (submitError || data?.error)
        throw new Error(
          data?.error || "Could not save your undertaking. Please try again.",
        );
      setSignature("");
      setFile(null);
      toast.success(
        "Signed undertaking saved. Your identity verification is awaiting master-admin approval.",
      );
      onRefresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Registration could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  };
  const labels: { key: keyof typeof fields; label: string; max: number }[] = [
    { key: "first_name", label: "First names (exactly as on ID)", max: 100 },
    { key: "surname", label: "Surname (exactly as on ID)", max: 100 },
    { key: "identity_number", label: "ID or passport number", max: 30 },
    { key: "company", label: "Company / employer", max: 200 },
    { key: "position", label: "Position / job title", max: 150 },
    { key: "phone", label: "Work contact number", max: 30 },
  ];
  return (
    <main className="min-h-svh bg-background text-foreground px-4 py-8">
      <div className="mx-auto w-full max-w-3xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
          <img src={logo} alt="TLDV" className="w-48 h-auto" />
          <Button
            variant="ghost"
            className="min-h-11"
            onClick={logout}
            disabled={busy}
          >
            <LogOut className="mr-2 h-4 w-4" />
            Sign out
          </Button>
        </header>
        <div className="py-8">
          <ShieldCheck className="h-8 w-8 text-primary mb-3" />
          <h1 className="text-2xl font-semibold">
            Client profile registration
          </h1>
          <p className="mt-2 text-muted-foreground break-all">{status.email}</p>
        </div>
        {pending ? (
          <section className="border-t border-border py-6 space-y-4">
            <Clock className="h-8 w-8 text-primary" />
            <h2 className="text-xl font-semibold">
              Signed — awaiting identity verification
            </h2>
            <p>
              Your signed undertaking and ID copy have been saved privately
              under your profile. A master administrator must verify your
              details and approve your appointment before you can access client
              records.
            </p>
            <p className="text-sm text-muted-foreground">
              Signed:{" "}
              {new Date(status.registration?.signed_at ?? "").toLocaleString(
                "en-ZA",
              )}{" "}
              · UTC {status.registration?.signed_at}
            </p>
            <Button onClick={onRefresh} className="min-h-11">
              <RefreshCw className="mr-2 h-4 w-4" />
              Check approval status
            </Button>
          </section>
        ) : (
          <form onSubmit={submit} className="space-y-8">
            <RegistrationReadAloud passages={REGISTRATION_PASSAGES} />
            {status.registration?.status === "rejected" && (
              <div
                role="alert"
                className="border border-destructive p-4 rounded-md"
              >
                <h2 className="font-semibold">Registration needs correction</h2>
                <p>{status.registration.review_note}</p>
                <p>
                  Complete and sign a new undertaking below. Your previous
                  signed version remains on record.
                </p>
              </div>
            )}
            <section className="border-t border-border pt-6">
              <h2 className="text-xl font-semibold mb-4">1. Your details</h2>
              <p className="text-muted-foreground mb-5">
                Enter your details exactly as they appear on your identity
                document.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {labels.map(({ key, label, max }) => (
                  <div key={key} className="space-y-2">
                    <Label htmlFor={`registration-${key}`}>{label}</Label>
                    <Input
                      id={`registration-${key}`}
                      required
                      maxLength={max}
                      disabled={busy}
                      value={fields[key]}
                      onChange={(e) =>
                        setFields({ ...fields, [key]: e.target.value })
                      }
                      className="min-h-11 text-base"
                    />
                  </div>
                ))}
              </div>
              <div className="space-y-2 mt-5">
                <Label htmlFor="registration-id">
                  Clear identity document copy
                </Label>
                <Input
                  id="registration-id"
                  type="file"
                  accept="application/pdf,image/jpeg,image/png"
                  required
                  disabled={busy}
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="min-h-11 text-base"
                />
                <p className="text-sm text-muted-foreground">
                  PDF, JPG or PNG · up to 10 MB · master-admin verification only
                </p>
              </div>
            </section>
            <section className="border-t border-border pt-6">
              <h2 className="text-xl font-semibold">2. {UNDERTAKING_TITLE}</h2>
              <p className="text-sm text-muted-foreground mt-2">
                Version {UNDERTAKING_VERSION} · Information Officer:{" "}
                {INFORMATION_OFFICER} ·{" "}
                <a className="underline" href={`mailto:${PRIVACY_CONTACT}`}>
                  {PRIVACY_CONTACT}
                </a>
              </p>
              <div className="space-y-5 mt-6">
                {UNDERTAKING_SECTIONS.map(([title, text], i) => (
                  <section key={title}>
                    <h3 className="font-semibold">
                      {i + 1}. {title}
                    </h3>
                    <p className="mt-2 text-sm leading-6">{text}</p>
                  </section>
                ))}
              </div>
            </section>
            <section className="border-t border-border pt-6 space-y-5">
              <h2 className="text-xl font-semibold">3. Confirm and sign</h2>
              {[
                {
                  id: "authority",
                  checked: authority,
                  set: setAuthority,
                  text: CONFIRMATIONS[0],
                },
                {
                  id: "privacy",
                  checked: privacy,
                  set: setPrivacy,
                  text: CONFIRMATIONS[1],
                },
                {
                  id: "acceptance",
                  checked: acceptance,
                  set: setAcceptance,
                  text: CONFIRMATIONS[2],
                },
              ].map((item) => (
                <div key={item.id} className="flex items-start gap-3">
                  <Checkbox
                    id={item.id}
                    checked={item.checked}
                    disabled={busy}
                    onCheckedChange={(v) => item.set(v === true)}
                    className="mt-1"
                  />
                  <Label htmlFor={item.id} className="leading-6 cursor-pointer">
                    {item.text}
                  </Label>
                </div>
              ))}
              <Label className="block">Your signature</Label>
              <SignatureField onChange={setSignature} disabled={busy} />
              <p className="text-sm text-muted-foreground">
                The signing time is recorded automatically in UTC. No client
                records are available until verification is approved.
              </p>
              {error && (
                <p role="alert" className="text-destructive">
                  {error}
                </p>
              )}
              <Button
                type="submit"
                disabled={busy}
                className="min-h-11 w-full sm:w-auto"
              >
                <FileCheck2 className="mr-2 h-4 w-4" />
                {busy
                  ? "Saving signed undertaking…"
                  : "Sign and submit for verification"}
              </Button>
            </section>
          </form>
        )}
      </div>
    </main>
  );
}
