import { describe, expect, test } from "bun:test";
import {
  INTAKE_FILE_LIMITS_LABEL,
  INTAKE_MAX_FILES,
  intakeFileContentType,
  selectIntakeFiles,
} from "./intakeLogic.ts";

const MB = 1024 * 1024;
const file = (name, size = 1 * MB) => ({ name, size });

describe("submission attachment limits", () => {
  test("the 10 MB limit applies to each file, not to the files combined", () => {
    const incoming = Array.from({ length: 6 }, (_, i) => file(`indemnity-${i}.pdf`, 9 * MB));
    const { files, rejected } = selectIntakeFiles([], incoming);
    expect(files).toHaveLength(6); // 54 MB together
    expect(rejected).toHaveLength(0);
  });

  test("a single file over 10 MB is left out with a reason", () => {
    const { files, rejected } = selectIntakeFiles([], [file("big.pdf", 10 * MB + 1), file("ok.pdf", 10 * MB)]);
    expect(files.map((f) => f.name)).toEqual(["ok.pdf"]);
    expect(rejected).toEqual([{ name: "big.pdf", reason: "is larger than 10 MB" }]);
  });

  test("up to 20 files are accepted and every extra file is reported", () => {
    const existing = Array.from({ length: 15 }, (_, i) => file(`a-${i}.pdf`));
    const incoming = Array.from({ length: 8 }, (_, i) => file(`b-${i}.pdf`));
    const { files, rejected } = selectIntakeFiles(existing, incoming);
    expect(INTAKE_MAX_FILES).toBe(20);
    expect(files).toHaveLength(20);
    expect(rejected.map((r) => r.name)).toEqual(["b-5.pdf", "b-6.pdf", "b-7.pdf"]);
    expect(rejected[0].reason).toContain("at most 20 files");
  });

  test("iPhone HEIC and WEBP photos are accepted even when the device sends no type", () => {
    const { files, rejected } = selectIntakeFiles([], [file("IMG_0012.HEIC"), file("scan.webp")]);
    expect(files).toHaveLength(2);
    expect(rejected).toHaveLength(0);
    expect(intakeFileContentType("IMG_0012.HEIC")).toBe("image/heic");
    expect(intakeFileContentType("scan.webp")).toBe("image/webp");
  });

  test("unsupported files are left out with a reason", () => {
    const { files, rejected } = selectIntakeFiles([], [file("list.xlsx"), file("noextension")]);
    expect(files).toHaveLength(0);
    expect(rejected.map((r) => r.name)).toEqual(["list.xlsx", "noextension"]);
  });

  test("the on-screen label states both limits", () => {
    expect(INTAKE_FILE_LIMITS_LABEL).toBe("up to 10 MB per file, max 20 files");
  });
});
