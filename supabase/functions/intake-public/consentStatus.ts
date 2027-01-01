// How consent reaches an online request, and the wording shown for it.
export type ConsentMethod = 'uploaded' | 'digital';

type ConsentFile = Record<string, any>;

/** Signed forms uploaded by the submitter, and digital consents linked so far. */
export function countConsentFiles(files: ConsentFile[] | null | undefined): { uploaded: number; digital: number } {
  let uploaded = 0;
  let digital = 0;
  for (const f of files ?? []) {
    if (f?.source === 'candidate_sheet') continue;
    if (f?.online_consent_id) digital++; else uploaded++;
  }
  return { uploaded, digital };
}

/** A request with uploaded forms needs at least one; digital consents may follow later. */
export function consentUploadProblem(method: ConsentMethod | null | undefined, uploadCount: number): string | null {
  if (!method) return 'Choose whether you are uploading signed consent forms or have requested digital consents.';
  if (method === 'uploaded' && uploadCount < 1) {
    return 'Attach the signed consent forms, or choose digital consents if the candidates were asked to complete the online consent.';
  }
  return null;
}

export function consentStatusLabels(input: {
  method?: ConsentMethod | string | null; uploaded: number; digital: number; candidates?: number | null;
}): string[] {
  const labels: string[] = [];
  if (input.uploaded > 0) labels.push('Consent forms linked');
  if (input.digital > 0) {
    const total = input.candidates ?? 0;
    labels.push(total > 1
      ? `${Math.min(input.digital, total)} of ${total} digital consents linked`
      : input.digital === 1 ? 'Digital consent linked' : `${input.digital} digital consents linked`);
  } else if (input.method === 'digital') {
    labels.push('Awaiting to link digital consent');
  }
  return labels;
}

/** Status shown to the client: Requested until an admin processes the request. */
export function requestStatusLabel(stage: 'requested' | 'open' | 'completed'): string {
  return stage === 'requested' ? 'Requested' : stage === 'completed' ? 'Ready for release' : 'In progress';
}
