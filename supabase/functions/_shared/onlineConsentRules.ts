export const CONSENT_BUCKET = 'online-candidate-consents';
export const CONSENT_FILE_LIMIT = 10 * 1024 * 1024;
export const CONSENT_ACCEPTANCES = {
  popia: 'I have read or listened to, and understood, the POPIA Declaration and Accept this declaration.',
  indemnity: 'I have read or listened to, and understood, the Indemnity & Consent and Accept these terms.',
  signature: 'I confirm that the details, ID copy and photo are mine and intend my drawn signature to record my acceptance of both documents.',
};
export type ConsentDetails = {
 requester_type: 'private' | 'company'; requester_name: string; requesting_person: string;
 first_name: string; surname: string; id_number: string; gender: string;
 cellphone: string; physical_address: string; previously_convicted: '' | 'yes' | 'no'; conviction_details: string;
};
export function validateConsentPhase(details: ConsentDetails, phase: number): string | null {
 if (phase === 1) {
  if (!['private','company'].includes(details.requester_type)) return 'Choose Private or Company.';
  if (!details.requester_name.trim()) return details.requester_type === 'company' ? 'Enter the company name.' : 'Enter the name of the private individual.';
  if (details.requester_type === 'company' && !details.requesting_person.trim()) return 'Enter the name of the person who requested the consent.';
 }
 if (phase === 2) {
  for (const [key,label] of Object.entries({first_name:'First name',surname:'Surname',id_number:'ID / passport number',gender:'Gender',cellphone:'Cellphone number',physical_address:'Physical address'})) {
   if (!details[key as keyof ConsentDetails]?.toString().trim()) return `${label} is required.`;
  }
  if (!/^[a-zA-Z0-9]{5,30}$/.test(details.id_number.trim())) return 'Enter an ID or passport number using 5–30 letters or digits, without spaces.';
  if (!['male','female','other'].includes(details.gender)) return 'Choose a gender.';
  if (!/^[+\d\s()-]{7,30}$/.test(details.cellphone.trim())) return 'Enter a valid cellphone number.';
  if (!['yes','no'].includes(details.previously_convicted)) return 'Confirm whether you have been convicted previously.';
  if (details.previously_convicted === 'yes' && !details.conviction_details.trim()) return 'Explain when and why you were convicted.';
 }
 return null;
}
export function detectConsentFile(bytes: Uint8Array): string | null {
 if (bytes.length < 8 || bytes.length > CONSENT_FILE_LIMIT) return null;
 if (String.fromCharCode(...bytes.slice(0,5)) === '%PDF-') return 'application/pdf';
 if ([137,80,78,71,13,10,26,10].every((n,i) => bytes[i] === n)) return 'image/png';
 if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
 return null;
}
