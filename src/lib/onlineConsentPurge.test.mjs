import {test,expect} from 'bun:test';
import {purgeOnlineConsent} from '../../supabase/functions/_shared/purge-online-consent';
function fake(fail='') {
 const events=[];const record={id:'mock',linked_candidate_id:'candidate',linked_intake_candidate_id:null};
 const file={online_consent_id:'mock',path:'online-consents/mock/consent.pdf',onedrive_item_id:'drive'};
 const admin={
  from(table){let operation='select';const chain={select(){return chain},update(){operation='update';return chain},delete(){operation='delete';return chain},eq(){return chain},contains(){return chain},order(){return chain},gt(){return chain},limit(){return chain},maybeSingle(){return finish()},single(){return finish()},then(resolve,reject){return finish().then(resolve,reject)}};
   async function finish(){events.push(`${table}:${operation}`);if(fail===`${table}:${operation}`)return {error:{code:'mock_failure'}};if(operation!=='select')return {data:null};return {data:table==='online_candidate_consents'?record:table==='manual_risk_candidates'?{submission_id:'submission'}:table==='manual_risk_intakes'?[]:{indemnity_files:[file]}};}return chain;
  },
  storage:{from(bucket){return {async list(folder){events.push(`${bucket}:list`);return {data:[{name:'evidence.png'}]}},async remove(paths){events.push(`${bucket}:remove`);return fail===`${bucket}:remove`?{error:{code:'mock_failure'}}:{data:paths}}}}},
  functions:{async invoke(){events.push('onedrive:remove');return fail==='onedrive:remove'?{data:{success:false}}:{data:{success:true}}}}
 };return {admin,events};
}
test('purge removes OneDrive, both storage copies and attachment metadata before deleting signed records',async()=>{
 const {admin,events}=fake();await purgeOnlineConsent(admin,'mock','Bearer mock');
 expect(events.indexOf('onedrive:remove')).toBeLessThan(events.indexOf('online-candidate-consents:remove'));
 expect(events.indexOf('manual-risk-indemnities:remove')).toBeLessThan(events.indexOf('online_candidate_consents:delete'));
 expect(events.indexOf('manual_risk_submissions:update')).toBeLessThan(events.indexOf('online_candidate_consents:delete'));
 expect(events).toContain('audit_log:delete');expect(events).toContain('online_consent_sessions:delete');
});
for(const failure of ['onedrive:remove','online-candidate-consents:remove','manual-risk-indemnities:remove','manual_risk_submissions:update'])test(`${failure} failure stays retryable and never deletes the signed record`,async()=>{
 const {admin,events}=fake(failure);await expect(purgeOnlineConsent(admin,'mock','Bearer mock')).rejects.toBeDefined();expect(events).not.toContain('online_candidate_consents:delete');expect(events).not.toContain('online_consent_sessions:delete');
});
