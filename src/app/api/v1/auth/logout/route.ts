import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { revokeCurrentServerSession } from "@/lib/auth/session";

/**
 * POST /api/v1/auth/logout
 * Immediately revokes the server-side `user_sessions` record, signs out of
 * Supabase Auth, and clears both `ur_session` and `ur_mfa_ok` HttpOnly cookies.
 */
export async function POST() {
  const res = NextResponse.json({ data: { signedOut: true } });

  try {
    await revokeCurrentServerSession(res);
  } catch {
    // Continue clearing Supabase session
  }

  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // Ignore if already signed out
  }

  return res;
}
