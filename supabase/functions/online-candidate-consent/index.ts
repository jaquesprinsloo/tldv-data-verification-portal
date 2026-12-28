import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2.74.0';
import { InputSchema } from './schema.ts';
import { CONSENT_BUCKET, CONSENT_ACCEPTANCES, detectConsentFile } from '../_shared/onlineConsentRules.ts';
import { makeConsentPdf } from './pdf.ts';
const hash = async (value: string | Uint8Array) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', typeof value === 'string' ? new TextEncoder().encode(value) : value))).map(n=>n.toString(16).padStart(2,'0')).join('');
const reply = (body:unknown) => new Response(JSON.stringify(body),{status:200,headers:{...corsHeaders,'Content-Type':'application/json','Cache-Control':'no-store'}});
Deno.serve(async req => {
 if(req.method === 'OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method !== 'POST')return reply({error:'Use the online consent form to submit.'});
 let claimedId:string|null=null;
 let admin: ReturnType<typeof createClient> | null = null;
 try {
  const body = await req.text(); if(body.length>30000)return reply({error:'The consent details are too long.'});
  const parsed=InputSchema.safeParse(JSON.parse(body));
  if(!parsed.success)return reply({error:parsed.error.issues[0]?.message || 'Check the required fields.'});
  const input=parsed.data;
  if(input.action === 'delete') {
   const authorization=req.headers.get('authorization')||'';
   const jwt=authorization.replace(/^Bearer\s+/i,'');
   const caller=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:authorization}}});
   const {data:auth,error:authError}=await caller.auth.getUser(jwt);
   if(authError || !auth?.user)return reply({error:'Sign in as a Master Admin to remove a consent.'});
   const {data:role,error:roleError}=await caller.rpc('is_master_admin',{_user_id:auth.user.id});
   if(roleError || role!==true)return reply({error:'Only a Master Admin can remove signed consents.'});
   admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
   const {data:record,error:recordError}=await admin.from('online_candidate_consents').select('id').eq('id',input.reference).maybeSingle();if(recordError)throw recordError;
   for(const folder of [`incoming/${input.reference}`,`signed/${input.reference}`]) {
    const {data:files,error:listError}=await admin.storage.from(CONSENT_BUCKET).list(folder,{limit:100});if(listError)throw listError;
    if(files?.length){const {error:removeError}=await admin.storage.from(CONSENT_BUCKET).remove(files.map(f=>`${folder}/${f.name}`));if(removeError)throw removeError;}
   }
   if(record){const {error}=await admin.from('online_candidate_consents').delete().eq('id',input.reference);if(error)throw error;}
   const {error}=await admin.from('online_consent_sessions').delete().eq('id',input.reference);if(error)throw error;
   return reply({success:true});
  }
  admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  if(input.action === 'begin') {
   const {data:settings,error}=await admin.from('popia_indemnity_settings').select('popia_text,indemnity_text,popia_audio_url,indemnity_audio_url').limit(1).single();
   if(error || !settings?.popia_text?.trim() || !settings?.indemnity_text?.trim())return reply({error:'Consent documents are unavailable. Please contact the person who sent you this link.'});
   const terms={popia_text:settings.popia_text,indemnity_text:settings.indemnity_text};
   const termsHash=await hash(JSON.stringify(terms));
   // Event-driven cleanup: expired unfinished sessions and partial evidence must not accumulate.
   const {data:expired}=await admin.from('online_consent_sessions').select('id,state').lt('expires_at',new Date().toISOString()).order('expires_at').limit(20);
   for(const old of expired||[]) {
    let clean=true;
    const {data:record,error:recordError}=await admin.from('online_candidate_consents').select('id').eq('id',old.id).maybeSingle();
    if(recordError)continue;
    for(const folder of [`incoming/${old.id}`,...(record?[]:[`signed/${old.id}`])]) {
     const {data:files,error:listError}=await admin.storage.from(CONSENT_BUCKET).list(folder,{limit:100});
     if(listError){clean=false;break;}
     if(files?.length){const {error}=await admin.storage.from(CONSENT_BUCKET).remove(files.map(f=>`${folder}/${f.name}`));if(error){clean=false;break;}}
    }
    if(clean)await admin.from('online_consent_sessions').delete().eq('id',old.id);
   }
   const token=crypto.randomUUID().replaceAll('-','');
   const ip=req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unavailable';
   const {data:id,error:sessionError}=await admin.rpc('start_online_consent_session',{_token_hash:await hash(token),_ip_hash:await hash(ip+ Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')),_terms:{...terms,hash:termsHash}});
   if(sessionError)return reply({error:'Too many consent starts, or signing is temporarily unavailable. Please try again later.'});
   const signAudio=async(path:string|null)=>{if(!path)return null;const {data}=await admin.storage.from('employee-documents').createSignedUrl(path.replace(/^\//,''),7200);return data?.signedUrl||null;};
   return reply({token,session_id:id,terms,terms_hash:termsHash,popia_audio_url:await signAudio(settings.popia_audio_url),indemnity_audio_url:await signAudio(settings.indemnity_audio_url)});
  }
  // Possession of the short-lived unpredictable secret authorises only this anonymous signing session.
  const {data:session,error:sessionError}=await admin.from('online_consent_sessions').select('*').eq('token_hash',await hash(input.token)).maybeSingle();
  if(sessionError || !session || new Date(session.expires_at).getTime()<=Date.now())return reply({error:'This signing session has expired. Reopen the link and start again.'});
  if(session.state==='submitted')return input.action==='submit' ? reply({success:true,reference:session.id}) : reply({error:'This consent has already been signed.'});
  if(session.state!=='ready')return reply({error:'Your consent is being saved. Please retry shortly.'});
  if(input.action==='upload') {
   if(input.kind==='signature' && input.content_type!=='image/png')return reply({error:'Draw your signature in the form.'});
   if(input.kind==='selfie' && input.content_type==='application/pdf')return reply({error:'Your photo must be a JPEG or PNG image.'});
   const ext=input.content_type==='application/pdf'?'pdf':input.content_type==='image/png'?'png':'jpg';
   const path=`incoming/${session.id}/${input.kind}.${ext}`;
   const {error:saveError}=await admin.from('online_consent_sessions').update({upload_paths:{...session.upload_paths,[input.kind]:path}}).eq('id',session.id).eq('state','ready');if(saveError)throw saveError;
   const {data,error}=await admin.storage.from(CONSENT_BUCKET).createSignedUploadUrl(path,{upsert:true});if(error)throw error;
   return reply({path,token:data.token});
  }
  if(input.terms_hash!==session.terms.hash)return reply({error:'The accepted documents do not match this signing session. Please start again.'});
  const {data:claimed,error:claimError}=await admin.from('online_consent_sessions').update({state:'processing'}).eq('id',session.id).eq('state','ready').select('id').maybeSingle();
  if(claimError || !claimed)return reply({error:'Your consent is already being saved. Please retry shortly.'});
  claimedId=session.id;
  const readFile=async(kind:string)=>{
   const path=session.upload_paths[kind];if(typeof path!=='string' || !path.startsWith(`incoming/${session.id}/${kind}.`))throw new Error(`Please upload your ${kind} again.`);
   const {data,error}=await admin.storage.from(CONSENT_BUCKET).download(path);if(error || !data)throw new Error(`Please upload your ${kind} again.`);
   const bytes=new Uint8Array(await data.arrayBuffer());const type=detectConsentFile(bytes);
   if(!type || (kind==='selfie' && type==='application/pdf') || (kind==='signature' && type!=='image/png'))throw new Error(`Your ${kind} is not a supported file. Use PDF, JPEG or PNG for the ID, and JPEG or PNG for photos.`);
   return {bytes,type,path};
  };
  const [identity,selfie,signature]=await Promise.all(['identity','selfie','signature'].map(readFile));
  const signedAt=new Date().toISOString();
  const details={...input.details,requesting_person:input.details.requester_type==='company'?input.details.requesting_person:'',conviction_details:input.details.previously_convicted==='yes'?input.details.conviction_details:''};
  const evidence={signed_at_utc:signedAt,request_ip:req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||null,ip_source:'request proxy header; not independently verified',user_agent:req.headers.get('user-agent')||null,declared_device:input.device,location_source:'device supplied, not independent identity verification',affirmations:CONSENT_ACCEPTANCES,terms_sha256:session.terms.hash,identity_sha256:await hash(identity.bytes),selfie_sha256:await hash(selfie.bytes),signature_sha256:await hash(signature.bytes)};
  const pdf=await makeConsentPdf(session.id,details,session.terms,evidence,signature.bytes);
  const extension=(type:string)=>type==='application/pdf'?'pdf':type==='image/png'?'png':'jpg';
  const root=`signed/${session.id}`;
  const paths={identity_path:`${root}/identity.${extension(identity.type)}`,selfie_path:`${root}/selfie.${extension(selfie.type)}`,signature_path:`${root}/signature.png`,consent_pdf_path:`${root}/consent.pdf`};
  const files=[[paths.identity_path,identity.bytes,identity.type],[paths.selfie_path,selfie.bytes,selfie.type],[paths.signature_path,signature.bytes,signature.type],[paths.consent_pdf_path,pdf,'application/pdf']] as const;
  for(const [path,bytes,type] of files){const {error}=await admin.storage.from(CONSENT_BUCKET).upload(path,bytes,{contentType:type,upsert:true});if(error)throw error;}
  const {error:insertError}=await admin.from('online_candidate_consents').insert({id:session.id,session_id:session.id,...details,previously_convicted:details.previously_convicted==='yes',terms_snapshot:{popia_text:session.terms.popia_text,indemnity_text:session.terms.indemnity_text},terms_hash:session.terms.hash,...paths,evidence:{...evidence,pdf_sha256:await hash(pdf)},signed_at:signedAt});if(insertError)throw insertError;
  const {error:finalError}=await admin.from('online_consent_sessions').update({state:'submitted'}).eq('id',session.id);if(finalError)throw finalError;
  claimedId=null;
  // Staging files are never the immutable signed evidence and are removed after a successful save.
  await admin.storage.from(CONSENT_BUCKET).remove([identity.path,selfie.path,signature.path]);
  return reply({success:true,reference:session.id});
 } catch(error) {
  if(claimedId && admin) {
   const {data:record}=await admin.from('online_candidate_consents').select('id').eq('id',claimedId).maybeSingle();
   await admin.from('online_consent_sessions').update({state:record?'submitted':'ready'}).eq('id',claimedId);
   if(record)return reply({success:true,reference:record.id});
  }
  // Never log bodies, candidate information, tokens or uploaded files.
  const message=error instanceof Error && error.message.startsWith('Please upload') || error instanceof Error && error.message.startsWith('Your ') ? (error as Error).message : 'Your consent could not be saved. Please retry. Nothing has been submitted as a check.';
  return reply({error:message});
 }
});
