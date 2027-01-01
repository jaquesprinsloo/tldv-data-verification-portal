import JSZip from "jszip";
import { fillTemplateSheetXml } from "@/components/manual-risk/intakeLogic";

export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Writes candidate rows into the TLDV import template, keeping its colours, widths and banners. */
export async function buildCandidateWorkbook(dataRows: string[][]): Promise<Blob> {
  const response = await fetch("/templates/TLDV_Import_format.xlsx");
  if (!response.ok) throw new Error("Could not load the Excel template");
  const zip = await JSZip.loadAsync(await response.arrayBuffer());
  const sheet = zip.file("xl/worksheets/sheet1.xml");
  if (!sheet) throw new Error("Excel template worksheet not found");
  zip.file("xl/worksheets/sheet1.xml", fillTemplateSheetXml(await sheet.async("string"), dataRows));
  return zip.generateAsync({ type: "blob", mimeType: XLSX_MIME });
}
