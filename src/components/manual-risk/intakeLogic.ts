// Pure helpers shared by the public /submit-request page, the admin Intake
// Requests tab and the intake edge function behaviour tests.

export type IntakeCandidate = {
  id_number: string;
  surname: string;
  first_name: string;
  gender?: string | null;
  date_of_birth?: string | null;
};

const MONTHS = ["January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"];

/** "CC Watercrest 22 October 2026" (Johannesburg date) — matches the live order numbering. */
export function buildOrderNumberBase(clientName: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Johannesburg", day: "numeric", month: "numeric", year: "numeric",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const store = clientName.replace(/^cash\s+crusaders\s+/i, "").trim() || clientName.trim();
  return `CC ${store} ${get("day")} ${MONTHS[Number(get("month")) - 1]} ${get("year")}`;
}

/** Duplicate orders on the same store/day get an incrementing "(n) " prefix. */
export function orderNumberWithSuffix(base: string, n: number): string {
  return `(${n}) ${base}`;
}

/** Derive gender (M/F) and YYYY-MM-DD DOB from a 13-digit SA ID number. */
export function parseSaId(idNumber: string): { gender: "M" | "F"; date_of_birth: string } | null {
  const id = (idNumber ?? "").trim();
  if (!/^\d{13}$/.test(id)) return null;
  const yy = Number(id.slice(0, 2));
  const mm = Number(id.slice(2, 4));
  const dd = Number(id.slice(4, 6));
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  const currentYY = new Date().getFullYear() % 100;
  const century = yy > currentYY ? 1900 : 2000;
  const gender = Number(id.slice(6, 10)) >= 5000 ? "M" : "F";
  return { gender, date_of_birth: `${century + yy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}` };
}

/** Normalise gender input (MALE/FEMALE/Male/m/f) to the M/F codes used by the supplier template. */
export function normalizeGender(input?: string | null): "M" | "F" | null {
  const v = (input ?? "").trim().toLowerCase();
  if (["m", "male"].includes(v)) return "M";
  if (["f", "female"].includes(v)) return "F";
  return null;
}

/** The exact 18-column CSI supplier template headers (row 2 of their workbook). */
export const CSI_HEADERS = [
  "ID Number (Required)",
  "Surname (Required)",
  "First Name (Required)",
  "Gender (M/F/U)",
  "Date of Birth \nYYYY-MM-DD",
  "Qualification Name",
  "Institution Name",
  "Date Obtained",
  "Student Number",
  "Certificate Number",
  "Exam Number",
  "Race Group - African, Asian, Coloured, Indian, White,NA",
  "Mobile Number",
  "Email Address",
  "Province",
  "Highest Qualification",
  "Current Employer",
  "Drivers License Number",
] as const;

export const CSI_INSTRUCTION = "Note: please do not add rows or columns to this spreadsheet, the headings must appear on row 2 and all candidates to follow from row 3.";
export const CSI_QUALIFICATION_NOTE = "Qualification information only applies to Matric and Local Qualification verifications.";
export const CSI_SOCIAL_NOTE = "The below columns apply only to Social Media checks";
export const CSI_LICENSE_NOTE = "This column applies to Drivers License verifications";

/** Build the data rows for the CSI template (columns 6-18 stay empty for standard IDV + Risk). */
export function buildCsiRows(candidates: IntakeCandidate[]): string[][] {
  return candidates.map((c) => [
    (c.id_number ?? "").trim(),
    (c.surname ?? "").trim(),
    (c.first_name ?? "").trim(),
    normalizeGender(c.gender) ?? "U",
    (c.date_of_birth ?? "").trim(),
    "", "", "", "", "", "", "", "", "", "", "", "", "",
  ]);
}

/** Tolerant CSV/TSV batch parser: accepts id, surname, first name, gender, dob columns. */
export function parseBatchCsv(text: string): IntakeCandidate[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const rows = lines.map((l) => {
    const sep = l.includes("\t") ? "\t" : l.includes(";") && !l.includes(",") ? ";" : ",";
    return l.split(sep).map((c) => c.replace(/^"|"$/g, "").trim());
  });
  const headerish = (cells: string[]) => {
    const joined = cells.join(" ").toLowerCase();
    return /surname/.test(joined) && /(first|name)/.test(joined);
  };
  const startIdx = headerish(rows[0]) ? 1 : 0;
  const out: IntakeCandidate[] = [];
  for (const cells of rows.slice(startIdx)) {
    if (cells.length < 3) continue;
    const [idNumber, surname, firstName, gender, dob] = cells;
    if (!idNumber || !surname || !firstName) continue;
    const parsedId = parseSaId(idNumber);
    out.push({
      id_number: idNumber,
      surname,
      first_name: firstName,
      gender: normalizeGender(gender) ?? parsedId?.gender ?? null,
      date_of_birth: /^\d{4}-\d{2}-\d{2}$/.test(dob ?? "") ? dob : parsedId?.date_of_birth ?? null,
    });
  }
  return out;
}

/** URL slug for store-specific share links (?store=watercrest). */
export function storeSlug(clientName: string): string {
  return (clientName ?? "")
    .toLowerCase()
    .replace(/^cash\s+crusaders\s+/, "")
    .replace(/[^a-z0-9]+/g, "");
}

/** Use the account ID rather than a name slug so renames and duplicate names don't break links. */
export function buildStoreSubmissionLink(origin: string, clientId: string): string {
  const link = new URL("/submit-request", origin);
  link.searchParams.set("client", clientId);
  return link.href;
}

/* ── Submission attachments ───────────────────────────────────────────── */

/** Largest single attachment a submission accepts. The limit is per file, not per submission. */
export const INTAKE_MAX_FILE_BYTES = 10 * 1024 * 1024;
/** Most attachments one submission accepts; matches the server's limit on document paths. */
export const INTAKE_MAX_FILES = 20;
/** Shown under the Documents heading so the limits are known before choosing files. */
export const INTAKE_FILE_LIMITS_LABEL = "up to 10 MB per file, max 20 files";
/** File picker filter; matches the extensions the server accepts. */
export const INTAKE_FILE_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,.heic,.doc,.docx";

const INTAKE_FILE_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

type IntakeFileLike = { name: string; size: number };

/** Content type for an attachment, taken from its extension because phones often send HEIC with no type. */
export function intakeFileContentType(fileName: string): string | null {
  const ext = (fileName ?? "").toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "";
  return INTAKE_FILE_TYPES[ext] ?? null;
}

/**
 * Decides which newly chosen files join the attachment list. Nothing is dropped
 * silently: every file left out comes back with the reason to show the user.
 */
export function selectIntakeFiles<T extends IntakeFileLike>(existing: T[], incoming: T[]): {
  files: T[];
  rejected: { name: string; reason: string }[];
} {
  const files = [...existing];
  const rejected: { name: string; reason: string }[] = [];
  for (const f of incoming) {
    if (!intakeFileContentType(f.name)) {
      rejected.push({ name: f.name, reason: "is not a PDF, photo (JPG, PNG, HEIC, WEBP) or Word document" });
    } else if (f.size > INTAKE_MAX_FILE_BYTES) {
      rejected.push({ name: f.name, reason: "is larger than 10 MB" });
    } else if (files.length >= INTAKE_MAX_FILES) {
      rejected.push({ name: f.name, reason: `was not added because a submission can hold at most ${INTAKE_MAX_FILES} files` });
    } else {
      files.push(f);
    }
  }
  return { files, rejected };
}
