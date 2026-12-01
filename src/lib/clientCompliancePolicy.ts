import { z } from "zod";

import { UNDERTAKING_VERSION } from "../../supabase/functions/_shared/client-compliance-terms";
export * from "../../supabase/functions/_shared/client-compliance-terms";
export const RegistrationSchema = z.object({
  first_name: z.string().trim().min(1).max(100),
  surname: z.string().trim().min(1).max(100),
  identity_number: z
    .string()
    .trim()
    .min(5)
    .max(30)
    .regex(/^[A-Za-z0-9 -]+$/),
  company: z.string().trim().min(2).max(200),
  position: z.string().trim().min(2).max(150),
  phone: z.string().trim().min(6).max(30),
  authority: z.literal(true),
  privacy: z.literal(true),
  acceptance: z.literal(true),
  version: z.literal(UNDERTAKING_VERSION),
  signature: z.string().startsWith("data:image/png;base64,").max(500000),
  id_path: z.string().min(1).max(250),
  timezone: z.string().max(100),
  language: z.string().max(50),
});
export function needsClientCompliance(roles: string[]) {
  return roles.includes("client_facing") && !roles.includes("master_admin");
}
export function complianceAllowsAccess(roles: string[], status?: string) {
  return !needsClientCompliance(roles) || status === "approved";
}
export function shouldResetComplianceGate(
  event: string,
  sessionUserId: string | null | undefined,
  verifiedUserId: string | null,
): "ignore" | "clear" | "recheck" {
  if (event === "INITIAL_SESSION") return "ignore";
  if (event === "SIGNED_OUT" || !sessionUserId) {
    return verifiedUserId ? "clear" : "ignore";
  }
  if (sessionUserId === verifiedUserId) return "ignore";
  return "recheck";
}
