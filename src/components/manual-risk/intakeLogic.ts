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

/* ── Excel candidate list (the TLDV import template) ──────────────────── */

/** The blank template stores download, fill in and upload again. */
export const CANDIDATE_TEMPLATE_URL = "/templates/TLDV_Import_format.xls";
export const CANDIDATE_TEMPLATE_FILE_NAME = "TLDV Import format.xls";
/** Batch lists are Excel only. */
export const CANDIDATE_SHEET_ACCEPT = ".xls,.xlsx";

export type SheetCell = string | number | boolean | Date | null | undefined;

const cellText = (cell: SheetCell): string => {
  if (cell == null) return "";
  if (typeof cell === "number") return Number.isInteger(cell) ? String(cell) : String(cell);
  if (cell instanceof Date) return cell.toISOString().slice(0, 10);
  return String(cell).trim();
};

/** Excel drops the leading zeros of an ID typed as a number; put them back when the result is a valid SA ID. */
function sheetIdNumber(cell: SheetCell): string {
  const raw = cellText(cell).replace(/\s+/g, "");
  if (/^\d{10,12}$/.test(raw)) {
    const padded = raw.padStart(13, "0");
    if (parseSaId(padded)) return padded;
  }
  return raw;
}

/** Accepts YYYY-MM-DD / YYYY/MM/DD text or an Excel date serial. */
function sheetDate(cell: SheetCell): string | null {
  if (typeof cell === "number" && cell > 1 && cell < 80000) {
    return new Date(Math.round((cell - 25569) * 86400000)).toISOString().slice(0, 10);
  }
  const m = cellText(cell).match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  return m ? `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}` : null;
}

/**
 * Reads candidates from the rows of an uploaded Excel list in the TLDV import
 * format: headings on row 2, candidates from row 3, columns ID number, Surname,
 * First name, Gender, Date of birth. Gender and date of birth are filled from a
 * 13-digit SA ID number when the sheet leaves them blank.
 */
export function parseCandidateSheet(rows: SheetCell[][]): IntakeCandidate[] {
  return parseCandidateSheetRows(rows).map((r) => r.candidate);
}

/**
 * Same as parseCandidateSheet, and also keeps each candidate's full 18-column
 * row as text so a list with people removed can be written back unchanged.
 */
export function parseCandidateSheetRows(rows: SheetCell[][]): { candidate: IntakeCandidate; cells: string[] }[] {
  const headerIdx = rows.slice(0, 10).findIndex((r) => /id\s*number/i.test(cellText(r?.[0])));
  const out: { candidate: IntakeCandidate; cells: string[] }[] = [];
  for (const cells of rows.slice(headerIdx + 1)) {
    if (!cells) continue;
    const idNumber = sheetIdNumber(cells[0]);
    const surname = cellText(cells[1]);
    const firstName = cellText(cells[2]);
    if (!idNumber || !surname || !firstName) continue;
    const parsedId = parseSaId(idNumber);
    out.push({
      candidate: {
        id_number: idNumber,
        surname,
        first_name: firstName,
        gender: normalizeGender(cellText(cells[3])) ?? parsedId?.gender ?? null,
        date_of_birth: sheetDate(cells[4]) ?? parsedId?.date_of_birth ?? null,
      },
      cells: CSI_HEADERS.map((_, i) => {
        if (i === 0) return idNumber;
        if (i === 4) return sheetDate(cells[4]) ?? cellText(cells[4]);
        return cellText(cells[i]);
      }),
    });
  }
  return out;
}

/* ── People already on record ─────────────────────────────────────────── */

export type ExistingCheck = { id_number: string; order_number: string; submitted_at: string | null; pending: boolean };

/** Key used to compare ID numbers between the form and the records. */
export const idKey = (value?: string | null) => (value ?? "").replace(/\s+/g, "").toUpperCase();

/** "2 weeks ago" / "2 years ago" — how long since the earlier submission was done. */
export function describeCheckAge(submittedAt: string, now = new Date()): string {
  const days = Math.floor((now.getTime() - new Date(submittedAt).getTime()) / 86400000);
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;
  if (days < 1) return "today";
  if (days < 14) return plural(days, "day");
  if (days < 61) return plural(Math.floor(days / 7), "week");
  if (days < 730) return plural(Math.floor(days / 30.44), "month");
  return plural(Math.floor(days / 365.25), "year");
}

/** "14 December 2026" in South African time. */
export function formatCheckDate(submittedAt: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Johannesburg", day: "numeric", month: "long", year: "numeric" }).format(new Date(submittedAt));
}

/** People on the form who are already on record and still need a decision. */
export function undecidedExistingChecks(candidates: IntakeCandidate[], checks: Record<string, ExistingCheck>, confirmed: string[]): IntakeCandidate[] {
  const done = new Set(confirmed.map(idKey));
  return candidates.filter((c) => !!checks[idKey(c.id_number)] && !done.has(idKey(c.id_number)));
}

const sameText = (a?: string | null, b?: string | null) =>
  (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

/**
 * Detects edits to the candidates after import so the form can warn that the
 * original spreadsheet no longer reflects them. The original is always retained.
 */
export function sheetMatchesCandidates(fromSheet: IntakeCandidate[], submitted: IntakeCandidate[]): boolean {
  return fromSheet.length > 0 && fromSheet.length === submitted.length && fromSheet.every((c, i) =>
    sameText(c.id_number, submitted[i].id_number)
    && sameText(c.surname, submitted[i].surname)
    && sameText(c.first_name, submitted[i].first_name));
}

const xmlEscape = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const columnLetter = (i: number) => String.fromCharCode(65 + i);

/**
 * Adds candidate rows from row 3 of the template's worksheet XML, leaving its
 * headings, colours, widths and merged banners untouched. Every value is written
 * as text so ID numbers keep their leading zeros.
 */
export function fillTemplateSheetXml(sheetXml: string, dataRows: string[][], firstRow = 3): string {
  const lastRow = firstRow + Math.max(dataRows.length, 1) - 1;
  const rowsXml = dataRows.map((cells, r) => {
    const n = firstRow + r;
    const cellsXml = cells.map((v, c) => (v === "" ? "" :
      `<c r="${columnLetter(c)}${n}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(v)}</t></is></c>`)).join("");
    return `<row r="${n}">${cellsXml}</row>`;
  }).join("");
  // Drop any empty placeholder rows the template carries from row 3 down.
  let xml = sheetXml.replace(/<row\b[^>]*\br="(\d+)"[^>]*(?:\/>|>[\s\S]*?<\/row>)/g,
    (row, n) => (Number(n) >= firstRow ? "" : row));
  if (!xml.includes("</sheetData>")) throw new Error("Template worksheet has no sheet data");
  xml = xml.replace("</sheetData>", `${rowsXml}</sheetData>`);
  return xml.replace(/<dimension ref="[^"]*"\/>/, `<dimension ref="A1:R${lastRow}"/>`);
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
