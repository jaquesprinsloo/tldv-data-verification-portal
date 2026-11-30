import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2.95.0/cors";
import { PDFDocument, StandardFonts, rgb } from "npm:pdf-lib@1.17.1";
import { z } from "npm:zod@3.25.76";
import {
  RegistrationSchema,
  UNDERTAKING_TEXT,
  UNDERTAKING_VERSION,
  needsClientCompliance,
} from "../_shared/client-compliance-policy.ts";
const BUCKET = "client-profile-compliance";
const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
const hash = async (value: Uint8Array | string) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        typeof value === "string" ? new TextEncoder().encode(value) : value,
      ),
    ),
  )
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
const Action = z.object({
  action: z.enum(["status", "submit", "list", "file", "review"]),
  user_id: z.string().uuid().optional(),
  id: z.string().uuid().optional(),
  kind: z.enum(["id", "pdf"]).optional(),
  decision: z.enum(["approved", "rejected"]).optional(),
  note: z.string().trim().max(2000).optional(),
  identity_verified: z.boolean().optional(),
});
Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response(null, { headers: corsHeaders });
  const admin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } },
  );
  try {
    const {
      data: { user },
      error: authError,
    } = await admin.auth.getUser(
      (req.headers.get("Authorization") ?? "").replace(/^Bearer /, ""),
    );
    if (authError || !user)
      return json({ error: "Please sign in to continue." });
    const raw = await req.json();
    const action = Action.parse(raw);
    const { data: roles, error: roleError } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);
    if (roleError) throw roleError;
    const roleNames = (roles ?? []).map((r) => r.role);
    const master = roleNames.includes("master_admin");
    if (action.action === "status") {
      const required = needsClientCompliance(roleNames);
      const { data, error } = await admin
        .from("client_profile_compliance")
        .select("id,status,signed_at,review_note")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return json({ required, registration: data, email: user.email });
    }
    if (["list", "file", "review"].includes(action.action) && !master)
      return json({
        error:
          "Only master admins can retrieve or verify registration records.",
      });
    if (action.action === "list") {
      if (!action.user_id) return json({ error: "Select a profile." });
      const { data, error } = await admin
        .from("client_profile_compliance")
        .select(
          "id,user_id,first_name,surname,company,position,email,phone,status,signed_at,document_version,document_hash,pdf_hash,id_hash,signature_hash,evidence,reviewed_at,review_note",
        )
        .eq("user_id", action.user_id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return json({ records: data });
    }
    if (action.action === "file" || action.action === "review") {
      if (!action.id) return json({ error: "Select a signed registration." });
      const { data: record, error } = await admin
        .from("client_profile_compliance")
        .select("*")
        .eq("id", action.id)
        .single();
      if (error) throw error;
      if (action.action === "file") {
        if (!action.kind) return json({ error: "Select a document." });
        const { data: link, error: linkError } = await admin.storage
          .from(BUCKET)
          .createSignedUrl(
            action.kind === "id" ? record.id_path : record.pdf_path,
            60,
          );
        if (linkError) throw linkError;
        const { error: logError } = await admin
          .from("client_compliance_access_log")
          .insert({
            registration_id: record.id,
            actor_id: user.id,
            action: `retrieve_${action.kind}`,
          });
        if (logError) throw logError;
        return json({ url: link.signedUrl });
      }
      if (!action.decision || record.status !== "pending")
        return json({ error: "Only pending registrations can be reviewed." });
      if (action.decision === "approved" && !action.identity_verified)
        return json({
          error:
            "Confirm that the ID copy matches the supplied details and the appointment is authorised.",
        });
      if (action.decision === "rejected" && !action.note)
        return json({
          error: "Give a reason so the person can correct their registration.",
        });
      const { error: logError } = await admin
        .from("client_compliance_access_log")
        .insert({
          registration_id: record.id,
          actor_id: user.id,
          action: action.decision,
        });
      if (logError) throw logError;
      const { data: updated, error: updateError } = await admin
        .from("client_profile_compliance")
        .update({
          status: action.decision,
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
          review_note: action.note ?? null,
        })
        .eq("id", record.id)
        .eq("status", "pending")
        .select("id")
        .single();
      if (updateError || !updated)
        throw updateError ?? new Error("Already reviewed.");
      return json({ success: true });
    }
    if (!needsClientCompliance(roleNames))
      return json({
        error: "This registration is for client-facing profiles only.",
      });
    const input = RegistrationSchema.parse(raw.registration);
    const { data: existing, error: existingError } = await admin
      .from("client_profile_compliance")
      .select("id")
      .eq("user_id", user.id)
      .in("status", ["pending", "approved"])
      .maybeSingle();
    if (existingError) throw existingError;
    if (existing)
      return json({ error: "Your undertaking has already been submitted." });
    if (
      !input.id_path.startsWith(`${user.id}/identity/`) ||
      input.id_path.includes("..")
    )
      return json({ error: "Invalid identity document." });
    const { data: idBlob, error: idError } = await admin.storage
      .from(BUCKET)
      .download(input.id_path);
    if (idError || !idBlob)
      throw new Error("Upload your ID copy before signing.");
    const idBytes = new Uint8Array(await idBlob.arrayBuffer());
    const pdf =
      idBytes[0] === 37 &&
      idBytes[1] === 80 &&
      idBytes[2] === 68 &&
      idBytes[3] === 70;
    const png =
      idBytes[0] === 137 &&
      idBytes[1] === 80 &&
      idBytes[2] === 78 &&
      idBytes[3] === 71;
    const jpg = idBytes[0] === 255 && idBytes[1] === 216 && idBytes[2] === 255;
    if (
      !idBytes.length ||
      idBytes.length > 10 * 1024 * 1024 ||
      (!pdf && !png && !jpg)
    )
      return json({
        error: "Provide a genuine PDF, JPG or PNG identity copy up to 10 MB.",
      });
    const sigBytes = Uint8Array.from(
      atob(input.signature.split(",")[1] ?? ""),
      (c) => c.charCodeAt(0),
    );
    const recordId = crypto.randomUUID();
    const root = `${user.id}/signed/${recordId}`;
    const signedAt = new Date().toISOString();
    const [documentHash, idHash, signatureHash] = await Promise.all([
      hash(UNDERTAKING_TEXT),
      hash(idBytes),
      hash(sigBytes),
    ]);
    const evidence = {
      server_utc: signedAt,
      authenticated_user_id: user.id,
      authenticated_email: user.email,
      last_sign_in_at: user.last_sign_in_at,
      request_ip:
        req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      ip_source: "request x-forwarded-for; proxy may apply",
      user_agent: req.headers.get("user-agent") ?? null,
      declared_timezone: input.timezone,
      declared_language: input.language,
      authority: true,
      privacy: true,
      acceptance: true,
    };
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    let page = doc.addPage([595, 842]);
    let y = 790;
    const clean = (v: string) => v.replace(/[^\x20-\x7e\n]/g, "-");
    const line = (text: string, strong = false) => {
      const words = clean(text).split(/\s+/);
      let current = "";
      for (const word of words) {
        const next = current ? current + " " + word : word;
        if (font.widthOfTextAtSize(next, 10) > 495 && current) {
          draw(current, strong);
          current = word;
        } else current = next;
      }
      if (current) draw(current, strong);
      y -= 8;
    };
    const draw = (text: string, strong: boolean) => {
      if (y < 55) {
        page = doc.addPage([595, 842]);
        y = 790;
      }
      page.drawText(text, {
        x: 50,
        y,
        size: 10,
        font: strong ? bold : font,
        color: rgb(0.1, 0.1, 0.1),
      });
      y -= 15;
    };
    line("TLDV | Signed Client Portal Undertaking", true);
    line(`Record ${recordId} | Version ${UNDERTAKING_VERSION}`);
    line(
      `Account holder: ${input.first_name} ${input.surname} | ID/passport: ${input.identity_number}`,
    );
    line(`Employer: ${input.company} | Position: ${input.position}`);
    line(`Email: ${user.email} | Phone: ${input.phone}`);
    for (const paragraph of UNDERTAKING_TEXT.split("\n"))
      if (paragraph.trim()) line(paragraph);
    line("Electronic acceptance evidence", true);
    for (const [k, v] of Object.entries(evidence)) line(`${k}: ${String(v)}`);
    line(`Undertaking SHA-256: ${documentHash}`);
    line(`ID copy SHA-256: ${idHash}`);
    line(`Signature SHA-256: ${signatureHash}`);
    const sig = await doc.embedPng(sigBytes);
    if (sig.width < 10 || sig.height < 10)
      throw new Error("Draw your signature.");
    if (y < 150) {
      page = doc.addPage([595, 842]);
      y = 790;
    }
    page.drawImage(sig, { x: 50, y: y - 100, width: 260, height: 85 });
    const paths = [
      `${root}/identity.${pdf ? "pdf" : png ? "png" : "jpg"}`,
      `${root}/signature.png`,
      `${root}/undertaking.pdf`,
    ];
    const bytes = [idBytes, sigBytes, await doc.save()];
    const types = [
      pdf ? "application/pdf" : png ? "image/png" : "image/jpeg",
      "image/png",
      "application/pdf",
    ];
    const pdfHash = await hash(bytes[2]);
    const uploaded: string[] = [];
    try {
      for (let i = 0; i < paths.length; i++) {
        const { error } = await admin.storage
          .from(BUCKET)
          .upload(paths[i], bytes[i], { contentType: types[i], upsert: false });
        if (error) throw error;
        uploaded.push(paths[i]);
      }
      const { error } = await admin
        .from("client_profile_compliance")
        .insert({
          id: recordId,
          user_id: user.id,
          first_name: input.first_name,
          surname: input.surname,
          identity_number: input.identity_number,
          company: input.company,
          position: input.position,
          phone: input.phone,
          email: user.email,
          status: "pending",
          document_version: UNDERTAKING_VERSION,
          document_text: UNDERTAKING_TEXT,
          document_hash: documentHash,
          pdf_hash: pdfHash,
          id_path: paths[0],
          id_hash: idHash,
          signature_path: paths[1],
          signature_hash: signatureHash,
          pdf_path: paths[2],
          signed_at: signedAt,
          evidence,
        });
      if (error) throw error;
    } catch (error) {
      await admin.storage.from(BUCKET).remove(uploaded);
      throw error;
    }
    await admin.storage.from(BUCKET).remove([input.id_path]);
    return json({ success: true, status: "pending", signed_at: signedAt });
  } catch (error) {
    return json({
      error:
        error instanceof z.ZodError
          ? "Complete all required details, confirmations and signature."
          : error instanceof Error
            ? error.message
            : "Unable to complete registration.",
    });
  }
});
