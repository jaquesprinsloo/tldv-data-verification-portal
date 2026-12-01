import { describe, it, expect } from "bun:test";
import {
  RegistrationSchema,
  UNDERTAKING_VERSION,
  complianceAllowsAccess,
  shouldResetComplianceGate,
  CLIENT_PROFILE_RETENTION,
  PRIVACY_CONTACT,
} from "./clientCompliancePolicy";
import { UNDERTAKING_TEXT } from "../../supabase/functions/_shared/client-compliance-terms";
const valid = {
  first_name: "Thabo",
  surname: "Mokoena",
  identity_number: "9001015009087",
  company: "Example Ltd",
  position: "Manager",
  phone: "0821234567",
  authority: true,
  privacy: true,
  acceptance: true,
  version: UNDERTAKING_VERSION,
  signature: "data:image/png;base64,abc",
  id_path: "user/id.pdf",
  timezone: "Africa/Johannesburg",
  language: "en-ZA",
};
describe("client profile undertaking rules", () => {
  it("deletes personal registration information when the authorised appointment ends", () => {
    expect(CLIENT_PROFILE_RETENTION).toBe("delete_when_authorised_appointment_ends");
  });
  it("uses the confirmed Information Officer email", () => {
    expect(PRIVACY_CONTACT).toBe("info@preapplicheck.co.za");
    expect(UNDERTAKING_TEXT).toContain("at info@preapplicheck.co.za, preserve relevant evidence");
    expect(UNDERTAKING_TEXT).toContain("Jaques Prinsloo, at info@preapplicheck.co.za.");
    expect(UNDERTAKING_TEXT).not.toContain("jprinsloo-enquiry@outlook.com");
  });
  it("blocks client access until verified and approved", () => {
    for (const status of [undefined, "pending", "rejected"])
      expect(complianceAllowsAccess(["client_facing"], status)).toBe(false);
    expect(complianceAllowsAccess(["client_facing"], "approved")).toBe(true);
  });
  it("leaves staff and master access unchanged", () => {
    expect(complianceAllowsAccess(["admin"])).toBe(true);
    expect(complianceAllowsAccess(["master_admin", "client_facing"])).toBe(
      true,
    );
  });
  for (const field of [
    "first_name",
    "surname",
    "identity_number",
    "company",
    "position",
    "phone",
    "id_path",
  ])
    it(`requires ${field}`, () =>
      expect(
        RegistrationSchema.safeParse({ ...valid, [field]: "" }).success,
      ).toBe(false));
  for (const field of ["authority", "privacy", "acceptance"])
    it(`requires affirmative ${field}`, () =>
      expect(
        RegistrationSchema.safeParse({ ...valid, [field]: false }).success,
      ).toBe(false));
  it("requires a drawn signature", () =>
    expect(
      RegistrationSchema.safeParse({ ...valid, signature: "" }).success,
    ).toBe(false));
  it("requires version 2026-11-30-v4 for new signatures and rejects the superseded version", () => {
    expect(RegistrationSchema.safeParse({ ...valid, version: "2026-11-30-v4" }).success).toBe(true);
    expect(RegistrationSchema.safeParse({ ...valid, version: "2026-11-30-v3" }).success).toBe(false);
  });
  it("accepts complete registration details", () =>
    expect(RegistrationSchema.safeParse(valid).success).toBe(true));
  it("ignores background token refreshes and repeated sign-ins for the same verified user", () => {
    expect(shouldResetComplianceGate("TOKEN_REFRESHED", "user-1", "user-1")).toBe("ignore");
    expect(shouldResetComplianceGate("SIGNED_IN", "user-1", "user-1")).toBe("ignore");
    expect(shouldResetComplianceGate("USER_UPDATED", "user-1", "user-1")).toBe("ignore");
    expect(shouldResetComplianceGate("INITIAL_SESSION", "user-1", null)).toBe("ignore");
  });
  it("rechecks when a new or different user signs in and clears on sign-out", () => {
    expect(shouldResetComplianceGate("SIGNED_IN", "user-1", null)).toBe("recheck");
    expect(shouldResetComplianceGate("SIGNED_IN", "user-2", "user-1")).toBe("recheck");
    expect(shouldResetComplianceGate("SIGNED_OUT", null, "user-1")).toBe("clear");
    expect(shouldResetComplianceGate("SIGNED_OUT", null, null)).toBe("ignore");
  });
});
