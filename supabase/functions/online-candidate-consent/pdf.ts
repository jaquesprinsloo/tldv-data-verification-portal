import { PDFDocument, rgb } from 'npm:pdf-lib@1.17.1';
import fontkit from 'npm:@pdf-lib/fontkit@1.1.1';
import { FONT_BASE64, LOGO_BASE64 } from './branding.ts';
import { CONSENT_ACCEPTANCES } from '../_shared/onlineConsentRules.ts';
export async function makeConsentPdf(recordId: string, details: Record<string, unknown>, terms: {popia_text:string;indemnity_text:string}, evidence: Record<string,unknown>, signature: Uint8Array) {
 const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
 const decode = (s:string) => Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const font = await doc.embedFont(decode(FONT_BASE64), {subset:true});
 const logo = await doc.embedPng(decode(LOGO_BASE64));
 let page: ReturnType<typeof doc.addPage>; let y = 0;
 const newPage = () => {page=doc.addPage([595,842]);page.drawRectangle({x:0,y:760,width:595,height:82,color:rgb(0,0,0)});page.drawImage(logo,{x:42,y:775,width:150,height:150*logo.height/logo.width});page.drawText('CANDIDATE CONSENT',{x:325,y:798,size:12,font,color:rgb(1,1,1)});page.drawRectangle({x:0,y:756,width:595,height:4,color:rgb(.93,0,.08)});y=725;};
 newPage();
 const draw = (text:string,size=10) => {if(y<60)newPage();page.drawText(text,{x:42,y,size,font,color:rgb(.12,.12,.12)});y-=size+5;};
 const paragraph = (text:string,size=10) => {
  for (const original of text.split('\n')) {let line=''; for(const char of original.replace(/\r/g,'')) {if(font.widthOfTextAtSize(line+char,size)>510){draw(line,size);line='';}line+=char;} draw(line,size);} y-=6;
 };
 paragraph('Background Screening — POPIA Declaration & Indemnity Consent',13);
 paragraph(`Signed record: ${recordId}`);
 paragraph('Candidate and requester details',12);
 for(const [k,v] of Object.entries(details)) paragraph(`${k.replaceAll('_',' ')}: ${v}`);
 paragraph('POPIA Declaration',13);paragraph(terms.popia_text);
 paragraph('Indemnity & Consent',13);paragraph(terms.indemnity_text);
 paragraph('Mandatory electronic affirmations',13);
 for(const text of Object.values(CONSENT_ACCEPTANCES)) paragraph(`[Accepted] ${text}`);
 paragraph('Electronic signing evidence',13);
 for(const [k,v] of Object.entries(evidence)) paragraph(`${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`);
 const sig=await doc.embedPng(signature);
 if(y<150)newPage();page.drawImage(sig,{x:42,y:y-100,width:Math.min(300,sig.width),height:100});
 // Machine-readable originals preserve the exact legal strings and evidence independently of layout.
 await doc.attach(new TextEncoder().encode(JSON.stringify({record_id:recordId,details,terms,affirmations:CONSENT_ACCEPTANCES,evidence},null,2)), 'signed-evidence.json',{mimeType:'application/json',description:'Exact consent text, candidate details and signing evidence'});
 const pages=doc.getPages(); pages.forEach((p,i)=>p.drawText(`True Lie Detectors & Vetting | ${i+1} of ${pages.length}`,{x:42,y:28,size:8,font,color:rgb(.4,.4,.4)}));
 return doc.save();
}
