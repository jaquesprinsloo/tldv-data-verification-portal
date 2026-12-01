export const UNDERTAKING_VERSION = "2026-11-30-v4";
export const CLIENT_PROFILE_RETENTION = "delete_when_authorised_appointment_ends";
export const PRIVACY_CONTACT = "jprinsloo-enquiry@outlook.com";
export const INFORMATION_OFFICER = "Jaques Prinsloo";
export const UNDERTAKING_TITLE =
  "Client Portal POPIA, Confidentiality and Authorised-Use Undertaking";
export const UNDERTAKING_SECTIONS = [
  [
    "Parties and capacity",
    "This undertaking is given to True Lie Detectors & Vetting (Pty) Ltd (TLDV) by the named account holder in their personal capacity and as an authorised representative of their employer. The account holder confirms their employer, position and authority to request screening and receive results. Access is personal, limited to authorised business purposes, and subject to TLDV approval.",
  ],
  [
    "Privacy notice for your registration",
    "TLDV collects your names as on your identity document, identity/passport number, identity copy, employer, position, work contact details, signature and electronic signing evidence to establish identity, authorisation, accountability and portal security. Providing these details is necessary for this restricted portal; you may decline, but access cannot be granted. Information is not collected for marketing. Identity copies are checked by a master administrator; upload alone is not proof of verification.",
  ],
  [
    "Lawful screening and candidate information",
    "I will request only relevant checks for a legitimate, specified employment or vetting purpose and ensure an appropriate lawful basis under POPIA. Where consent is relied on, I will obtain informed, specific consent before submitting information and retain evidence of it. I will ensure candidates receive a privacy notice and required authorisation for each check, and that candidates are presented with and sign TLDV's current candidate consent form before any screening request is submitted. Special personal information, criminal information and children's information require the additional protections and authorisations applicable by law; this undertaking is not candidate consent and does not authorise unrestricted screening.",
  ],
  [
    "Accuracy, fairness and purpose limitation",
    "I will capture each candidate's ID number, names and surname exactly as shown on their identity document, submit accurate and necessary information, and promptly correct errors. I will use results only for the disclosed purpose, review findings fairly, allow relevant clarification and correction, and not rely solely on an automated score for a decision with legal or substantial effects. Screening findings are not a guarantee of suitability or a substitute for lawful decision-making.",
  ],
  [
    "Confidentiality and secure handling",
    "I will keep my password and emailed sign-in codes private; not share my profile; use secure devices; sign out when finished; and prevent unauthorised viewing. Reports, indemnities and downloaded files remain confidential personal information. I will share them only with authorised recipients who need them for the stated purpose, store them securely, avoid public links or personal/unapproved channels, and securely delete unnecessary copies. Batch documents can contain information for multiple people and must not be disclosed wholesale to an unauthorised recipient.",
  ],
  [
    "Roles, recipients and cross-border safeguards",
    "TLDV and the employer remain responsible for their own processing obligations; whether TLDV acts as responsible party or operator depends on the particular processing and applicable agreement. Authorised TLDV personnel and contracted hosting, storage and verification providers may process information only as needed and under appropriate confidentiality and security arrangements. Any operator agreement or cross-border transfer must satisfy POPIA, including section 72 where applicable. I acknowledge that candidate information may be stored and processed outside South Africa as disclosed in TLDV's candidate consent form, and that I will ensure candidates receive that form. This undertaking does not replace those agreements or authorise unrestricted transfers.",
  ],
  [
    "Security incidents and access changes",
    "I will immediately report suspected unauthorised access, loss, disclosure or misuse to TLDV at jprinsloo-enquiry@outlook.com, preserve relevant evidence and cooperate with containment. Statutory notifications to the Information Regulator and affected persons remain the responsibility of the applicable responsible party under section 22. I will promptly report changes to employment, position or authority so access can be reviewed or revoked.",
  ],
  [
    "Retention and data-subject rights",
    "All personal information associated with this profile holder must be permanently deleted once they are no longer assigned to the position requiring system access. The employer or profile holder must promptly notify TLDV of that change. A master administrator must end the appointment and delete the profile, including login access, identity details and copies, signatures, signed undertakings, electronic signing evidence and profile activity records. Removing only the client-facing role is not sufficient. Operational screening records belonging to other candidates are not the departing profile holder's registration information and are not deleted by ending this appointment. You may request access or correction, object where permitted, or request deletion by contacting TLDV's Information Officer, Jaques Prinsloo, at jprinsloo-enquiry@outlook.com. This undertaking does not waive statutory rights or obligations. Complaints may be made to South Africa's Information Regulator at inforegulator.org.za.",
  ],
  [
    "Limited indemnity; no waiver of statutory rights",
    "To the extent permitted by law, I accept responsibility for my own unlawful or unauthorised use or disclosure and undertake to indemnify TLDV against proven direct losses caused by my wilful misconduct or negligent breach of this undertaking. This excludes losses caused by TLDV's own negligence, wilful misconduct or statutory breach, and does not waive any POPIA rights, remedies or duties. Employer liability is not assumed merely by this signature unless I have lawful authority to bind the employer.",
  ],
  [
    "Electronic signature and evidence",
    "I have read and understood this undertaking, confirm the supplied details and ID copy are mine, and intend my drawn signature and submission to record my acceptance. I agree to electronic execution and storage under the Electronic Communications and Transactions Act, where applicable. TLDV records the server UTC signing time, authenticated profile ID and email, available request IP information, browser user-agent, declared browser language/timezone, document version and SHA-256 integrity hashes of the undertaking, signature and ID copy. Some device details are browser supplied and IP information may reflect a proxy; they are supporting evidence, not conclusive proof of identity or an accredited advanced electronic signature.",
  ],
] as const;
export const UNDERTAKING_TEXT =
  UNDERTAKING_TITLE +
  "\nVersion: " +
  UNDERTAKING_VERSION +
  "\n\n" +
  UNDERTAKING_SECTIONS.map(([h, t]) => h + "\n" + t).join("\n\n");
