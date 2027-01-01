import { CONSENT_BUCKET } from './onlineConsentRules.ts';
/** Retryable, files-first purge. Never report success after partial deletion. */
export async function purgeOnlineConsent(admin: any, reference: string, authorization: string) {
 const {data:o,error}=await admin.from('online_candidate_consents').select('*').eq('id',reference).maybeSingle(); if(error)throw error;
 // Resolve attachment parents before changing linkage or deleting evidence.
 const parents: {table:string;id:string}[]=[];
 if(o?.linked_candidate_id){const {data:c,error:e}=await admin.from('manual_risk_candidates').select('submission_id').eq('id',o.linked_candidate_id).maybeSingle();if(e)throw e;if(c)parents.push({table:'manual_risk_submissions',id:c.submission_id});}
 if(o?.linked_intake_candidate_id){const {data:c,error:e}=await admin.from('manual_risk_intake_candidates').select('intake_id').eq('id',o.linked_intake_candidate_id).maybeSingle();if(e)throw e;if(c)parents.push({table:'manual_risk_intakes',id:c.intake_id});}
 if(o){const {error:stateError}=await admin.from('online_candidate_consents').update({status:'deleting'}).eq('id',reference);if(stateError)throw stateError;}
 // A processed intake can retain the original attachment metadata even after transfer.
 const {data:intakes,error:ie}=await admin.from('manual_risk_intakes').select('id').contains('indemnity_files',JSON.stringify([{online_consent_id:reference}]));if(ie)throw ie;
 for(const i of intakes||[])if(!parents.some(p=>p.table==='manual_risk_intakes'&&p.id===i.id))parents.push({table:'manual_risk_intakes',id:i.id});
 for(const p of parents){
  const {data:r,error:e}=await admin.from(p.table).select('indemnity_files').eq('id',p.id).single();if(e)throw e;
  for(const f of r.indemnity_files||[])if(f.online_consent_id===reference){for(const itemId of [f.onedrive_item_id,f.shared_onedrive_item_id])if(itemId){const {data,error:de}=await admin.functions.invoke('upload-manual-risk-to-onedrive',{headers:{Authorization:authorization},body:{action:'delete',itemId}});if(de||!data?.success)throw new Error('A OneDrive copy could not be removed. Retry the deletion.');}}
 }
 for(const folder of [`incoming/${reference}`,`signed/${reference}`]){
  const {data:files,error:e}=await admin.storage.from(CONSENT_BUCKET).list(folder,{limit:100});if(e)throw e;
  if(files?.length){const {error:re}=await admin.storage.from(CONSENT_BUCKET).remove(files.map((f:any)=>`${folder}/${f.name}`));if(re)throw re;}
 }
 const {error:copyError}=await admin.storage.from('manual-risk-indemnities').remove([`online-consents/${reference}/consent.pdf`]);if(copyError)throw copyError;
 for(const p of parents){
  const {data:r,error:e}=await admin.from(p.table).select('indemnity_files').eq('id',p.id).single();if(e)throw e;
  const {error:ue}=await admin.from(p.table).update({indemnity_files:(r.indemnity_files||[]).filter((f:any)=>f.online_consent_id!==reference)}).eq('id',p.id);if(ue)throw ue;
  // Existing general audit snapshots contain the removed attachment's personal name.
  const {error:ae}=await admin.from('audit_log').delete().eq('record_id',p.id);if(ae)throw ae;
 }
 const {error:ce}=await admin.from('online_candidate_consents').delete().eq('id',reference);if(ce)throw ce;
 const {error:se}=await admin.from('online_consent_sessions').delete().eq('id',reference);if(se)throw se;
}
