import { expect, test } from "bun:test";
import { consentStatusLabels, consentUploadProblem, countConsentFiles, requestStatusLabel } from "../../../supabase/functions/intake-public/consentStatus.ts";

test("a digital-consent request may be submitted without an upload; an upload request may not", () => {
  expect(consentUploadProblem("digital", 0)).toBeNull();
  expect(consentUploadProblem("uploaded", 1)).toBeNull();
  expect(consentUploadProblem("uploaded", 0)).toContain("Attach the signed consent forms");
  expect(consentUploadProblem(null, 3)).toContain("Choose whether");
});

test("a request waiting for digital consent says so until one links", () => {
  expect(consentStatusLabels({ method: "digital", uploaded: 0, digital: 0, candidates: 1 })).toEqual(["Awaiting to link digital consent"]);
  expect(consentStatusLabels({ method: "digital", uploaded: 0, digital: 1, candidates: 1 })).toEqual(["Digital consent linked"]);
  expect(consentStatusLabels({ method: "digital", uploaded: 0, digital: 2, candidates: 3 })).toEqual(["2 of 3 digital consents linked"]);
});

test("uploaded forms show as linked and stay beside a later digital consent", () => {
  expect(consentStatusLabels({ method: "uploaded", uploaded: 2, digital: 0, candidates: 2 })).toEqual(["Consent forms linked"]);
  expect(consentStatusLabels({ method: "uploaded", uploaded: 1, digital: 1, candidates: 1 })).toEqual(["Consent forms linked", "Digital consent linked"]);
});

test("the Excel list is not counted as a consent form", () => {
  expect(countConsentFiles([{ source: "candidate_sheet" }, { source: "intake" }, { online_consent_id: "abc" }])).toEqual({ uploaded: 1, digital: 1 });
  expect(countConsentFiles(null)).toEqual({ uploaded: 0, digital: 0 });
});

test("a request is Requested until processed, then In progress", () => {
  expect(requestStatusLabel("requested")).toBe("Requested");
  expect(requestStatusLabel("open")).toBe("In progress");
  expect(requestStatusLabel("completed")).toBe("Ready for release");
});
