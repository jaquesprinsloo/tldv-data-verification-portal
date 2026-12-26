import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Camera, CheckCircle2, ChevronLeft, ChevronRight, Loader2, ShieldCheck } from 'lucide-react';
import SignatureField from '@/components/compliance/SignatureField';
import logo from '@/assets/tldv-logo-primary.png';
import { CONSENT_ACCEPTANCES, CONSENT_BUCKET, CONSENT_FILE_LIMIT, validateConsentPhase, type ConsentDetails } from '../../supabase/functions/_shared/onlineConsentRules';

type Session = {token:string;session_id:string;terms:{popia_text:string;indemnity_text:string};terms_hash:string;popia_audio_url:string|null;indemnity_audio_url:string|null};
type LocationEvidence = {status:'captured'|'denied'|'timeout'|'unavailable';latitude:number|null;longitude:number|null;accuracy:number|null};
const initialDetails:ConsentDetails={requester_type:'company',requester_name:'',requesting_person:'',first_name:'',surname:'',id_number:'',gender:'',cellphone:'',physical_address:'',previously_convicted:'',conviction_details:''};
async function invoke(body:unknown) {
 const {data,error}=await supabase.functions.invoke('online-candidate-consent',{body});
 if(error)throw new Error('Unable to contact the consent service. Please check your connection and retry.');
 if(data?.error)throw new Error(data.error);
 if(!data)throw new Error('The consent service did not respond. Please retry.');
 return data;
}
function locate():Promise<LocationEvidence> {
 return new Promise(resolve=>{
  const absent=(status:LocationEvidence['status'])=>({status,latitude:null,longitude:null,accuracy:null});
  if(!navigator.geolocation)return resolve(absent('unavailable'));
  navigator.geolocation.getCurrentPosition(p=>resolve({status:'captured',latitude:p.coords.latitude,longitude:p.coords.longitude,accuracy:p.coords.accuracy}),e=>resolve(absent(e.code===1?'denied':e.code===3?'timeout':'unavailable')),{enableHighAccuracy:true,timeout:90000,maximumAge:0});
 });
}
export default function OnlineCandidateConsent() {
 const [session,setSession]=useState<Session|null>(null);
 const [phase,setPhase]=useState(1);
 const [details,setDetails]=useState<ConsentDetails>(initialDetails);
 const [error,setError]=useState('');
 const [popia,setPopia]=useState(false),[indemnity,setIndemnity]=useState(false),[signatureAccepted,setSignatureAccepted]=useState(false);
 const [signature,setSignature]=useState('');
 const [identity,setIdentity]=useState<File|null>(null),[selfie,setSelfie]=useState<File|null>(null);
 const [selfiePreview,setSelfiePreview]=useState('');
 const [cameraStream,setCameraStream]=useState<MediaStream|null>(null);
 const video=useRef<HTMLVideoElement>(null);
 const stream=useRef<MediaStream|null>(null);
 const website=useRef<HTMLInputElement>(null);
 const [reference,setReference]=useState('');
 const [savingLabel,setSavingLabel]=useState('');
 const [termsTab,setTermsTab]=useState<'popia'|'indemnity'>('popia');
 const audio=useRef<HTMLAudioElement>(null);
 const stopCamera=()=>{stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;setCameraStream(null);};
 useEffect(()=>()=>{stream.current?.getTracks().forEach(t=>t.stop());},[]);
 useEffect(()=>{if(cameraStream && video.current){video.current.srcObject=cameraStream;void video.current.play().catch(()=>{});}},[cameraStream]);
 useEffect(()=>{if(!selfie){setSelfiePreview('');return;}const url=URL.createObjectURL(selfie);setSelfiePreview(url);return()=>URL.revokeObjectURL(url);},[selfie]);
 useEffect(()=>{audio.current?.pause();},[termsTab,phase]);
 const start=useMutation({mutationFn:()=>invoke({action:'begin',website:website.current?.value||''}),onSuccess:(s:Session)=>{setSession(s);setError('');},onError:(e:Error)=>setError(e.message)});
 const update=(key:keyof ConsentDetails,value:string)=>setDetails(d=>({...d,[key]:value}));
 const advance=()=>{
  const problem=validateConsentPhase(details,phase) || (phase===3 && (!popia || !indemnity) ? 'Accept both the POPIA Declaration and the Indemnity & Consent before continuing.' : null);
  if(problem){setError(problem);return;}
  setError('');setPhase(p=>p+1);if(phase===3)setSignature('');window.scrollTo({top:0,behavior:'smooth'});
 };
 const chooseFile=(file:File|undefined,kind:'identity'|'selfie')=>{
  if(!file)return;
  const allowed=kind==='identity'?['application/pdf','image/jpeg','image/png']:['image/jpeg','image/png'];
  if(!allowed.includes(file.type)){setError(kind==='identity'?'Use a PDF, JPEG or PNG for your ID copy.':'Use a JPEG or PNG photo of yourself.');return;}
  if(file.size===0 || file.size>CONSENT_FILE_LIMIT){setError('Choose a non-empty file no larger than 10 MB.');return;}
  setError('');if(kind==='identity')setIdentity(file);else{setSelfie(file);stopCamera();}
 };
 const takeSelfie=async()=>{
  setError('');try{const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:720},height:{ideal:720}},audio:false});stream.current=s;setCameraStream(s);}catch{setError('Camera unavailable or permission declined. Please upload a recent clear photo of yourself instead.');}
 };
 const capture=()=>{
  if(!video.current?.videoWidth){setError('The camera is not ready. Please try again.');return;}
  const canvas=document.createElement('canvas');canvas.width=video.current.videoWidth;canvas.height=video.current.videoHeight;
  canvas.getContext('2d')?.drawImage(video.current,0,0);
  canvas.toBlob(blob=>{if(blob)chooseFile(new File([blob],'selfie.jpg',{type:'image/jpeg'}),'selfie');},'image/jpeg',0.85);
 };
 const submit=useMutation({mutationFn:async()=>{
  if(!session || !identity || !selfie || !signature || !popia || !indemnity || !signatureAccepted)throw new Error('Upload your ID copy and photo, draw your signature, and confirm the signing affirmation.');
  for(const p of [1,2]){const problem=validateConsentPhase(details,p);if(problem)throw new Error(problem);}
  stopCamera();setSavingLabel('Uploading private identity evidence…');
  const signatureBlob=await (await fetch(signature)).blob();
  const files=[['identity',identity],['selfie',selfie],['signature',signatureBlob]] as const;
  // Sequential requests prevent competing updates to session upload paths.
  for(const [kind,file] of files){
   const upload=await invoke({action:'upload',token:session.token,kind,content_type:file.type});
   const {error:uploadError}=await supabase.storage.from(CONSENT_BUCKET).uploadToSignedUrl(upload.path,upload.token,file,{contentType:file.type});
   if(uploadError)throw new Error(`Your ${kind} could not be uploaded. Please check your connection and retry.`);
  }
  setSavingLabel('Capturing location… Permission refusal will not stop signing.');
  const location=await locate();
  setSavingLabel('Saving your signed consent…');
  const result=await invoke({action:'submit',token:session.token,details,popia_accepted:popia,indemnity_accepted:indemnity,signature_accepted:signatureAccepted,terms_hash:session.terms_hash,device:{timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,language:navigator.language,platform:navigator.platform,screen:`${screen.width}x${screen.height}`,location}});
  if(!result.success || !result.reference)throw new Error('Signing was not confirmed. Please retry.');
  return result.reference as string;
 },onSuccess:r=>{setReference(r);setError('');setSession(null);setIdentity(null);setSelfie(null);setSignature('');setDetails(initialDetails);window.scrollTo({top:0,behavior:'smooth'});},onError:(e:Error)=>setError(e.message),onSettled:()=>setSavingLabel('')});
 const busy=start.isPending || submit.isPending;
 const textField=(key:keyof ConsentDetails,label:string,maxLength=200,type='text')=><div className="space-y-2" key={key}><Label htmlFor={key}>{label}</Label><Input id={key} value={details[key]} onChange={e=>update(key,e.target.value)} maxLength={maxLength} type={type} className="min-h-11 text-base" autoComplete="off" /></div>;
 const titles=['Who requested this consent?','Your personal details','POPIA & Indemnity','Verify your identity & sign'];
 return <main className="min-h-svh bg-black px-4 py-8 text-foreground"><div className="mx-auto max-w-3xl space-y-5">
  <header className="text-center"><img src={logo} alt="True Lie Detectors & Vetting" className="mx-auto w-56 max-w-full" /><h1 className="mt-5 text-2xl font-semibold text-white">Online candidate consent</h1><p className="mt-2 text-sm text-white/70">Background screening · POPIA Declaration & Indemnity Consent</p></header>
  <Card className="border-border"><CardContent className="p-5 sm:p-8">
  {reference ? <div className="space-y-5 text-center py-8"><CheckCircle2 className="mx-auto h-12 w-12 text-primary" /><h2 className="text-xl font-semibold">Your consent has been submitted</h2><p>Your signed consent and identity documents have been securely saved. You can now close this page.</p><p className="text-sm text-muted-foreground">The person who requested it will arrange your screening submission. This consent does not itself order a check.</p><p className="text-xs break-all">Reference: {reference}</p></div> : !session ? <div className="space-y-5"><ShieldCheck className="h-10 w-10 text-primary" /><h2 className="text-xl font-semibold">Complete your consent in four steps</h2><ol className="list-decimal pl-5 space-y-2">{titles.map(t=><li key={t}>{t}</li>)}</ol><p className="text-sm text-muted-foreground">Have your ID copy and a clear photo of yourself ready. You will read or listen to both documents and draw your signature. Your signing date, time and device details are recorded. Location is requested for evidence, but declining it does not prevent signing.</p><p className="text-sm text-muted-foreground">Allow time to complete all four steps. Your signing session lasts two hours. Unsubmitted details are not saved on this device; reloading starts again.</p><input ref={website} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" /><Button className="min-h-11 w-full" onClick={()=>start.mutate()} disabled={busy}>{busy?<Loader2 className="mr-2 h-4 w-4 animate-spin"/>:null}Start consent</Button></div> : <div className="space-y-6">
  <div><p className="text-xs uppercase tracking-widest text-primary font-semibold">Step {phase} of 4</p><h2 className="mt-2 text-xl font-semibold">{titles[phase-1]}</h2><div className="mt-4 flex gap-2" aria-label={`Step ${phase} of 4`}>{titles.map((t,i)=><div key={t} className={`h-1.5 flex-1 rounded-full ${i<phase?'bg-primary':'bg-muted'}`} />)}</div></div>
  <fieldset disabled={busy} className="space-y-5 min-w-0">
  {phase===1 && <><p className="text-sm text-muted-foreground">Tell us who asked you to complete this online consent.</p><div className="grid grid-cols-2 gap-3">{(['private','company'] as const).map(t=><Button key={t} type="button" variant={details.requester_type===t?'default':'outline'} aria-pressed={details.requester_type===t} onClick={()=>update('requester_type',t)} className="min-h-11">{t==='private'?'Private':'Company'}</Button>)}</div>{textField('requester_name',details.requester_type==='company'?'Company name':'Name of private individual')}{details.requester_type==='company' && textField('requesting_person','Person who requested the consent')}</>}
  {phase===2 && <><p className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">Your first name, surname and ID / passport number must match your identity document exactly.</p><div className="grid sm:grid-cols-2 gap-4">{textField('first_name','First name',100)}{textField('surname','Surname',100)}{textField('id_number','ID / passport number',30)}<div className="space-y-2"><Label htmlFor="gender">Gender</Label><Select value={details.gender} onValueChange={v=>update('gender',v)}><SelectTrigger id="gender" className="min-h-11 text-base"><SelectValue placeholder="Select gender" /></SelectTrigger><SelectContent><SelectItem value="male">Male</SelectItem><SelectItem value="female">Female</SelectItem><SelectItem value="other">Other</SelectItem></SelectContent></Select></div>{textField('cellphone','Cellphone number',30,'tel')}</div><div className="space-y-2"><Label htmlFor="physical_address">Physical address</Label><Textarea id="physical_address" value={details.physical_address} onChange={e=>update('physical_address',e.target.value)} maxLength={1000} className="text-base" /></div><div className="space-y-2"><Label htmlFor="convicted">Have you been convicted previously?</Label><Select value={details.previously_convicted} onValueChange={v=>update('previously_convicted',v)}><SelectTrigger id="convicted" className="min-h-11 text-base"><SelectValue placeholder="Select Yes or No" /></SelectTrigger><SelectContent><SelectItem value="yes">Yes</SelectItem><SelectItem value="no">No</SelectItem></SelectContent></Select></div>{details.previously_convicted==='yes' && <div className="space-y-2"><Label htmlFor="conviction_details">Explain when and why you were convicted</Label><Textarea id="conviction_details" value={details.conviction_details} onChange={e=>update('conviction_details',e.target.value)} maxLength={3000} className="text-base" /></div>}</>}
  {phase===3 && <><div className="flex gap-2"><Button variant={termsTab==='popia'?'default':'outline'} onClick={()=>setTermsTab('popia')} className="min-h-11">POPIA</Button><Button variant={termsTab==='indemnity'?'default':'outline'} onClick={()=>setTermsTab('indemnity')} className="min-h-11">Indemnity & Consent</Button></div><h3 className="font-semibold">{termsTab==='popia'?'POPIA Declaration':'Indemnity & Consent'}</h3>{(termsTab==='popia'?session.popia_audio_url:session.indemnity_audio_url) && <div className="space-y-2"><p className="text-sm text-muted-foreground">Listen to the {termsTab==='popia'?'POPIA':'Indemnity'} audio explainer</p><audio ref={audio} key={termsTab} controls preload="none" className="w-full" src={(termsTab==='popia'?session.popia_audio_url:session.indemnity_audio_url)!} /></div>}<div className="max-h-[420px] overflow-y-auto rounded-md border p-4 whitespace-pre-wrap text-sm leading-relaxed" role="region" aria-label={termsTab==='popia'?'POPIA Declaration text':'Indemnity and consent text'} tabIndex={0}>{termsTab==='popia'?session.terms.popia_text:session.terms.indemnity_text}</div><div className="flex items-start gap-3 p-3 border rounded-md"><Checkbox id="popia_accepted" checked={popia} onCheckedChange={v=>setPopia(v===true)} className="mt-1" /><Label htmlFor="popia_accepted" className="leading-relaxed cursor-pointer">I have read or listened to, and understood, the POPIA Declaration and <span className="font-bold text-primary underline">Accept</span> this declaration.</Label></div><div className="flex items-start gap-3 p-3 border rounded-md"><Checkbox id="indemnity_accepted" checked={indemnity} onCheckedChange={v=>setIndemnity(v===true)} className="mt-1" /><Label htmlFor="indemnity_accepted" className="leading-relaxed cursor-pointer">I have read or listened to, and understood, the Indemnity & Consent and <span className="font-bold text-primary underline">Accept</span> these terms.</Label></div><p className="text-xs text-muted-foreground">Both acceptances are required. Listening does not accept the documents for you.</p></>}
  {phase===4 && <><div className="space-y-2"><Label htmlFor="identity">Upload your ID copy</Label><Input type="file" id="identity" accept="application/pdf,image/jpeg,image/png" className="text-base min-h-11" onChange={e=>chooseFile(e.target.files?.[0],'identity')} /><p className="text-xs text-muted-foreground">PDF, JPEG or PNG · maximum 10 MB{identity?` · Selected: ${identity.name}`:''}</p></div><div className="space-y-3"><Label htmlFor="selfie">Photo of yourself</Label><Input type="file" id="selfie" accept="image/jpeg,image/png" className="text-base min-h-11" onChange={e=>chooseFile(e.target.files?.[0],'selfie')} /><p className="text-xs text-muted-foreground">A recent clear JPEG or PNG · maximum 10 MB{selfie?` · Selected: ${selfie.name}`:''}</p>{selfiePreview && <img src={selfiePreview} alt="Your verification photo" className="max-h-60 max-w-full rounded-md" />}{cameraStream?<div className="space-y-3"><video ref={video} autoPlay playsInline muted className="w-full max-w-sm rounded-md" /><div className="flex gap-2"><Button onClick={capture} className="min-h-11">Capture photo</Button><Button variant="outline" onClick={stopCamera} className="min-h-11">Cancel camera</Button></div></div>:<Button variant="outline" onClick={takeSelfie} className="min-h-11"><Camera className="mr-2 h-4 w-4" />Take photo with camera</Button>}</div><div className="space-y-2"><Label>Draw your signature with your mouse or finger</Label><SignatureField onChange={setSignature} disabled={busy} /><p className="text-xs text-muted-foreground">{signature?'Signature captured':'Draw your signature in the box above.'}</p></div><div className="flex items-start gap-3 p-3 border rounded-md"><Checkbox id="signature_accepted" checked={signatureAccepted} onCheckedChange={v=>setSignatureAccepted(v===true)} className="mt-1"/><Label htmlFor="signature_accepted" className="leading-relaxed cursor-pointer">{CONSENT_ACCEPTANCES.signature}</Label></div><div className="rounded-md bg-primary/5 border border-primary/20 p-3 text-sm space-y-2"><p>When you sign, your ID copy, photo, signature and accepted documents are saved privately together with the signing time, device details and available location. Location is device-supplied evidence, not proof of identity.</p><p>Allow location when prompted for the most accurate available reading. If permission is declined or no signal is available, that is recorded and signing continues.</p></div></>}
  </fieldset>
  <div className="flex justify-between gap-3">{phase>1?<Button variant="outline" className="min-h-11" disabled={busy} onClick={()=>{stopCamera();setSignature('');setError('');setPhase(p=>p-1);window.scrollTo({top:0,behavior:'smooth'});}}><ChevronLeft className="mr-1 h-4 w-4" />Back</Button>:<span/>}{phase<4?<Button className="min-h-11" onClick={advance} disabled={busy}>Continue<ChevronRight className="ml-1 h-4 w-4" /></Button>:<Button className="min-h-11" onClick={()=>{setError('');submit.mutate();}} disabled={busy || !identity || !selfie || !signature || !signatureAccepted}>{busy?<Loader2 className="mr-2 h-4 w-4 animate-spin"/>:null}Sign and submit consent</Button>}</div>{savingLabel && <p role="status" className="text-sm text-muted-foreground">{savingLabel}</p>}
  </div>}
  {error && <p role="alert" className="mt-5 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
  </CardContent></Card><footer className="text-center text-xs text-white/60"><p>True Lie Detectors & Vetting</p><Link to="/privacy-policy" className="inline-flex min-h-11 items-center underline text-white/80">Privacy policy</Link></footer>
 </div></main>;
}
