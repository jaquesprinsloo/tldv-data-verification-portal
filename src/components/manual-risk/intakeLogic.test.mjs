import { describe, expect, test } from "bun:test";
import {
  buildOrderNumberBase,
  orderNumberWithSuffix,
  parseSaId,
  normalizeGender,
  buildCsiRows,
  parseCandidateSheet,
  sheetMatchesCandidates,
  fillTemplateSheetXml,
  storeSlug,
  buildStoreSubmissionLink,
  CSI_HEADERS,
} from "./intakeLogic.ts";

describe("SA ID number parsing", () => {
  test("derives gender and DOB from a 13-digit ID", () => {
    const parsed = parseSaId("0608076300086"); // sample row from the CSI template
    expect(parsed?.gender).toBe("M");
    expect(parsed?.date_of_birth).toBe("2006-08-07");
  });
  test("rejects malformed IDs", () => {
    expect(parseSaId("12345")).toBeNull();
    expect(parseSaId("0000000000000")).toBeNull(); // month 00
  });
  test("maps IDs before the current birth year to the 1900s", () => {
    const parsed = parseSaId("7501015001089"); // 1975, digit 7 = male
    expect(parsed?.date_of_birth).toBe("1975-01-01");
    expect(parsed?.gender).toBe("M");
  });
});

describe("gender normalisation", () => {
  test("accepts MALE/FEMALE variants", () => {
    expect(normalizeGender("MALE")).toBe("M");
    expect(normalizeGender("Female")).toBe("F");
    expect(normalizeGender("m")).toBe("M");
    expect(normalizeGender("x")).toBeNull();
  });
});

describe("order number convention", () => {
  test("matches the live CC - store - date format", () => {
    const base = buildOrderNumberBase("Cash Crusaders Watercrest", new Date("2026-10-22T10:00:00Z"));
    expect(base).toBe("CC Watercrest 22 October 2026");
  });
  test("non-CC clients keep their own name after the CC prefix", () => {
    const base = buildOrderNumberBase("Acme Holdings", new Date("2026-10-22T10:00:00Z"));
    expect(base).toBe("CC Acme Holdings 22 October 2026");
  });
  test("duplicates get an incrementing (n) prefix", () => {
    expect(orderNumberWithSuffix("CC Watercrest 22 October 2026", 1)).toBe("(1) CC Watercrest 22 October 2026");
    expect(orderNumberWithSuffix("CC Watercrest 22 October 2026", 2)).toBe("(2) CC Watercrest 22 October 2026");
  });
});

describe("CSI supplier template rows", () => {
  test("emits 18 columns with ID first and standard fields blank", () => {
    const rows = buildCsiRows([{ id_number: "0608076300086", surname: "Mbanyaru", first_name: "Ahluma", gender: "M", date_of_birth: "2006-08-07" }]);
    expect(rows.length).toBe(1);
    expect(rows[0].length).toBe(18);
    expect(rows[0][0]).toBe("0608076300086");
    expect(rows[0][1]).toBe("Mbanyaru");
    expect(rows[0][3]).toBe("M");
    expect(rows[0][4]).toBe("2006-08-07");
    expect(rows[0].slice(5).every((c) => c === "")).toBe(true);
  });
  test("keeps the exact supplier header row", () => {
    expect(CSI_HEADERS[0]).toBe("ID Number (Required)");
    expect(CSI_HEADERS[1]).toBe("Surname (Required)");
    expect(CSI_HEADERS[4]).toContain("YYYY-MM-DD");
    expect(CSI_HEADERS.length).toBe(18);
  });
});

describe("Excel candidate list", () => {
  const NOTE = ["Note: please do not add rows or columns to this spreadsheet, the headings must appear on row 2 and all candidates to follow from row 3."];
  const HEAD = ["ID Number (Required)", "Surname (Required)", "First Name (Required)", "Gender (M/F/U)", "Date of Birth \nYYYY-MM-DD"];

  test("reads candidates from row 3 and fills gender and date of birth from the ID", () => {
    const rows = parseCandidateSheet([NOTE, HEAD,
      ["0608076300086", "Mbanyaru", "Ahluma", "", ""],
      ["7501015001089", "Doe", "Jane", "FEMALE", "1975-01-01"],
      ["", "", "", "", ""],
    ]);
    expect(rows.length).toBe(2);
    expect(rows[0]).toEqual({ id_number: "0608076300086", surname: "Mbanyaru", first_name: "Ahluma", gender: "M", date_of_birth: "2006-08-07" });
    expect(rows[1].gender).toBe("F");
    expect(rows[1].date_of_birth).toBe("1975-01-01");
  });

  test("restores leading zeros Excel dropped from a numeric ID", () => {
    const rows = parseCandidateSheet([NOTE, HEAD, [608076300086, "Mbanyaru", "Ahluma"]]);
    expect(rows[0].id_number).toBe("0608076300086");
    expect(rows[0].date_of_birth).toBe("2006-08-07");
  });

  test("keeps passport numbers as typed and reads an Excel date cell", () => {
    const rows = parseCandidateSheet([NOTE, HEAD, ["A12345678", "Moyo", "Tendai", "M", 32874]]);
    expect(rows[0].id_number).toBe("A12345678");
    expect(rows[0].date_of_birth).toBe("1990-01-01");
  });

  test("an empty template gives no candidates", () => {
    expect(parseCandidateSheet([NOTE, HEAD])).toEqual([]);
  });
});

describe("candidate edits after Excel import", () => {
  const fromSheet = [
    { id_number: "0608076300086", surname: "Mbanyaru", first_name: "Ahluma" },
    { id_number: "7501015001089", surname: "Doe", first_name: "Jane" },
  ];
  test("detects unchanged candidates", () => {
    expect(sheetMatchesCandidates(fromSheet, fromSheet.map((c) => ({ ...c, surname: ` ${c.surname.toUpperCase()} ` })))).toBe(true);
  });
  test("detects a candidate edited, added or removed", () => {
    expect(sheetMatchesCandidates(fromSheet, [fromSheet[0], { ...fromSheet[1], id_number: "7501015001080" }])).toBe(false);
    expect(sheetMatchesCandidates(fromSheet, [fromSheet[0]])).toBe(false);
    expect(sheetMatchesCandidates(fromSheet, [...fromSheet, fromSheet[0]])).toBe(false);
    expect(sheetMatchesCandidates([], [])).toBe(false);
  });
});

describe("generated sheet from the template", () => {
  const TEMPLATE = '<worksheet><dimension ref="A1:R2"/><sheetData><row r="1" ht="48"><c r="A1" s="3" t="s"><v>0</v></c></row><row r="2" ht="30.75"><c r="A2" s="4" t="s"><v>1</v></c></row><row r="3"/></sheetData><mergeCells count="1"><mergeCell ref="A1:E1"/></mergeCells></worksheet>';
  test("candidates start on row 3 as text and the headings stay untouched", () => {
    const xml = fillTemplateSheetXml(TEMPLATE, [
      ["0106100566087", "Zikode & Sons", "Ayanda", "F", "2001-06-10"],
      ["7501015001089", "Doe", "Jane", "F", "1975-01-01"],
    ]);
    expect(xml).toContain('<row r="1" ht="48"><c r="A1" s="3" t="s"><v>0</v></c></row><row r="2" ht="30.75">');
    expect(xml).toContain('<c r="A3" t="inlineStr"><is><t xml:space="preserve">0106100566087</t></is></c>');
    expect(xml).toContain("Zikode &amp; Sons");
    expect(xml).toContain('<c r="B4" t="inlineStr">');
    expect(xml).toContain('<dimension ref="A1:R4"/>');
    expect(xml).toContain('<mergeCell ref="A1:E1"/>');
    expect(xml.match(/<row r="3"/g).length).toBe(1);
  });
});

describe("store share-link slugs", () => {
  test("drops the Cash Crusaders brand from the slug", () => {
    expect(storeSlug("Cash Crusaders Makhado Crossing")).toBe("makhadocrossing");
  });
});

test("the copied submission link identifies exactly the selected store", () => {
  const storeId = "42111316-6908-4a9d-95dd-4566b1efca93";
  expect(buildStoreSubmissionLink("https://portal.tldv.co.za", storeId))
    .toBe(`https://portal.tldv.co.za/submit-request?client=${storeId}`);
});

import { parseCandidateSheetRows, describeCheckAge, formatCheckDate, undecidedExistingChecks, idKey } from "./intakeLogic.ts";
import { latestChecksById, unconfirmedExisting, submittedAtFor } from "../../../supabase/functions/intake-public/existingChecks.ts";

describe("people already on record", () => {
  const person = { id_number: "7501015001089", first_name: "Thabo", surname: "Mokoena" };
  const other = { id_number: "9208150432081", first_name: "Nomsa", surname: "Dlamini" };
  const check = { id_number: "7501015001089", order_number: "CC Watercrest 14 December 2026", submitted_at: "2026-12-14T08:00:00Z", pending: false };

  test("shows how long ago the earlier submission was done", () => {
    const now = new Date("2026-12-28T10:00:00Z");
    expect(describeCheckAge("2026-12-14T08:00:00Z", now)).toBe("2 weeks ago");
    expect(describeCheckAge("2024-12-20T08:00:00Z", now)).toBe("2 years ago");
    expect(describeCheckAge("2026-12-28T07:00:00Z", now)).toBe("today");
    expect(formatCheckDate("2026-12-14T08:00:00Z")).toBe("14 December 2026");
  });
  test("a person on record must be confirmed for resubmission or removed", () => {
    const checks = { [idKey(check.id_number)]: check };
    expect(undecidedExistingChecks([person, other], checks, [])).toEqual([person]);
    expect(undecidedExistingChecks([person, other], checks, [" 7501015001089 "])).toEqual([]);
    expect(undecidedExistingChecks([other], checks, [])).toEqual([]);
  });
  test("the server refuses a person on record until the resubmission is confirmed", () => {
    expect(unconfirmedExisting([check], [person.id_number, other.id_number], [])).toEqual([check]);
    expect(unconfirmedExisting([check], [person.id_number], [person.id_number])).toEqual([]);
  });
  test("the most recent earlier submission is the one reported", () => {
    const rows = [
      { id_number: "7501015001089", order_number: "ARC-20241220-WAT", submitted_at: "2024-12-20T00:00:00Z" },
      { id_number: " 7501015001089", order_number: "CC Watercrest 14 December 2026", submitted_at: "2026-12-14T08:00:00Z" },
    ];
    expect(latestChecksById(rows)).toEqual([check]);
  });
  test("an archive order without a spreadsheet date reports no date", () => {
    expect(submittedAtFor("ARC-NODATE-CASCRUBET", "2025-01-01T00:00:00Z")).toBeNull();
    expect(submittedAtFor("CC Ballito 29 December 2026", "2026-12-29T09:00:00Z")).toBe("2026-12-29T09:00:00Z");
  });
});

describe("Excel list after a person is removed", () => {
  test("keeps every column of the remaining people so the saved list can be rewritten", () => {
    const rows = parseCandidateSheetRows([["note"], ["ID Number (Required)", "Surname", "First Name"],
      [608076300086, "Mbanyaru", "Ahluma", "", "", "Matric", "", "", "", "", "", "", "0821234567"],
      ["7501015001089", "Mokoena", "Thabo"]]);
    const remaining = rows.filter((r) => r.candidate.id_number !== "7501015001089");
    expect(remaining).toHaveLength(1);
    expect(remaining[0].cells).toHaveLength(18);
    expect(remaining[0].cells[0]).toBe("0608076300086");
    expect(remaining[0].cells[5]).toBe("Matric");
    expect(remaining[0].cells[12]).toBe("0821234567");
  });
});
