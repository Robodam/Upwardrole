import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) {
    throw new Error(".env.local not found. Required to run RLS integration tests.");
  }
  const vars = {};
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    vars[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return vars;
}

const env = { ...loadEnvLocal(), ...process.env };
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anonKey || !serviceRoleKey) {
  console.error("Missing Supabase URL, anon key, or service role key.");
  process.exit(1);
}

const admin = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function createUserClient() {
  return createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function run() {
  const stamp = crypto.randomBytes(6).toString("hex");
  const emailA = `rls-test-a-${stamp}@example.com`;
  const emailB = `rls-test-b-${stamp}@example.com`;
  const password = `RlsTest!${stamp}A9`;

  let userAId = null;
  let userBId = null;
  let uploadedPath = null;

  const results = [];
  const check = async (name, fn) => {
    await fn();
    results.push({ name, passed: true });
    console.log(`PASS  ${name}`);
  };

  try {
    // 1. Provision two isolated confirmed users
    const resA = await admin.auth.admin.createUser({
      email: emailA,
      password,
      email_confirm: true,
      user_metadata: { full_name: "RLS Test User A" },
    });
    assert.ifError(resA.error);
    userAId = resA.data.user.id;

    const resB = await admin.auth.admin.createUser({
      email: emailB,
      password,
      email_confirm: true,
      user_metadata: { full_name: "RLS Test User B" },
    });
    assert.ifError(resB.error);
    userBId = resB.data.user.id;

    // 2. Sign in as both users using anon-key clients (RLS enforced!)
    const clientA = createUserClient();
    const clientB = createUserClient();

    const signA = await clientA.auth.signInWithPassword({ email: emailA, password });
    assert.ifError(signA.error);

    const signB = await clientB.auth.signInWithPassword({ email: emailB, password });
    assert.ifError(signB.error);

    // 3. Seed private records as User A
    const { data: careerA, error: careerAErr } = await clientA
      .from("career_profiles")
      .select("id")
      .eq("user_id", userAId)
      .single();
    if (careerAErr?.code === "42501") {
      throw new Error(
        "Database role privileges missing (42501). Run supabase/migrations/0002_grant_roles.sql in Supabase SQL Editor, then re-run npm run test:rls."
      );
    }
    assert.ifError(careerAErr);
    assert.ok(careerA?.id, "User A career_profile should be auto-provisioned");

    const expA = await clientA
      .from("experiences")
      .insert({
        user_id: userAId,
        career_profile_id: careerA.id,
        job_title: "Private Role A",
        employer: "Secret Corp",
      })
      .select("id")
      .single();
    assert.ifError(expA.error);

    const appA = await clientA
      .from("applications")
      .insert({
        user_id: userAId,
        job_title: "Confidential Role A",
        target_region: "GB",
        job_description: "Top secret JD",
      })
      .select("id")
      .single();
    assert.ifError(appA.error);

    const resumeA = await clientA
      .from("resumes")
      .insert({
        user_id: userAId,
        application_id: appA.data.id,
        title: "Private Resume A",
        target_region: "GB",
      })
      .select("id")
      .single();
    assert.ifError(resumeA.error);

    const convA = await clientA
      .from("assistant_conversations")
      .insert({
        user_id: userAId,
        title: "Private Chat A",
        context_scope: "global",
      })
      .select("id")
      .single();
    assert.ifError(convA.error);

    const interviewA = await clientA
      .from("interview_sessions")
      .insert({
        user_id: userAId,
        job_title: "Private Interview A",
        target_region: "GB",
      })
      .select("id")
      .single();
    assert.ifError(interviewA.error);

    uploadedPath = `${userAId}/rls-check-${stamp}.pdf`;
    const pdfBytes = Buffer.from("%PDF-1.4\n%RLS test file\n");
    const upA = await clientA.storage
      .from("cv-uploads")
      .upload(uploadedPath, pdfBytes, { contentType: "application/pdf" });
    assert.ifError(upA.error);

    // 4. Verify User B CANNOT read, update, or delete User A's records
    await check("profiles: User B cannot read User A", async () => {
      const { data } = await clientB.from("profiles").select("*").eq("id", userAId);
      assert.equal(data?.length ?? 0, 0);
    });

    await check("career_profiles: User B cannot read User A", async () => {
      const { data } = await clientB
        .from("career_profiles")
        .select("*")
        .eq("id", careerA.id);
      assert.equal(data?.length ?? 0, 0);
    });

    await check("experiences: User B cannot read/update/delete User A", async () => {
      const read = await clientB.from("experiences").select("*").eq("id", expA.data.id);
      assert.equal(read.data?.length ?? 0, 0);
      const upd = await clientB
        .from("experiences")
        .update({ job_title: "Hacked" })
        .eq("id", expA.data.id)
        .select("id");
      assert.equal(upd.data?.length ?? 0, 0);
      await clientB.from("experiences").delete().eq("id", expA.data.id);
      const stillThere = await clientA.from("experiences").select("id").eq("id", expA.data.id);
      assert.equal(stillThere.data?.length, 1);
    });

    await check("applications: User B cannot read/update/delete User A", async () => {
      const read = await clientB.from("applications").select("*").eq("id", appA.data.id);
      assert.equal(read.data?.length ?? 0, 0);
      const upd = await clientB
        .from("applications")
        .update({ job_title: "Hacked" })
        .eq("id", appA.data.id)
        .select("id");
      assert.equal(upd.data?.length ?? 0, 0);
      await clientB.from("applications").delete().eq("id", appA.data.id);
      const stillThere = await clientA.from("applications").select("id").eq("id", appA.data.id);
      assert.equal(stillThere.data?.length, 1);
    });

    await check("resumes: User B cannot read User A", async () => {
      const read = await clientB.from("resumes").select("*").eq("id", resumeA.data.id);
      assert.equal(read.data?.length ?? 0, 0);
    });

    await check("assistant_conversations: User B cannot read User A", async () => {
      const read = await clientB
        .from("assistant_conversations")
        .select("*")
        .eq("id", convA.data.id);
      assert.equal(read.data?.length ?? 0, 0);
    });

    await check("interview_sessions: User B cannot read User A", async () => {
      const read = await clientB
        .from("interview_sessions")
        .select("*")
        .eq("id", interviewA.data.id);
      assert.equal(read.data?.length ?? 0, 0);
    });

    await check("spoofed insert: User B cannot insert record owned by User A", async () => {
      const ins = await clientB.from("applications").insert({
        user_id: userAId,
        job_title: "Spoofed",
        target_region: "GB",
      });
      assert.ok(ins.error, "Expected RLS policy to reject spoofed user_id insert");
    });

    await check("storage cv-uploads: User B cannot download User A file", async () => {
      const dl = await clientB.storage.from("cv-uploads").download(uploadedPath);
      assert.ok(dl.error, "Expected Storage RLS to block cross-user download");
    });

    // 5. Verify 0003 marketplace, alerts & billing RLS boundaries
    const alertA = await clientA
      .from("job_alerts")
      .insert({
        user_id: userAId,
        name: "Private Alert A",
        desired_title: "Security Analyst",
        frequency: "daily",
      })
      .select("id")
      .single();
    assert.ifError(alertA.error);

    await check("job_alerts: User B cannot read/delete User A alert", async () => {
      const read = await clientB.from("job_alerts").select("*").eq("id", alertA.data.id);
      assert.equal(read.data?.length ?? 0, 0);
      await clientB.from("job_alerts").delete().eq("id", alertA.data.id);
      const stillThere = await clientA.from("job_alerts").select("id").eq("id", alertA.data.id);
      assert.equal(stillThere.data?.length, 1);
    });

    await check("billing_events: authenticated client cannot read webhook logs", async () => {
      const res = await clientB.from("billing_events").select("*").limit(1);
      assert.ok(res.error || (res.data?.length ?? 0) === 0);
    });

    await check("payment_records: authenticated client cannot spoof inserts", async () => {
      const ins = await clientB.from("payment_records").insert({
        user_id: userBId,
        provider: "stripe",
        external_payment_id: `spoof-${stamp}`,
        product_code: "pro_monthly",
        product_type: "subscription",
        amount_minor: 0,
        currency: "GBP",
        status: "succeeded",
      });
      assert.ok(ins.error, "Expected payment_records inserts to be denied to client");
    });

    console.log(`\nALL ${results.length}/${results.length} TWO-USER RLS CHECKS PASSED`);
  } finally {
    if (uploadedPath) {
      await admin.storage.from("cv-uploads").remove([uploadedPath]).catch(() => {});
    }
    if (userAId) {
      await admin.auth.admin.deleteUser(userAId).catch(() => {});
    }
    if (userBId) {
      await admin.auth.admin.deleteUser(userBId).catch(() => {});
    }
    console.log("Cleaned up temporary test users and storage object.");
  }
}

run().catch((err) => {
  console.error("RLS CHECK FAILED:", err);
  process.exit(1);
});
