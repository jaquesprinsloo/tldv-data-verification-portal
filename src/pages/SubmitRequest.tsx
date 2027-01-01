import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Card, CardContent } from "@/components/ui/card";
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, FileUp, Loader2, Play, Trash2, Users, Search, Plus, Volume2, X } from "lucide-react";
import { AddAccountDialog } from "@/components/manual-risk/AddAccountDialog";
import { SubmissionAudioGuide } from "@/components/manual-risk/SubmissionAudioGuide";
import type { SubmissionDemoAction, SubmissionGuideStep } from "@/components/manual-risk/submissionGuideSteps";
import { isSubmissionAccount } from "../../supabase/functions/intake-public/accountRules";
import { consentUploadProblem, type ConsentMethod } from "../../supabase/functions/intake-public/consentStatus";
import preApplicheckLogo from "@/assets/preapplicheck-logo-mark.png";
import { buildOrderNumberBase, parseSaId, parseCandidateSheetRows, idKey, describeCheckAge, formatCheckDate, undecidedExistingChecks, CANDIDATE_TEMPLATE_URL, CANDIDATE_TEMPLATE_FILE_NAME, CANDIDATE_SHEET_ACCEPT, storeSlug, selectIntakeFiles, intakeFileContentType, INTAKE_MAX_FILES, INTAKE_FILE_LIMITS_LABEL, INTAKE_FILE_ACCEPT, type IntakeCandidate, type ExistingCheck } from "@/components/manual-risk/intakeLogic";
import { buildCandidateWorkbook, XLSX_MIME } from "@/lib/candidateWorkbook";

const sb = supabase as any;
const INDEMNITY_BUCKET = "manual-risk-indemnities";

type Store = { id: string; client_name: string };
/** sheetCells holds the person's full row from an uploaded Excel list. */
type CandidateRow = IntakeCandidate & { key: string; genderExplicit: boolean; sheetCells?: string[] };

const emptyCandidate = (): CandidateRow => ({
  key: crypto.randomUUID(), id_number: "", surname: "", first_name: "",
  gender: null, date_of_birth: null, genderExplicit: false,
});

const DEMO_CANDIDATE: CandidateRow = {
  key: "demo-candidate",
  id_number: "9001015009087",
  first_name: "Thabo",
  surname: "Mokoena",
  gender: "M",
  date_of_birth: "1990-01-01",
  genderExplicit: false,
};

export default function SubmitRequest() {
  const { search } = useLocation();
  const navigate = useNavigate();

  const [stores, setStores] = useState<Store[]>([]);
  const [accountSearch, setAccountSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [addAccountOpen, setAddAccountOpen] = useState(false);
  const [canAddAccount, setCanAddAccount] = useState(false);
  useEffect(() => {
    void (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
      setCanAddAccount((data ?? []).some((r) => r.role === "client_facing" || r.role === "master_admin"));
    })();
  }, []);
  const [storeChosen, setStoreChosen] = useState<string>("");
  const [storesLoading, setStoresLoading] = useState(true);
  const [storesError, setStoresError] = useState<string | null>(null);

  const [step, setStep] = useState(1);
  const [submitter, setSubmitter] = useState({ first_name: "", surname: "", email: "", phone: "" });
  const [saveToBook, setSaveToBook] = useState(true);
  const [lookupDone, setLookupDone] = useState(false);

  const [mode, setMode] = useState<"single" | "batch" | null>(null);
  const [batchRows, setBatchRows] = useState<CandidateRow[]>([]);
  const [consent, setConsent] = useState(false);
  // Signed forms uploaded now, or digital consents the candidates were asked to complete.
  const [consentMethod, setConsentMethod] = useState<ConsentMethod | null>(null);
  // Requests are made from the portal only.
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [fileWarnings, setFileWarnings] = useState<{ name: string; reason: string }[]>([]);
  const [candidateSheet, setCandidateSheet] = useState<{ file: File; candidates: IntakeCandidate[] } | null>(null);
  // People on this request who already have a check on record, and the ones the submitter chose to check again.
  const [serverChecks, setServerChecks] = useState<Record<string, ExistingCheck>>({});
  const [resubmitConfirmed, setResubmitConfirmed] = useState<string[]>([]);
  const [sheetLoading, setSheetLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [result, setResult] = useState<{ order_number: string } | null>(null);
  const [finished, setFinished] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [promptDismissed, setPromptDismissed] = useState(false);
  const [guideStep, setGuideStep] = useState<SubmissionGuideStep | null>(null);
  const [guideDemoAction, setGuideDemoAction] = useState<SubmissionDemoAction | null>(null);

  // Load the directory of loaded stores once.
  useEffect(() => {
    (async () => {
      try {
        // Preselect via ?store=<slug> or ?client=<uuid>
        const params = new URLSearchParams(search);
        const storeParam = (params.get("store") ?? "").toLowerCase();
        const clientParam = params.get("client") ?? "";
        const body: Record<string, string> = { action: "directory" };
        if (storeParam) body.store = storeParam;
        if (/^[0-9a-f-]{36}$/i.test(clientParam)) body.client = clientParam;
        const { data, error } = await supabase.functions.invoke("intake-public", { body });
        if (error) throw error;
        const list: Store[] = (data?.clients ?? []).filter((s: Store) => isSubmissionAccount(s.client_name));
        setStores(list);
        if (data?.requires_sign_in) { setNeedsSignIn(true); return; }
        const match = list.find((s) => s.id === clientParam)
          ?? list.find((s) => storeSlug(s.client_name) === storeParam);
        if (match) setStoreChosen(match.id);
        else if (storeParam || clientParam) {
          setStoresError("The store link you followed is not available — choose the store from the list below.");
        }
      } catch (e) {
        setStoresError("Could not load the store list. Please check your connection and try again.");
      } finally {
        setStoresLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Address book autofill: exact email match returns the saved name only.
  useEffect(() => {
    const email = submitter.email.trim().toLowerCase();
    if (!email || lookupDone || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
    const timer = setTimeout(async () => {
      try {
        const { data } = await supabase.functions.invoke("intake-public", { body: { action: "contact_lookup", email } });
        if (data?.known && data?.name && !submitter.first_name && !submitter.surname) {
          const parts = String(data.name).trim().split(/\s+/);
          const first = parts.shift() ?? "";
          const rest = parts.join(" ");
          setSubmitter((s) => ({ ...s, first_name: s.first_name || first, surname: s.surname || rest }));
        }
        setLookupDone(true);
      } catch { /* autofill is best-effort */ }
    }, 600);
    return () => clearTimeout(timer);
  }, [submitter.email, lookupDone, submitter.first_name, submitter.surname]);

  const lookupIds = useMemo(() => [...new Set(batchRows.map((r) => idKey(r.id_number)).filter((id) => /^[A-Z0-9]{6,30}$/.test(id)))].sort().join(","), [batchRows]);
  const [settledIds, setSettledIds] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSettledIds(lookupIds), 500);
    return () => clearTimeout(timer);
  }, [lookupIds]);
  const { data: lookedUpChecks } = useQuery({
    queryKey: ["intake-existing-checks", settledIds],
    enabled: !!settledIds && step === 4,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("intake-public", {
        body: { action: "existing_checks", id_numbers: settledIds.split(",") },
      });
      if (error) throw error;
      return (data?.checks ?? []) as ExistingCheck[];
    },
  });
  const existingChecks = useMemo(() => {
    const map: Record<string, ExistingCheck> = { ...serverChecks };
    for (const c of lookedUpChecks ?? []) map[idKey(c.id_number)] = c;
    return map;
  }, [lookedUpChecks, serverChecks]);
  const sheetLocked = !!candidateSheet;

  const removeCandidate = (key: string) => {
    const remaining = batchRows.filter((r) => r.key !== key);
    if (remaining.length) { setBatchRows(remaining); return; }
    // Nobody left: start over with a blank candidate and no Excel list.
    setBatchRows([emptyCandidate()]);
    setCandidateSheet(null);
  };

  const updateCandidate = (key: string, patch: Partial<CandidateRow>) => {
    setBatchRows((rows) => rows.map((r) => {
      if (r.key !== key) return r;
      const next = { ...r, ...patch };
      // 13-digit SA ID auto-fills gender + DOB unless the user picked them explicitly.
      if (patch.id_number !== undefined && !r.genderExplicit) {
        const parsed = parseSaId(patch.id_number);
        next.gender = parsed?.gender ?? null;
        next.date_of_birth = parsed?.date_of_birth ?? null;
      }
      return next;
    }));
  };

  const singleRow = batchRows[0];
  const setSingle = (patch: Partial<CandidateRow>) => {
    if (!singleRow) { setBatchRows([emptyCandidate()]); return; }
    updateCandidate(singleRow.key, patch);
  };

  const onFilesChosen = (list: FileList | null) => {
    if (!list) return;
    const { files: next, rejected } = selectIntakeFiles(files, Array.from(list));
    setFiles(next);
    setFileWarnings(rejected);
    if (rejected.length) {
      toast.error(`${rejected.length} file${rejected.length === 1 ? " was" : "s were"} not attached. See the list under Documents.`);
    }
  };

  const onCandidateSheetChosen = async (file?: File) => {
    if (!file) return;
    if (!/\.xlsx?$/i.test(file.name)) { toast.error("Upload an Excel file (.xls or .xlsx)"); return; }
    if (file.size > 10 * 1024 * 1024) { toast.error("The Excel list must be no larger than 10 MB"); return; }
    setSheetLoading(true);
    try {
      const XLSX = await import("xlsx");
      const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: false });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: "", raw: true });
      const parsedRows = parseCandidateSheetRows(rows);
      const parsed = parsedRows.map((r) => r.candidate);
      if (!parsed.length) throw new Error("No candidates found. Keep the headings on row 2 and enter candidates from row 3.");
      if (parsed.length > 200) throw new Error("A batch can contain up to 200 candidates.");
      const populatedRows = rows.slice(2).filter((r) => r.slice(0, 5).some((v) => String(v ?? "").trim()));
      if (populatedRows.length !== parsed.length) throw new Error("Some candidate rows are incomplete. Every candidate needs an ID number, surname and first name. Correct the file and upload it again.");
      const loaded: CandidateRow[] = parsedRows.map((r) => ({ ...r.candidate, key: crypto.randomUUID(), genderExplicit: !!r.candidate.gender, sheetCells: r.cells }));
      // Uploaded details cannot be changed on screen, so anything wrong must be fixed in the file.
      loaded.forEach((c, i) => {
        const problem = validateCandidate(c);
        if (problem) throw new Error(`Row ${i + 3}: ${problem}. Correct the file and upload it again.`);
      });
      setBatchRows(loaded);
      setCandidateSheet({ file, candidates: parsed });
      toast.success(`${parsed.length} candidate(s) loaded from Excel`);
    } catch (e) { toast.error((e as Error).message || "Could not read the Excel file"); }
    finally { setSheetLoading(false); }
  };

  const validateCandidate = (c: CandidateRow) => {
    const id = c.id_number.trim();
    if (!id) return "Every candidate needs an ID number";
    const isSa = /^\d{13}$/.test(id);
    const isPassport = /^[A-Za-z0-9]{6,30}$/.test(id);
    if (!isSa && !isPassport) return `"${id}" is not a valid ID or passport number`;
    if (isSa && !parseSaId(id)) return `"${id}" is not a valid 13-digit ID number`;
    if (!c.first_name.trim()) return "Every candidate needs a first name";
    if (!c.surname.trim()) return "Every candidate needs a surname";
    if (isSa) return null;
    if (!["M", "F"].includes(c.gender ?? "")) return `Select a gender for ${c.first_name} ${c.surname}`;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.date_of_birth ?? "")) return `Select a date of birth for ${c.first_name} ${c.surname}`;
    return null;
  };

  const canContinueStep2 = submitter.first_name.trim().length > 0
    && submitter.surname.trim().length > 0
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(submitter.email.trim());

  const startSubmission = (chosenMode: "single" | "batch") => {
    setMode(chosenMode);
    if (chosenMode !== mode) setBatchRows([emptyCandidate()]);
    setStep(2);
  };

  const submitRequest = async () => {
    if (!storeChosen) { toast.error("Select the store first"); return; }
    if (!consent) { toast.error("Please confirm you have the required consent before submitting"); return; }
    const consentProblem = consentUploadProblem(consentMethod, files.length);
    if (consentProblem) { toast.error(consentProblem); return; }
    const candidates = batchRows.filter((c) => c.id_number.trim() || c.first_name.trim() || c.surname.trim());
    if (!candidates.length) { toast.error("Add at least one candidate"); return; }
    for (const c of candidates) {
      const err = validateCandidate(c);
      if (err) { toast.error(err); return; }
    }
    const undecided = undecidedExistingChecks(candidates, existingChecks, resubmitConfirmed);
    if (undecided.length) {
      toast.error(`${undecided[0].first_name} ${undecided[0].surname} already has a risk assessment on record. Confirm the resubmission or remove this person.`);
      return;
    }
    setSubmitting(true);
    try {
      const paths: string[] = [];
      for (const f of files) {
        const { data: up, error: upUrlErr } = await supabase.functions.invoke("intake-public", {
          body: { action: "upload_url", file_name: f.name },
        });
        if (upUrlErr || !up?.path || !up?.token) throw new Error(`"${f.name}" could not be uploaded: ${up?.error || "please try again"}`);
        const path = up.path as string;
        const { error: upErr } = await sb.storage.from(INDEMNITY_BUCKET).uploadToSignedUrl(path, up.token, f, {
          contentType: intakeFileContentType(f.name) || f.type || "application/pdf",
        });
        if (upErr) throw new Error(`"${f.name}" could not be uploaded: ${upErr.message}`);
        paths.push(path);
      }
      let sheetMeta: { name: string; path: string } | undefined;
      if (mode === "batch" && candidateSheet) {
        // When people were removed, the saved list is rewritten so it names only those submitted.
        const removed = candidates.length !== candidateSheet.candidates.length;
        const f: { name: string; body: Blob } = removed
          ? { name: `${candidateSheet.file.name.replace(/\.xlsx?$/i, "")}.xlsx`, body: await buildCandidateWorkbook(candidates.map((c) => c.sheetCells ?? [])) }
          : { name: candidateSheet.file.name, body: candidateSheet.file };
        const { data: up, error: upUrlErr } = await supabase.functions.invoke("intake-public", {
          body: { action: "upload_url", file_name: f.name, purpose: "candidate_sheet" },
        });
        if (upUrlErr || !up?.path || !up?.token) throw new Error("Could not prepare the Excel list upload");
        const { error: upErr } = await sb.storage.from(INDEMNITY_BUCKET).uploadToSignedUrl(up.path, up.token, f.body, {
          contentType: /\.xlsx$/i.test(f.name) ? XLSX_MIME : "application/vnd.ms-excel",
        });
        if (upErr) throw new Error(`Excel list could not be uploaded: ${upErr.message}`);
        sheetMeta = { name: f.name, path: up.path };
      }
      const { data, error } = await supabase.functions.invoke("intake-public", {
        body: {
          action: "submit",
          client_id: storeChosen,
          submission_type: mode === "batch" ? "batch" : "single",
          submitter: {
            first_name: submitter.first_name.trim(),
            surname: submitter.surname.trim(),
            email: submitter.email.trim(),
            phone: submitter.phone.trim(),
            save_to_address_book: saveToBook,
          },
          candidates: candidates.map((c) => ({
            id_number: c.id_number.trim(),
            surname: c.surname.trim(),
            first_name: c.first_name.trim(),
            gender: c.gender ?? null,
            date_of_birth: c.date_of_birth ?? null,
          })),
          indemnity_paths: paths,
          consent_method: consentMethod,
          resubmission_confirmed_ids: resubmitConfirmed,
          candidate_sheet: sheetMeta,
          notes: "",
        },
      });
      if (error) throw error;
      if (data?.existing_checks?.length) {
        setServerChecks((prev) => ({ ...prev, ...Object.fromEntries((data.existing_checks as ExistingCheck[]).map((c) => [idKey(c.id_number), c])) }));
      }
      if (data?.requires_sign_in) setNeedsSignIn(true);
      if (data?.error) throw new Error(data.error);
      setResult({ order_number: data.order_number });
      setStep(5);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const resetForAnother = () => {
    setMode(null);
    setBatchRows([]);
    setConsent(false); setConsentMethod(null);
    setFiles([]); setFileWarnings([]); setCandidateSheet(null);
    setServerChecks({}); setResubmitConfirmed([]);
    setResult(null);
    setLookupDone(false);
    setStep(1);
  };

  const stepTitles = ["Submission", "Store", "Your details", "Candidates", "Done"];
  const chosenStore = useMemo(() => stores.find((s) => s.id === storeChosen), [stores, storeChosen]);

  const flagProps = (row: CandidateRow) => {
    const key = idKey(row.id_number);
    return {
      existing: existingChecks[key],
      resubmit: resubmitConfirmed.some((id) => idKey(id) === key),
      onResubmit: (confirm: boolean) => setResubmitConfirmed((ids) => [...ids.filter((id) => idKey(id) !== key), ...(confirm ? [key] : [])]),
    };
  };

  const isGuiding = guideOpen && !!guideStep;
  const activeTarget = isGuiding ? guideStep.target : null;
  const displayStep = isGuiding ? guideStep.formStep : step;
  const displayMode = isGuiding && guideStep.formStep === 4 ? "single" : mode;
  const displaySingleRow = isGuiding && guideStep.formStep === 4 ? (singleRow ?? DEMO_CANDIDATE) : singleRow;
  const displayResult = isGuiding && guideStep.formStep === 5
    ? (result ?? { order_number: buildOrderNumberBase(chosenStore?.client_name ?? "Sample Store") })
    : result;

  const exitGuideToStart = () => {
    setGuideOpen(false);
    setGuideStep(null);
    setGuideDemoAction(null);
    setStep(1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const startGuide = () => {
    setPromptDismissed(true);
    setGuideOpen(true);
  };

  // Signed-in portal users can always return, even when the installed app omits a referrer.
  const canClose = canAddAccount || (typeof document !== "undefined" && document.referrer.startsWith(window.location.origin));
  const closeToDashboard = () => {
    navigate("/admin/manual-risk-assessments");
  };

  if (needsSignIn) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center px-4 text-center">
        <img src={preApplicheckLogo} alt="PreAppliCheck" className="h-24 mb-8" />
        <h1 className="text-2xl font-bold mb-2">Sign in to submit a request</h1>
        <p className="text-muted-foreground max-w-md">
          Background screening requests are now submitted from inside the portal. Sign in, then choose
          “Open submission page” on your dashboard.
        </p>
        <Button asChild className="mt-8 min-h-[44px] bg-red-600 hover:bg-red-700">
          <Link to="/admin/login">Sign in to the portal</Link>
        </Button>
      </div>
    );
  }

  if (finished) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center px-4">
        <img src={preApplicheckLogo} alt="PreAppliCheck" className="h-24 mb-8" />
        <h1 className="text-2xl font-bold mb-2">Thank you</h1>
        <p className="text-muted-foreground text-center max-w-md">
          All requests have been received. You can close this window now — a confirmation email has been sent to you.
        </p>
        {canClose && (
          <Button className="mt-8 min-h-[44px]" onClick={closeToDashboard}>Close</Button>
        )}
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-white flex flex-col ${guideOpen ? "pb-24" : ""}`}>
      {/* Header */}
      <header data-guide-target="header" className={`border-b bg-white ${activeTarget === "header" ? "guide-spotlight" : ""}`}>
        <div className="max-w-3xl mx-auto px-4 pt-3 flex items-center justify-between gap-2">
          {canClose ? (
            <Button variant="outline" className="min-h-11" onClick={closeToDashboard}>
              <ChevronLeft className="h-4 w-4 mr-1" /> Back to dashboard
            </Button>
          ) : <span />}
          <Button
            type="button"
            variant={guideOpen ? "default" : "outline"}
            className="min-h-11 gap-1.5"
            onClick={() => (guideOpen ? exitGuideToStart() : startGuide())}
          >
            <Volume2 className="h-4 w-4" />
            {guideOpen ? "Stop guide" : "Audio guide"}
          </Button>
        </div>
        <div className="max-w-3xl mx-auto px-4 py-4 flex flex-col items-center gap-2">
          <img src={preApplicheckLogo} alt="PreAppliCheck" className="h-16 sm:h-20" />
          <p className="text-sm text-muted-foreground text-center">Background screening requests — Vetting driven by Intelligence</p>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6">
        {!guideOpen && !promptDismissed && step === 1 && (
          <div
            role="region"
            aria-label="Audio walkthrough prompt"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Volume2 className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">First time submitting a check?</p>
                <p className="text-xs text-muted-foreground">Listen to the 1-minute guided walkthrough with step-by-step highlights.</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" size="sm" className="min-h-10 gap-1.5" onClick={startGuide}>
                <Play className="h-3.5 w-3.5" /> Play guide
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Dismiss audio prompt"
                className="h-10 w-10 text-muted-foreground"
                onClick={() => setPromptDismissed(true)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {/* Stepper */}
        <ol className="flex items-center justify-center gap-2 mb-8 text-sm">
          {stepTitles.map((t, i) => (
            <li key={t} className={`flex items-center gap-2 ${i + 1 === displayStep ? "font-semibold" : "text-muted-foreground"}`}>
              <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full border text-xs ${i + 1 < displayStep ? "bg-emerald-600 text-white border-emerald-600" : i + 1 === displayStep ? "border-red-600 text-red-600" : "border-muted"}`}>
                {i + 1 < displayStep ? "✓" : i + 1}
              </span>
              <span className="hidden sm:inline">{t}</span>
              {i < stepTitles.length - 1 && <ChevronRight className="h-4 w-4 text-muted-foreground" />}
            </li>
          ))}
        </ol>

                    {displayStep === 1 && (
              <Card data-guide-target="submission-type" className={activeTarget === "submission-type" ? "guide-spotlight" : ""}>
                <CardContent className="pt-6 space-y-4 text-center">
                  <h2 className="text-lg font-semibold">How many candidates?</h2>
                  <p className="text-sm text-muted-foreground">Choose one candidate, or several in one request.</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Button
                      variant="outline"
                      data-guide-target="single-submission"
                      onClick={() => startSubmission("single")}
                      className={`min-h-[104px] h-auto flex-col gap-1 whitespace-normal border-2 px-4 py-4 ${activeTarget === "single-submission" ? "guide-spotlight-button" : ""} ${guideDemoAction === "click-single" ? "guide-demo-click" : ""}`}
                    >
                      <Users className="h-6 w-6 mx-auto mb-1 text-primary" />
                      <span className="font-medium text-sm">Single submission</span>
                      <p className="text-xs text-muted-foreground mt-1">One candidate</p>
                    </Button>
                    <Button variant="outline" onClick={() => startSubmission("batch")}
                      className="min-h-[104px] h-auto flex-col gap-1 whitespace-normal border-2 px-4 py-4">
                      <Users className="h-6 w-6 mx-auto mb-1 text-primary" />
                      <span className="font-medium text-sm">Batch submission</span>
                      <p className="text-xs text-muted-foreground mt-1">More than one candidate</p>
                    </Button>
                  </div>

                </CardContent>
              </Card>
            )}

        {/* Step 2: store */}
        {displayStep === 2 && (
          <Card data-guide-target="store-selection" className={activeTarget === "store-selection" ? "guide-spotlight" : ""}>
            <CardContent className="pt-6 space-y-5">
              <div>
                <h2 className="text-lg font-semibold mb-1">Which store is this submission for?</h2>
                <p className="text-sm text-muted-foreground">
                  The request will be allocated to the account you choose below — please select it carefully, as the
                  results are billed to that account.
                </p>
              </div>
              {storesError && <p className="text-sm text-red-600">{storesError}</p>}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => setSearchOpen((value) => !value)}><Search className="mr-2 h-4 w-4" />Search accounts</Button>
                {canAddAccount && <Button onClick={() => setAddAccountOpen(true)}><Plus className="mr-2 h-4 w-4" />Add account</Button>}
              </div>
              {searchOpen && <Input autoFocus aria-label="Search accounts" placeholder="Search account name" className="min-h-11 text-base" value={accountSearch} onChange={(e) => setAccountSearch(e.target.value)} />}
              {storesLoading ? (
                <div className="flex items-center justify-center py-8 text-muted-foreground">
                  <Loader2 className="h-5 w-5 mr-2 animate-spin" /> Loading stores…
                </div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {stores.filter((s) => s.client_name.toLowerCase().includes(accountSearch.trim().toLowerCase())).map((s) => (
                    <Button variant="outline"
                      key={s.id}
                      onClick={() => { setStoreChosen(s.id); setStep(3); }}
                      className={`min-h-11 h-auto justify-start whitespace-normal px-4 py-3 text-left ${storeChosen === s.id ? "border-primary bg-accent font-medium" : ""}`}
                    >
                      {s.client_name}
                    </Button>
                  ))}
                  {stores.length === 0 && <p className="text-sm text-muted-foreground">No stores are currently loaded.</p>}
                  {stores.length > 0 && !stores.some((s) => s.client_name.toLowerCase().includes(accountSearch.trim().toLowerCase())) && <p className="text-sm text-muted-foreground">No accounts match your search.</p>}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Button variant="outline" onClick={() => setStep(1)}><ChevronLeft className="h-4 w-4 mr-1" /> Back</Button>
                {storeChosen && <Button onClick={() => setStep(3)}>Continue <ChevronRight className="h-4 w-4 ml-1" /></Button>}
              </div>
            </CardContent>
          </Card>
        )}

        <AddAccountDialog open={addAccountOpen} onOpenChange={setAddAccountOpen} onCreated={(account) => {
          setStores((list) => [...list, account].sort((a, b) => a.client_name.localeCompare(b.client_name)));
          setStoreChosen(account.id); setAccountSearch(""); setStep(3);
        }} />
        {/* Step 3: submitter */}
        {displayStep === 3 && (
          <Card data-guide-target="submitter-details" className={activeTarget === "submitter-details" ? "guide-spotlight" : ""}>
            <CardContent className="pt-6 space-y-4">
              <div>
                <h2 className="text-lg font-semibold mb-1">Your details</h2>
                <p className="text-sm text-muted-foreground">We use these to confirm your submission and keep you updated on the order.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="sr-first">First name</Label>
                  <Input id="sr-first" className="min-h-[44px] text-base" value={submitter.first_name}
                    onChange={(e) => setSubmitter({ ...submitter, first_name: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sr-last">Surname</Label>
                  <Input id="sr-last" className="min-h-[44px] text-base" value={submitter.surname}
                    onChange={(e) => setSubmitter({ ...submitter, surname: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sr-email">Email address</Label>
                  <Input id="sr-email" type="email" inputMode="email" autoComplete="email" className="min-h-[44px] text-base" value={submitter.email}
                    onChange={(e) => { setSubmitter({ ...submitter, email: e.target.value }); setLookupDone(false); }} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sr-phone">Contact number <span className="text-muted-foreground font-normal">(optional)</span></Label>
                  <Input id="sr-phone" type="tel" inputMode="tel" className="min-h-[44px] text-base" value={submitter.phone}
                    onChange={(e) => setSubmitter({ ...submitter, phone: e.target.value })} />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={saveToBook} onCheckedChange={(v) => setSaveToBook(!!v)} />
                Save my details so I don't have to type them next time
              </label>
              <div className="flex items-center justify-between pt-2">
                <Button variant="outline" onClick={() => setStep(2)}><ChevronLeft className="h-4 w-4 mr-1" /> Back</Button>
                <Button disabled={!canContinueStep2} onClick={() => setStep(4)}>
                  Continue <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 4: candidates */}
        {displayStep === 4 && (
          <div className="space-y-4">


            {displayMode === "single" && displaySingleRow && (
              <CandidateCard
                title="Candidate details"
                row={displaySingleRow}
                highlighted={activeTarget === "candidate-details"}
                onChange={(patch) => setSingle(patch)}
                onGenderPick={(g) => {
                  if (!displaySingleRow) return;
                  updateCandidate(displaySingleRow.key, { gender: g, genderExplicit: true });
                }}
                {...(isGuiding ? {} : flagProps(displaySingleRow))}
                onRemoveFlagged={() => setBatchRows([emptyCandidate()])}
              />
            )}

            {displayMode === "batch" && (
              <>
                <Card>
                  <CardContent className="pt-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="text-lg font-semibold">Candidates ({batchRows.length})</h2>
                      <div className="flex flex-wrap gap-2">
                        <Button type="button" variant="outline" size="sm" asChild>
                          <a href={CANDIDATE_TEMPLATE_URL} download={CANDIDATE_TEMPLATE_FILE_NAME}>Download blank Excel</a>
                        </Button>
                        <label className="inline-flex">
                          <input type="file" accept={CANDIDATE_SHEET_ACCEPT} className="hidden" onChange={(e) => {
                            void onCandidateSheetChosen(e.target.files?.[0]);
                            e.currentTarget.value = "";
                          }} />
                          <Button type="button" variant="outline" size="sm" disabled={sheetLoading} onClick={(e) => (e.currentTarget.parentElement?.querySelector("input") as HTMLInputElement)?.click()}>
                            {sheetLoading ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <FileUp className="h-4 w-4 mr-1" />} Upload Excel list
                          </Button>
                        </label>
                        {sheetLocked ? (
                          <Button type="button" variant="outline" size="sm" onClick={() => { setCandidateSheet(null); setBatchRows([emptyCandidate()]); }}>
                            <X className="h-4 w-4 mr-1" /> Remove Excel list
                          </Button>
                        ) : (
                          <Button type="button" variant="outline" size="sm" onClick={() => setBatchRows((r) => [...r, emptyCandidate()])}>
                            + Add candidate
                          </Button>
                        )}
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Download the blank Excel template, enter candidates from row 3, then upload the filled-in .xls or .xlsx file.
                      Keep the headings on row 2. Gender and date of birth fill in automatically from a 13-digit SA ID number.
                    </p>
                    {candidateSheet && (
                      <p className="text-sm" data-testid="candidate-sheet-status">
                        Loaded: <strong>{candidateSheet.file.name}</strong>. Details from the Excel list cannot be changed here — correct the file and upload it again.{" "}
                        {batchRows.length === candidateSheet.candidates.length
                          ? "The Excel file will be saved with this submission."
                          : `${candidateSheet.candidates.length - batchRows.length} candidate(s) removed. The saved Excel list will name only the ${batchRows.length} remaining.`}
                      </p>
                    )}
                  </CardContent>
                </Card>
                {batchRows.map((row, idx) => (
                  <CandidateCard
                    key={row.key}
                    title={`Candidate ${idx + 1}`}
                    row={row}
                    onChange={(patch) => updateCandidate(row.key, patch)}
                    onGenderPick={(g) => updateCandidate(row.key, { gender: g, genderExplicit: true })}
                    locked={sheetLocked}
                    {...flagProps(row)}
                    onRemoveFlagged={() => removeCandidate(row.key)}
                    onRemove={!sheetLocked && batchRows.length > 1 ? () => removeCandidate(row.key) : undefined}
                  />
                ))}
              </>
            )}

            {displayMode && (
              <div className="space-y-4">
                <Card data-guide-target="documents-upload" className={activeTarget === "documents-upload" ? "guide-spotlight" : ""}>
                  <CardContent className="pt-6 space-y-4">
                    <div>
                      <h2 className="text-lg font-semibold mb-1">Consent</h2>
                      <p className="text-sm text-muted-foreground">
                        Are you uploading signed consent forms, or have you requested digital consents? Uploads may be PDF, photo (JPG, PNG, HEIC, WEBP) or Word files, {INTAKE_FILE_LIMITS_LABEL}.
                      </p>
                    </div>
                    <RadioGroup
                      aria-label="How consent is provided"
                      value={consentMethod ?? ""}
                      onValueChange={(v) => setConsentMethod(v as ConsentMethod)}
                      className="grid gap-3 sm:grid-cols-2"
                    >
                      {([
                        ["uploaded", "I am uploading signed consent forms", "Attach the signed forms below."],
                        ["digital", "I have requested digital consents", "The candidate(s) were asked to complete the online consent. No upload is needed."],
                      ] as const).map(([value, title, hint]) => (
                        <label key={value} className={`flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border-2 p-3 text-sm ${consentMethod === value ? "border-red-600 bg-red-50/50" : "border-border"}`}>
                          <RadioGroupItem value={value} className="mt-0.5" />
                          <span><span className="font-medium">{title}</span><span className="block text-muted-foreground mt-1">{hint}</span></span>
                        </label>
                      ))}
                    </RadioGroup>
                    {consentMethod === "digital" && (
                      <p className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
                        You can submit now. The request waits for each digital consent, which links on its own when the ID number,
                        first name and surname match. If you already hold a signed form for someone, you may still attach it below.
                      </p>
                    )}
                    {consentMethod && <>
                    <label className="block">
                      <input type="file" multiple accept={INTAKE_FILE_ACCEPT} className="hidden"
                        onChange={(e) => { onFilesChosen(e.target.files); e.currentTarget.value = ""; }} />
                      <span className="inline-flex items-center justify-center min-h-[44px] rounded-md border border-dashed px-4 py-2 text-sm hover:bg-muted/50 cursor-pointer">
                        <FileUp className="h-4 w-4 mr-2" /> Choose files to upload{consentMethod === "digital" ? " (optional)" : ""}
                      </span>
                    </label>
                    <p className="text-sm text-muted-foreground" data-testid="attachment-count">
                      {files.length} of {INTAKE_MAX_FILES} files attached
                    </p>
                    </>}
                    {fileWarnings.length > 0 && (
                      <div role="alert" className="rounded-md border border-red-600 bg-red-50 p-3 text-sm text-red-800">
                        <div className="flex items-start justify-between gap-3">
                          <p className="font-semibold">
                            {fileWarnings.length} file{fileWarnings.length === 1 ? " was" : "s were"} not attached
                          </p>
                          <button type="button" className="min-w-[44px] min-h-[44px] -m-2 flex items-center justify-center"
                            onClick={() => setFileWarnings([])} aria-label="Dismiss attachment warning">
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                        <ul className="mt-1 list-disc pl-5 space-y-0.5">
                          {fileWarnings.map((w, i) => (
                            <li key={i} className="break-words">"{w.name}" {w.reason}.</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {files.length > 0 && (
                      <ul className="space-y-1">
                        {files.map((f, i) => (
                          <li key={i} className="flex items-center justify-between text-sm border rounded px-3 py-2">
                            <span className="truncate">{f.name} <span className="text-muted-foreground">({Math.round(f.size / 1024)} KB)</span></span>
                            <button className="min-w-[44px] min-h-[44px] flex items-center justify-center text-red-600"
                              onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`}>
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="pt-6 space-y-4">
                    <label
                      data-guide-target="consent-box"
                      className={`flex items-start gap-3 text-sm rounded-md p-2 -m-2 ${activeTarget === "consent-box" ? "guide-spotlight" : ""}`}
                    >
                      <Checkbox className="mt-0.5" checked={consent} onCheckedChange={(v) => setConsent(!!v)} />
                      <span>
                        I confirm that all the relevant consent has been obtained from the candidate(s) listed above to
                        request these background checks, and that the information provided is correct.
                      </span>
                    </label>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <Button variant="outline" onClick={() => setStep(3)}><ChevronLeft className="h-4 w-4 mr-1" /> Back</Button>
                      <Button
                        data-guide-target="submit-button"
                        className={`bg-red-600 hover:bg-red-700 min-h-[44px] ${activeTarget === "submit-button" ? "guide-spotlight-button" : ""} ${guideDemoAction === "click-submit" ? "guide-demo-click" : ""}`}
                        disabled={submitting}
                        onClick={() => void submitRequest()}
                      >
                        {submitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                        {submitting ? "Submitting…" : "Submit request"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        )}

        {/* Step 5: success */}
        {displayStep === 5 && displayResult && (
          <Card data-guide-target="confirmation-card" className={activeTarget === "confirmation-card" ? "guide-spotlight" : ""}>
            <CardContent className="pt-8 pb-8 text-center space-y-4">
              <CheckCircle2 className="h-14 w-14 mx-auto text-emerald-600" />
              <h2 className="text-xl font-bold">Request submitted</h2>
              <p className="text-sm text-muted-foreground">Your order number for {chosenStore?.client_name} is:</p>
              <p className="text-2xl font-mono font-bold text-red-600 break-words">{displayResult.order_number}</p>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                A confirmation email has been sent to <strong>{submitter.email || "your.email@store.co.za"}</strong>. You will receive another
                email when the order is processed, and the report follows once the checks are complete.
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Button onClick={resetForAnother}>Submit another request</Button>
                {canClose && <Button variant="outline" onClick={closeToDashboard}>Close</Button>}
                <Button variant="outline" onClick={() => setFinished(true)}>No, I'm done</Button>
              </div>
            </CardContent>
          </Card>
        )}
      </main>

      <footer className="border-t py-4">
        <p className="text-center text-xs text-muted-foreground px-4">
          PreAppliCheck — a division of True Lie Detectors &amp; Vetting · We process personal information in accordance
          with the Protection of Personal Information Act (POPIA) ·{" "}
          <a href="/privacy-policy" className="underline">Privacy Policy</a>
        </p>
      </footer>

      <SubmissionAudioGuide
        open={guideOpen}
        onClose={exitGuideToStart}
        onComplete={exitGuideToStart}
        onActiveStepChange={setGuideStep}
        onDemoActionChange={setGuideDemoAction}
      />
    </div>
  );
}

function CandidateCard({ title, row, highlighted, locked, existing, resubmit, onResubmit, onRemoveFlagged, onChange, onGenderPick, onRemove }: {
  title: string;
  row: CandidateRow;
  highlighted?: boolean;
  /** Details came from an uploaded Excel list and cannot be changed here. */
  locked?: boolean;
  /** An earlier check or waiting request for the same ID number. */
  existing?: ExistingCheck;
  resubmit?: boolean;
  onResubmit?: (confirm: boolean) => void;
  onRemoveFlagged?: () => void;
  onChange: (patch: Partial<CandidateRow>) => void;
  onGenderPick: (g: "M" | "F") => void;
  onRemove?: () => void;
}) {
  const parsedId = parseSaId(row.id_number);
  const fromId = !!parsedId && !row.genderExplicit;
  return (
    <Card data-guide-target="candidate-details" className={highlighted ? "guide-spotlight" : ""}>
      <CardContent className="pt-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm">{title}{locked && <span className="ml-2 font-normal text-xs text-muted-foreground">From Excel list — not editable</span>}</h3>
          {onRemove && (
            <button onClick={onRemove} className="min-w-[44px] min-h-[44px] flex items-center justify-center text-red-600" aria-label="Remove candidate">
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
        {existing && (
          <div role="alert" data-testid="existing-check" className={`rounded-md border p-3 text-sm ${resubmit ? "border-emerald-600 bg-emerald-50 text-emerald-900" : "border-amber-500 bg-amber-50 text-amber-900"}`}>
            <p className="flex items-start gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              {existing.pending ? "A request for this person is already waiting to be processed." : "A risk assessment is already on record for this person."}
            </p>
            <p className="mt-1 break-words">
              Reference: <strong>{existing.order_number}</strong> · Submitted:{" "}
              <strong>{existing.submitted_at ? `${formatCheckDate(existing.submitted_at)} (${describeCheckAge(existing.submitted_at)})` : "date not recorded"}</strong>
            </p>
            {resubmit ? (
              <p className="mt-2 flex flex-wrap items-center gap-2">
                <span className="font-semibold">Resubmission confirmed — this person will be checked again.</span>
                <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => onResubmit?.(false)}>Undo</Button>
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                <Button type="button" size="sm" className="min-h-11" onClick={() => onResubmit?.(true)}>Confirm resubmission</Button>
                <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={onRemoveFlagged}>Remove from this submission</Button>
              </div>
            )}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`c-id-${row.key}`}>ID number</Label>
            <Input id={`c-id-${row.key}`} className="min-h-[44px] text-base" inputMode="numeric" disabled={locked} value={row.id_number}
              onChange={(e) => onChange({ id_number: e.target.value.trim() })} />
            {parsedId && (
              <p className="text-xs text-muted-foreground">
                {parsedId.gender === "M" ? "Male" : "Female"} · {parsedId.date_of_birth} (from ID)
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`c-first-${row.key}`}>First name</Label>
            <Input id={`c-first-${row.key}`} className="min-h-[44px] text-base" disabled={locked} value={row.first_name}
              onChange={(e) => onChange({ first_name: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`c-last-${row.key}`}>Surname</Label>
            <Input id={`c-last-${row.key}`} className="min-h-[44px] text-base" disabled={locked} value={row.surname}
              onChange={(e) => onChange({ surname: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Gender {fromId && !locked && <span className="text-xs text-muted-foreground font-normal">(auto-filled — tap to change)</span>}</Label>
            <div className="flex gap-2">
              {(["M", "F"] as const).map((g) => (
                <button key={g} type="button" disabled={locked} onClick={() => onGenderPick(g)}
                  className={`min-h-[44px] flex-1 rounded-md border text-sm transition-colors ${row.gender === g ? "border-red-600 bg-red-50 font-semibold" : "hover:bg-muted/50"}`}>
                  {g === "M" ? "Male" : "Female"}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor={`c-dob-${row.key}`}>Date of birth</Label>
            <Input id={`c-dob-${row.key}`} type="date" className="min-h-[44px] text-base" disabled={locked} value={row.date_of_birth ?? ""}
              onChange={(e) => onChange({ date_of_birth: e.target.value || null })} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
