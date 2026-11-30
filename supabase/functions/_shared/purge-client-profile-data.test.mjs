import { describe, expect, it } from 'bun:test';
import { purgeClientProfileData } from './purge-client-profile-data.ts';
describe('appointment-end profile purge',()=>{
 it('removes all holder identity evidence, access and activity rows without deleting other candidate records',async()=>{
  const calls=[];const client={from:table=>({delete:()=>({eq:async(column,value)=>{calls.push([table,column,value]);return {error:null};}})})};
  await purgeClientProfileData(client,'holder-id');
  for(const table of ['client_facing_audit_log','manual_risk_access_log','report_access_log','client_compliance_access_log','user_badge_state','user_permissions','account_access','client_profile_compliance']) expect(calls.some(c=>c[0]===table&&c[2]==='holder-id')).toBe(true);
  expect(calls.filter(c=>c[0]==='audit_log')).toHaveLength(4);
  expect(calls.some(c=>['manual_risk_candidates','manual_risk_submissions','polygraph_reports'].includes(c[0]))).toBe(false);
 });
 it('fails rather than claiming successful deletion when personal records cannot be removed',async()=>{
  const client={from:()=>({delete:()=>({eq:async()=>({error:'denied'})})})};
  await expect(purgeClientProfileData(client,'holder-id')).rejects.toThrow('Access remains disabled');
 });
});
