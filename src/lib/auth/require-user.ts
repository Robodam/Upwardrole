import "server-only";
import { createClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors";

export async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new AppError(
      "UNAUTHORIZED",
      "Please sign in to continue.",
      401,
      { retryable: false }
    );
  }

  return { supabase, user };
}
