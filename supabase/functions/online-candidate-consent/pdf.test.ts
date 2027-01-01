import { PDFDocument, PDFName, PDFDict } from 'npm:pdf-lib@1.17.1';
import { makeConsentPdf } from './pdf.ts';

const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII='), c => c.charCodeAt(0));
const image = { bytes: png, type: 'image/png' };
const details = { first_name: 'Alex', surname: 'Morgan', id_number: '0010105009087', requester_type: 'company', requester_name: 'Example Company', requesting_person: 'Jamie Smith', physical_address: '10 Sample Road', cellphone: '0821234567', gender: 'male', previously_convicted: 'no' };
const terms = { popia_text: 'Exact POPIA declaration wording.', indemnity_text: 'Exact indemnity declaration wording.' };
const evidence = { signed_at_utc: '2027-01-01T19:00:00.000Z', declared_device: { platform: 'Test device', location: { status: 'denied' } } };
function assert(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(message); }

Deno.test('shared consent contains photo, ID image, signature and exact evidence attachment', async () => {
 const bytes = await makeConsentPdf('sample-001', details, terms, evidence, png, image, image);
 const pdf = await PDFDocument.load(bytes);
 assert(pdf.getPageCount() === 4, 'Expected four clearly separated consent sections');
 const resources = pdf.getPages()[3].node.Resources()!;
 const images = resources.lookup(PDFName.of('XObject'), PDFDict);
 assert(images.keys().length === 3, 'The shared identity page must contain both the photo and ID image, plus the header logo');
 assert(pdf.catalog.has(PDFName.of('Names')), 'Exact signed evidence must remain attached');
 assert(pdf.getTitle() === 'Online Consent - Alex Morgan', 'Candidate document title must be retained');
});

Deno.test('every uploaded ID PDF page is included in the shared consent appendix', async () => {
 const id = await PDFDocument.create();
 for (let i = 0; i < 2; i++) id.addPage([400, 600]).drawText(`ID page ${i + 1}`);
 const bytes = await makeConsentPdf('sample-002', details, terms, evidence, png, { bytes: await id.save(), type: 'application/pdf' }, image);
 const pdf = await PDFDocument.load(bytes);
 assert(pdf.getPageCount() === 6, 'Two ID pages must follow the four consent pages');
 for (const page of pdf.getPages().slice(4)) {
  const forms = page.node.Resources()!.lookup(PDFName.of('XObject'), PDFDict);
  assert(forms.keys().length >= 2, 'Each appendix page must embed its original ID page as well as the header logo');
 }
});

Deno.test('unreadable ID PDF refuses signing rather than silently omitting the ID', async () => {
 let error = '';
 try { await makeConsentPdf('sample-003', details, terms, evidence, png, { bytes: new TextEncoder().encode('%PDF-invalid'), type: 'application/pdf' }, image); }
 catch (e) { error = (e as Error).message; }
 assert(error.startsWith('Your ID document PDF could not be read'), 'An unreadable ID must require a replacement upload');
});

Deno.test('long candidate details and exact legal terms paginate without losing content', async () => {
 const bytes = await makeConsentPdf('sample-004', { ...details, physical_address: 'A long physical address '.repeat(40), previously_convicted: 'yes', conviction_details: 'Conviction details '.repeat(150) }, { popia_text: terms.popia_text.repeat(150), indemnity_text: terms.indemnity_text.repeat(150) }, evidence, png, image, image);
 const pdf = await PDFDocument.load(bytes);
 assert(pdf.getPageCount() > 6, 'Long fields and legal text must create continuation pages');
});