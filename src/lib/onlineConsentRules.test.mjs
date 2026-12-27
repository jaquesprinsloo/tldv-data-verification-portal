import { describe, test, expect } from 'bun:test';
import { validateConsentPhase, detectConsentFile, CONSENT_FILE_LIMIT, CONSENT_ACCEPTANCES } from '../../supabase/functions/_shared/onlineConsentRules';
const valid={requester_type:'company',requester_name:'Example company',requesting_person:'Jane Requester',first_name:'Thabo',surname:'Mokoena',id_number:'0010105009087',gender:'male',cellphone:'0821234567',physical_address:'1 Example Road, Durban',previously_convicted:'no',conviction_details:''};
describe('universal candidate consent rules',()=>{
 test('company request requires the person who sent it',()=>{expect(validateConsentPhase({...valid,requesting_person:''},1)).toContain('person');});
 test('private request needs the individual but not a company contact',()=>{expect(validateConsentPhase({...valid,requester_type:'private',requesting_person:''},1)).toBeNull();expect(validateConsentPhase({...valid,requester_type:'private',requester_name:''},1)).toContain('individual');});
 for(const key of ['first_name','surname','id_number','gender','cellphone','physical_address'])test(`${key} is mandatory`,()=>expect(validateConsentPhase({...valid,[key]:''},2)).not.toBeNull());
 test('previous convictions require when and why',()=>{expect(validateConsentPhase({...valid,previously_convicted:'yes'},2)).toContain('when and why');expect(validateConsentPhase({...valid,previously_convicted:'yes',conviction_details:'2018, theft conviction'},2)).toBeNull();});
 test('candidate must choose yes or no for convictions',()=>expect(validateConsentPhase({...valid,previously_convicted:''},2)).not.toBeNull());
 test('identity numbers retain leading zeroes and support passports',()=>{expect(validateConsentPhase(valid,2)).toBeNull();expect(valid.id_number).toBe('0010105009087');expect(validateConsentPhase({...valid,id_number:'A12345678'},2)).toBeNull();});
 test('phone and identity formats are checked',()=>{expect(validateConsentPhase({...valid,cellphone:'invalid'},2)).not.toBeNull();expect(validateConsentPhase({...valid,id_number:'900 123'},2)).not.toBeNull();});
 test('supported private files are PDF JPEG and PNG',()=>{expect(detectConsentFile(new Uint8Array([37,80,68,70,45,49,46,55]))).toBe('application/pdf');expect(detectConsentFile(new Uint8Array([137,80,78,71,13,10,26,10]))).toBe('image/png');expect(detectConsentFile(new Uint8Array([255,216,255,0,0,0,0,0]))).toBe('image/jpeg');expect(detectConsentFile(new TextEncoder().encode('<script>bad</script>'))).toBeNull();});
 test('10 MB is the maximum size per evidence file',()=>{const bytes=new Uint8Array(CONSENT_FILE_LIMIT+1);bytes.set([137,80,78,71,13,10,26,10]);expect(detectConsentFile(bytes)).toBeNull();});
 test('consent and signature affirmations remain separate',()=>{expect(Object.keys(CONSENT_ACCEPTANCES)).toEqual(['popia','indemnity','signature']);});
});
