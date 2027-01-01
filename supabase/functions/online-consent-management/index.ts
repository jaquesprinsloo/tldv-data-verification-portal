import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2.74.0';
import { z } from 'npm:zod@3.25.76';
import { purgeOnlineConsent } from '../_shared/purge-online-consent.ts';
const Input=z.discriminatedUnion('action',[
 z.object({action:z.literal('purge'),reference:z.string().uuid()}),
 z.object({action:z.literal('purge_submission'),ids:z.array(z.string().uuid()).min(1).max(200)}),
 z.object({action:z.literal('purge_intake'),reference:z.string().uuid()}),
 z.object({action:z.literal('document'),reference:z.string().uuid(),kind:z.enum(['consent_pdf_path','identity_path','selfie_path','signature_path']),download:z.boolean().default(false)}),
]);
const reply=(data:unknown)=>new Response(JSON.stringify(data),{status:200,headers:{...corsHeaders,'Content-Type':'application/json','Cache-Control':'no-store'}});
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return reply({error:'Use the portal controls.'});
 try{
  const authorization=req.headers.get('authorization')||'';
  const caller=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:authorization}}});
  const {data:auth,error:ae}=await caller.auth.getUser(authorization.replace(/^Bearer\s+/i,''));if(ae||!auth.user)return reply({error:'Sign in as a Master Admin.'});
  const {data:master,error:me}=await caller.rpc('is_master_admin',{_user_id:auth.user.id});if(me||master!==true)return reply({error:'Only Master Admin may manage online consents.'});
  const text=await req.text();if(text.length>20000)return reply({error:'Request is too large.'});
  const parsed=Input.safeParse(JSON.parse(text));if(!parsed.success)return reply({error:'Invalid consent request.'});const input=parsed.data;
  const admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  if(input.action==='document'){
   const {data:o,error}=await admin.from('online_candidate_consents').select('*').eq('id',input.reference).single();if(error||!o)return reply({error:'Consent is no longer available.'});
   const {data:url,error:ue}=await admin.storage.from('online-candidate-consents').createSignedUrl(o[input.kind],60,input.download?{download:`${input.kind.replace('_path','')}-${o.id}.${o[input.kind].split('.').pop()}`} : undefined);if(ue||!url)throw ue;
   const {error:le}=await admin.from('online_consent_reviews').insert({consent_id:o.id,target_kind:'evidence',target_id:o.id,action:input.download?'download':'view',reason:input.kind,reviewed_by:auth.user.id});if(le)throw le;
   return reply({url:url.signedUrl});
  }
  let ids:string[]=[];
  if(input.action==='purge')ids=[input.reference];
  else{
   let query=admin.from(input.action==='purge_intake'?'manual_risk_intake_candidates':'manual_risk_candidates').select('id').order('id');
   query=input.action==='purge_intake'?query.eq('intake_id',input.reference):query.in('submission_id',input.ids);
   // Full stable pagination even if the project response cap is lower than requested.
   let cursor:string|null=null;const candidates:string[]=[];
   while(true){let pageQuery=query.limit(200);if(cursor)pageQuery=pageQuery.gt('id',cursor);const {data,error}=await pageQuery;if(error)throw error;if(!data?.length)break;candidates.push(...data.map(c=>c.id));cursor=data[data.length-1].id;}
   for(let n=0;n<candidates.length;n+=100){const {data,error}=await admin.from('online_candidate_consents').select('id').in(input.action==='purge_intake'?'linked_intake_candidate_id':'linked_candidate_id',candidates.slice(n,n+100));if(error)throw error;ids.push(...(data||[]).map(o=>o.id));}
  }
  for(const id of new Set(ids))await purgeOnlineConsent(admin,id,authorization);
  return reply({success:true,removed:ids.length});
 }catch(error){
  console.error("Consent management failed", (error as {code?:string})?.code || "operation_failed");
  return reply({error:'The consent action could not be completed. Retry; a partial deletion is not marked successful.'});
 }
});
