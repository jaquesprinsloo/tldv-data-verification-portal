import { supabase } from '@/integrations/supabase/client';
export async function onlineConsentAction(body: Record<string, unknown>) {
 const {data,error}=await supabase.functions.invoke('online-consent-management',{body});
 if(error||data?.error)throw new Error(data?.error||error?.message||'Consent action failed');
 return data;
}
export async function purgeSubmissionConsents(ids:string[]) {
 for(let n=0;n<ids.length;n+=200)await onlineConsentAction({action:'purge_submission',ids:ids.slice(n,n+200)});
}
