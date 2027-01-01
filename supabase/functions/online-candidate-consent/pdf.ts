import { PDFDocument, rgb } from 'npm:pdf-lib@1.17.1';
import fontkit from 'npm:@pdf-lib/fontkit@1.1.1';
import { FONT_BASE64, LOGO_BASE64 } from './branding.ts';
import { CONSENT_ACCEPTANCES } from '../_shared/onlineConsentRules.ts';

type IdentityFile = { bytes: Uint8Array; type: string };

export async function makeConsentPdf(recordId: string, details: Record<string, unknown>, terms: { popia_text: string; indemnity_text: string }, evidence: Record<string, unknown>, signature: Uint8Array, identity: IdentityFile, selfie: IdentityFile) {
 const doc = await PDFDocument.create();
 doc.registerFontkit(fontkit);
 const decode = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
 const font = await doc.embedFont(decode(FONT_BASE64), { subset: true });
 const logo = await doc.embedPng(decode(LOGO_BASE64));
 const ink = rgb(.12, .14, .17), muted = rgb(.38, .42, .48), red = rgb(.84, .10, .13), pale = rgb(.95, .96, .97), border = rgb(.85, .87, .89);
 let page!: ReturnType<typeof doc.addPage>;
 let y = 0, currentTitle = '';
 const text = (value: string, x: number, baseline: number, size = 10, color = ink) => page.drawText(value, { x, y: baseline, size, font, color });
 const newPage = (title: string) => {
  currentTitle = title; page = doc.addPage([595.28, 841.89]);
  page.drawRectangle({ x: 0, y: 759, width: 596, height: 83, color: rgb(.03, .03, .04) });
  const scale = Math.min(143 / logo.width, 46 / logo.height);
  page.drawImage(logo, { x: 44, y: 778, width: logo.width * scale, height: logo.height * scale });
  text('BACKGROUND SCREENING', 325, 807, 8.5, rgb(1, 1, 1));
  text('Consent & POPIA', 325, 787, 14, rgb(1, 1, 1));
  page.drawRectangle({ x: 0, y: 756, width: 596, height: 3, color: red });
  text(title, 44, 710, 18);
  text(`Consent reference: ${recordId}`, 44, 686, 8, muted);
  y = 660;
 };
 const ensure = (height: number) => { if (y - height < 66) newPage(`${currentTitle.replace(/ \(continued\)$/, '')} (continued)`); };
 const lines = (value: string, width = 507, size = 10) => {
  const result: string[] = [];
  for (const paragraph of value.replace(/\r/g, '').split('\n')) {
   let line = '';
   for (const word of paragraph.split(/\s+/).filter(Boolean)) {
    if (font.widthOfTextAtSize(line ? `${line} ${word}` : word, size) <= width) { line += `${line ? ' ' : ''}${word}`; continue; }
    if (line) result.push(line);
    line = '';
    // Only an individual overlong token is split; ordinary words never break mid-word.
    for (const char of word) {
     if (font.widthOfTextAtSize(line + char, size) > width) { result.push(line); line = ''; }
     line += char;
    }
   }
   result.push(line);
  }
  return result;
 };
 const paragraph = (value: string, size = 10, color = ink) => {
  for (const line of lines(value, 507, size)) {
   if (!line) { y -= 5; continue; }
   ensure(size + 3.5); text(line, 44, y - size, size, color); y -= size + 3.5;
  }
  y -= 9;
 };
 const section = (number: string, title: string) => {
  ensure(76); page.drawRectangle({ x: 44, y: y - 31, width: 507, height: 31, color: pale });
  text(`${number}  ${title}`, 55, y - 21, 11); y -= 47;
 };
 const fieldRow = (left: [string, string], right?: [string, string]) => {
  const entries = [left, right].filter(Boolean) as [string, string][];
  const wrapped = entries.map(([, value]) => lines(value, right ? 240 : 507));
  const height = 22 + Math.max(...wrapped.map(a => a.length)) * 15;
  ensure(height + 10);
  entries.forEach(([label], i) => {
   const x = i ? 309 : 44; text(label.toUpperCase(), x, y - 8, 7.5, muted);
   wrapped[i].forEach((line, j) => text(line, x, y - 26 - j * 15));
  });
  y -= height + 3;
 };
 const checked = (value: string) => {
  const wrapped = lines(value, 477); ensure(wrapped.length * 15 + 25);
  page.drawRectangle({ x: 44, y: y - 15, width: 14, height: 14, borderColor: red, borderWidth: 1 });
  page.drawLine({ start: { x: 47, y: y - 8 }, end: { x: 50, y: y - 11 }, thickness: 1.8, color: red });
  page.drawLine({ start: { x: 50, y: y - 11 }, end: { x: 55, y: y - 4 }, thickness: 1.8, color: red });
  wrapped.forEach((line, i) => text(line, 69, y - 11 - i * 15)); y -= wrapped.length * 15 + 20;
 };
 const value = (key: string) => String(details[key] ?? '');
 const fullName = `${value('first_name')} ${value('surname')}`.trim();
 const signedAt = String(evidence.signed_at_utc);
 const date = new Date(signedAt);
 const signedLocal = new Intl.DateTimeFormat('en-ZA', { timeZone: 'Africa/Johannesburg', dateStyle: 'long', timeStyle: 'medium' }).format(date) + ' SAST (UTC+2)';
 newPage('Candidate details & POPIA');
 paragraph(`Signed: ${signedLocal}`, 9, muted);
 section('01', 'Candidate & requester details');
 fieldRow(['Full name', fullName], [value('requester_type') === 'company' ? 'Requesting company' : 'Requesting individual', value('requester_name')]);
 fieldRow(['ID / passport number', value('id_number')], ['Requester type', value('requester_type') === 'company' ? 'Company' : 'Private individual']);
 fieldRow(['Cellphone', value('cellphone')], ['Gender', value('gender').replace(/^./, c => c.toUpperCase())]);
 if (value('requester_type') === 'company') fieldRow(['Requesting person', value('requesting_person')], ['Previously convicted', value('previously_convicted') === 'yes' ? 'Yes' : 'No']);
 else fieldRow(['Previously convicted', value('previously_convicted') === 'yes' ? 'Yes' : 'No']);
 fieldRow(['Physical address', value('physical_address')]);
 if (value('previously_convicted') === 'yes') fieldRow(['When and why', value('conviction_details')]);
 section('02', 'POPIA Declaration'); paragraph(terms.popia_text, 9.5); checked(CONSENT_ACCEPTANCES.popia);
 newPage('Indemnity & consent');
 section('03', 'Authorisation for background screening'); paragraph(terms.indemnity_text, 9.5); checked(CONSENT_ACCEPTANCES.indemnity);
 newPage('Signature & confirmation');
 section('04', 'Electronic declaration'); checked(CONSENT_ACCEPTANCES.signature);
 section('05', 'Candidate signature');
 const sig = await doc.embedPng(signature);
 ensure(170); page.drawRectangle({ x: 44, y: y - 112, width: 507, height: 112, color: pale, borderColor: border, borderWidth: 1 });
 const sigScale = Math.min(475 / sig.width, 90 / sig.height);
 page.drawImage(sig, { x: 60, y: y - 101, width: sig.width * sigScale, height: sig.height * sigScale }); y -= 129;
 fieldRow(['Signed by', fullName], ['Date & time signed', signedLocal]);
 section('06', 'Signing & identity confirmation');
 const device = (evidence.declared_device ?? {}) as Record<string, unknown>;
 const location = (device.location ?? {}) as Record<string, unknown>;
 paragraph(`Server signing time (UTC): ${signedAt}`, 9);
 paragraph('Photo and ID document: Provided with this consent; included on the following pages.', 9);
 paragraph(`Device & browser: ${device.platform || 'Not available'}; ${evidence.user_agent || 'Not available'}`, 9);
 paragraph(`Location: ${location.status === 'captured' ? `Latitude ${location.latitude}, longitude ${location.longitude}; accuracy ${location.accuracy} metres (device supplied)` : `Not captured (${location.status || 'unavailable'})`}`, 9);
 paragraph(`IP address: ${evidence.request_ip || 'Not available'} (request proxy header; not independently verified)`, 9);
 paragraph('The photo, ID document and location are supplied by the candidate. Their inclusion records the evidence provided; it does not mean identity has been independently verified.', 8.5, muted);
 section('07', 'Record integrity');
 paragraph('The exact accepted wording, signing details and security fingerprints are retained in the signed-evidence.json attachment inside this PDF. The original signing time and accepted declarations are not changed by this presentation.', 8.5, muted);
 newPage('Identity supporting documents');
 paragraph(`Candidate: ${fullName}`, 9, muted);
 section('08', 'Identity photo');
 const photo = selfie.type === 'image/png' ? await doc.embedPng(selfie.bytes) : await doc.embedJpg(selfie.bytes);
 const photoScale = Math.min(225 / photo.width, 210 / photo.height);
 page.drawRectangle({ x: 44, y: y - 224, width: 507, height: 224, color: pale });
 page.drawImage(photo, { x: 55, y: y - 217, width: photo.width * photoScale, height: photo.height * photoScale });
 lines('Candidate identity photo\nProvided at signing.\nShown without cropping or stretching.', 240, 9).forEach((line, i) => text(line, 300, y - 25 - i * 15, 9, muted)); y -= 245;
 section('09', 'ID document copy');
 if (identity.type === 'application/pdf') {
  paragraph('The complete uploaded ID document is included on the following appendix pages. No pages have been omitted.', 9);
  let source: Awaited<ReturnType<typeof PDFDocument.load>>;
  try { source = await PDFDocument.load(identity.bytes); if (!source.getPageCount()) throw new Error('Empty ID'); }
  catch { throw new Error('Your ID document PDF could not be read. Upload an unencrypted PDF or a JPEG/PNG image and try again.'); }
  for (const [i, sourcePage] of source.getPages().entries()) {
   newPage(`ID document copy — ${i + 1} of ${source.getPageCount()}`);
   const embedded = await doc.embedPage(sourcePage);
   const scale = Math.min(507 / embedded.width, 575 / embedded.height);
   page.drawPage(embedded, { x: 44 + (507 - embedded.width * scale) / 2, y: 70 + (575 - embedded.height * scale) / 2, width: embedded.width * scale, height: embedded.height * scale });
  }
 } else {
  const idImage = identity.type === 'image/png' ? await doc.embedPng(identity.bytes) : await doc.embedJpg(identity.bytes);
  const scale = Math.min(507 / idImage.width, (y - 90) / idImage.height);
  page.drawImage(idImage, { x: 44 + (507 - idImage.width * scale) / 2, y: y - idImage.height * scale, width: idImage.width * scale, height: idImage.height * scale });
 }
 await doc.attach(new TextEncoder().encode(JSON.stringify({ record_id: recordId, details, terms, affirmations: CONSENT_ACCEPTANCES, evidence }, null, 2)), 'signed-evidence.json', { mimeType: 'application/json', description: 'Exact consent text, candidate details and signing evidence' });
 const pages = doc.getPages();
 pages.forEach((p, i) => {
  p.drawLine({ start: { x: 44, y: 51 }, end: { x: 551, y: 51 }, color: border, thickness: .5 });
  p.drawText('True Lie Detectors & Vetting | Confidential', { x: 44, y: 35, size: 8, font, color: muted });
  p.drawText(`${i + 1} of ${pages.length}`, { x: 515, y: 35, size: 8, font, color: muted });
 });
 doc.setTitle(`Online Consent - ${fullName}`); doc.setAuthor('True Lie Detectors & Vetting');
 return doc.save();
}