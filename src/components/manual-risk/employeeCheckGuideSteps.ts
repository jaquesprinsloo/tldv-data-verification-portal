export type EmployeeCheckGuideTarget =
  | "everyone-card"
  | "everyone-search"
  | "everyone-exports"
  | "batch-section"
  | "download-template"
  | "upload-list"
  | "results-card"
  | "results-matched"
  | "results-unmatched"
  | "results-export";

export type EmployeeCheckDemoAction =
  | "type-search"
  | "click-everyone-export"
  | "select-everyone-bulk"
  | "click-template"
  | "show-template-preview"
  | "click-upload"
  | "simulate-processing"
  | "show-demo-results"
  | "highlight-matched-download"
  | "highlight-unmatched"
  | "click-results-export"
  | "click-results-bulk";

export type EmployeeCheckGuideStep = {
  target: EmployeeCheckGuideTarget;
  label: string;
  start: number;
  end: number;
};

export type EmployeeCheckGuideDemoCue = {
  action: EmployeeCheckDemoAction;
  start: number;
  end: number;
};

/** Total duration of Employee_Check.m4a (104.98s). */
export const EMPLOYEE_CHECK_GUIDE_DURATION = 104.98;

/**
 * Timestamps synced to Employee_Check.m4a speech segments measured via ffmpeg silencedetect.
 */
export const EMPLOYEE_CHECK_GUIDE_STEPS: EmployeeCheckGuideStep[] = [
  { target: "everyone-card", label: "Welcome to Employee Check", start: 0, end: 10.9 },
  { target: "everyone-search", label: "Everyone on record & live search", start: 10.9, end: 24.8 },
  { target: "everyone-exports", label: "Export CSV & bulk downloads", start: 24.8, end: 32.0 },
  { target: "batch-section", label: "Audit a department or store", start: 32.0, end: 38.8 },
  { target: "download-template", label: "3-column CSV template", start: 38.8, end: 53.6 },
  { target: "upload-list", label: "Upload & compare staff list", start: 53.6, end: 64.3 },
  { target: "results-card", label: "Color-coded verification results", start: 64.3, end: 68.5 },
  { target: "results-matched", label: "Green rows — already screened", start: 68.5, end: 80.5 },
  { target: "results-unmatched", label: "Red rows — not on record", start: 80.5, end: 93.4 },
  { target: "results-export", label: "Download results & bulk ZIP", start: 93.4, end: 105.0 },
];

export const EMPLOYEE_CHECK_GUIDE_DEMO_CUES: EmployeeCheckGuideDemoCue[] = [
  { action: "type-search", start: 16.5, end: 24.8 },
  { action: "click-everyone-export", start: 25.4, end: 27.2 },
  { action: "select-everyone-bulk", start: 27.2, end: 32.0 },
  { action: "click-template", start: 40.5, end: 42.0 },
  { action: "show-template-preview", start: 42.0, end: 53.6 },
  { action: "click-upload", start: 55.2, end: 56.8 },
  { action: "simulate-processing", start: 56.8, end: 64.3 },
  { action: "show-demo-results", start: 64.3, end: 76.5 },
  { action: "highlight-matched-download", start: 76.5, end: 80.5 },
  { action: "highlight-unmatched", start: 80.5, end: 93.4 },
  { action: "click-results-export", start: 94.8, end: 97.6 },
  { action: "click-results-bulk", start: 97.6, end: 104.8 },
];

export const EMPLOYEE_CHECK_RESULTS_START = 64.3;

export const DEMO_EMPLOYEE_CHECK_FILE = "active-staff-list.csv";

export const DEMO_EMPLOYEE_CHECK_ROWS = [
  {
    key: "demo-1",
    firstName: "Thabo",
    surname: "Mokoena",
    idNumber: "9004125182083",
    matched: true,
    matchedOn: "id" as const,
    account: "Example Branch — Sandton",
    order: "ORD-2026-0412",
    screenedOn: "2026/08/14",
    subId: null,
    released: true,
    indemnities: [],
  },
  {
    key: "demo-2",
    firstName: "Naledi",
    surname: "Dlamini",
    idNumber: "9408190441086",
    matched: true,
    matchedOn: "id" as const,
    account: "Example Branch — Sandton",
    order: "ORD-2026-0418",
    screenedOn: "2026/09/03",
    subId: null,
    released: true,
    indemnities: [],
  },
  {
    key: "demo-3",
    firstName: "Sipho",
    surname: "Ndlovu",
    idNumber: "8802275091084",
    matched: false,
    matchedOn: null,
    account: "—",
    order: "—",
    screenedOn: "—",
    subId: null,
    released: false,
    indemnities: [],
  },
  {
    key: "demo-4",
    firstName: "Chipo",
    surname: "Moyo",
    idNumber: "A04821934",
    matched: true,
    matchedOn: "id" as const,
    account: "Example Branch — Pretoria",
    order: "ORD-2026-0501",
    screenedOn: "2026/10/11",
    subId: null,
    released: true,
    indemnities: [],
  },
  {
    key: "demo-5",
    firstName: "Kagiso",
    surname: "Phiri",
    idNumber: "9705115329081",
    matched: false,
    matchedOn: null,
    account: "—",
    order: "—",
    screenedOn: "—",
    subId: null,
    released: false,
    indemnities: [],
  },
];

export function getActiveEmployeeCheckGuideStep(
  steps: EmployeeCheckGuideStep[],
  currentTime: number,
): EmployeeCheckGuideStep | null {
  if (currentTime < 0) return null;
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i];
    if (step && currentTime >= step.start && currentTime < step.end) return step;
  }
  return null;
}

export function getActiveEmployeeCheckDemoAction(
  cues: EmployeeCheckGuideDemoCue[],
  currentTime: number,
): EmployeeCheckDemoAction | null {
  if (currentTime < 0) return null;
  for (const cue of cues) {
    if (currentTime >= cue.start && currentTime < cue.end) return cue.action;
  }
  return null;
}