import { z } from 'npm:zod@3.25.76';
import { validateConsentPhase } from '../_shared/onlineConsentRules.ts';
export const DetailsSchema = z.object({
 requester_type: z.enum(['private','company']), requester_name: z.string().trim().min(1).max(200), requesting_person: z.string().trim().max(200).default(''),
 first_name: z.string().trim().min(1).max(100), surname: z.string().trim().min(1).max(100), id_number: z.string().trim().regex(/^[A-Za-z0-9]{5,30}$/), gender: z.enum(['male','female','other']),
 cellphone: z.string().trim().min(7).max(30), physical_address: z.string().trim().min(1).max(1000), previously_convicted: z.enum(['yes','no']), conviction_details: z.string().trim().max(3000).default(''),
}).superRefine((d,ctx) => {
 for (const phase of [1,2]) { const error = validateConsentPhase(d,phase); if (error) ctx.addIssue({code: z.ZodIssueCode.custom,message:error}); }
});
const Token = z.string().regex(/^[a-f0-9]{32}$/);
const Location = z.object({status: z.enum(['captured','denied','unavailable','timeout']), latitude: z.number().min(-90).max(90).nullable(), longitude: z.number().min(-180).max(180).nullable(), accuracy: z.number().min(0).nullable()}).superRefine((v,c) => {if(v.status === 'captured' && (v.latitude === null || v.longitude === null || v.accuracy === null)) c.addIssue({code:z.ZodIssueCode.custom,message:'Captured location requires coordinates and accuracy.'});});
export const InputSchema = z.discriminatedUnion('action', [
 z.object({action:z.literal('delete'),reference:z.string().uuid()}),
 z.object({action:z.literal('begin'), website:z.string().max(0).optional()}),
 z.object({action:z.literal('upload'), token:Token, kind:z.enum(['identity','selfie','signature']), content_type:z.enum(['application/pdf','image/jpeg','image/png'])}),
 z.object({action:z.literal('submit'), token:Token, details:DetailsSchema,
  popia_accepted:z.literal(true), indemnity_accepted:z.literal(true), signature_accepted:z.literal(true), terms_hash:z.string().regex(/^[a-f0-9]{64}$/),
  device:z.object({timezone:z.string().max(100),language:z.string().max(100),platform:z.string().max(200),screen:z.string().max(50),location:Location}),
 }),
]);
