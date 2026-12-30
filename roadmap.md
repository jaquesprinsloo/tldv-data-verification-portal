- [x] Add master Examiner Portal and active profile list.
- [x] Restore PTVS pending checks; verified all 22 appear, including 5 already invoiced in Ballito, and selecting one opens the separate PTVS invoice form without saving an invoice. Seven regression tests pass.
- [x] Correct dashboard statement pagination; verified all 1,843 lines, 913 matched candidates and 50 without matches. Supplier cost R78,059, charges R106,810 and profit R28,751 agree with saved records and current pricing; pagination regression tests pass.
- [x] Move single/batch selection before store selection; verified both paths, back navigation preserving data, store-specific preselection and phone layout without sending requests.
- [x] Add dashboard return throughout the shared submission page; verified signed-in single/batch display, batch-to-store and return without window closure. Current injected session is master, so customer-session entry remains unverified.
- [x] Add private shared education/training/interview library and examiner access.
- [x] Verify master upload/view/delete flow and access-rule tests. Examiner-session end-to-end verification unavailable: no examiner login profiles currently exist.
- [x] Hide internal/test accounts and add searchable submission account selection.
- [x] Allow client-facing profiles to create accounts using the existing account fields; account creation/readback verified with master session.
- [x] Check processed request account linkage and pending/released filters; preserve invoiced client history and both OneDrive copy references.
- [x] Verify client-facing submission, master processing/release, internal/shared OneDrive copies, client search/download, and searchable history after invoicing using admin@tldv.co.za. Remove mock intake, submission, candidate, invoice batch, test-specific audit rows, uploaded consent, and both OneDrive folders; delivered test emails remain in the recipient mailbox.
- [x] Make sign-out immediate and verify closing/reopening cannot restore the session.
- [x] Fit portal cards in smaller desktop app windows and replace stale app-shell caching; worker cache-isolation test passes. Installed-device update confirmation awaits publishing.
- [x] Match the admin password reset and one-time code emails to the welcome email.
- [ ] Brand the sign-in page’s Forgot Password email once a managed email domain is configured.
- [x] Confirm password setup and guide users to install and reopen the desktop app; checked password save, sign-out, and installation guidance in preview.
- [x] Start sign-in with a blank email field and require password before the client-facing email code in the new sign-in screen; verified staff sign-in and client code screen.
- [ ] Confirm client code delivery and complete sign-in after publishing with a client-facing inbox.
- [x] Add mandatory client-facing POPIA undertaking, identity upload, signature evidence, and master profile retrieval; verified real mock signing, PDF/ID download, blocked direct reads, master approval and client access. Temporary test profile and files removed.
- [x] Name Jaques Prinsloo as Information Officer, retaining the existing privacy email.
- [ ] Legal review of the undertaking remains with the Information Officer; retention is confirmed as deletion when the authorised appointment ends.

- [x] Apply confirmed appointment-end deletion policy and admin@tldv.co.za privacy contact to versioned client registration; master End appointment action purges personal evidence and activity records after disabling access.

- [x] Stage 2: Excel-only import and original template download; byte-for-byte template and candidate population verified.
- [x] Stage 2: Original sheet upload/download and styled generated download verified using a temporary test profile and mocked waiting records; no real submission or confirmation email sent.

- [x] Stage 3: Build the universal four-phase candidate consent page and share link.
- [x] Stage 3: Secure private uploads, server-validated acceptance, signed PDF and evidence storage.
- [x] Stage 3: Verify validation, public isolation, signing and page behaviour.
- [ ] Stage 4: Master Online Consents waiting tab, evidence retrieval and near-match review.
- [ ] Stage 4: Exact matching at intake and operational candidate creation; preserve linked indemnity downloads.
- [ ] Stage 4: Permanent evidence purge, audit history and end-to-end/security tests.

- Stage 3 tested with a temporary test profile and mock identity files: real signing, PDF retrieval, denied location, public isolation, retry and full cleanup passed. Camera capture and physical-device audio playback were not exercised.
