import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const regionEnum = z.enum(["GB", "US", "CA", "AU", "IE", "NG", "DE", "FR", "NL"]);
const levelEnum = z.enum([
  "student_graduate",
  "entry",
  "mid",
  "senior",
  "lead_manager",
  "executive",
  "career_changer",
]);

const patchProfileSchema = z.object({
  fullName: z.string().min(1).max(120).optional(),
  currentCountry: regionEnum.nullable().optional(),
  defaultTargetRegion: regionEnum.optional(),
  industry: z.string().max(120).nullable().optional(),
  experienceLevel: levelEnum.nullable().optional(),
  employmentPreferences: z.record(z.unknown()).optional(),
  onboardingCompleted: z.boolean().optional(),
  onboardingStep: z.number().int().min(0).max(10).optional(),
  aiProcessingConsent: z.boolean().optional(),
  marketingOptIn: z.boolean().optional(),
  welcomeSeenAt: z.string().datetime().nullable().optional(),
  tourCompletedAt: z.string().datetime().nullable().optional(),
  tourDismissedAt: z.string().datetime().nullable().optional(),
  tourCurrentStep: z.number().int().min(0).max(20).optional(),
  tourPaused: z.boolean().optional(),
  avatarUrl: z.string().max(600).nullable().optional(),
  headline: z.string().max(160).nullable().optional(),
  bio: z.string().max(1500).nullable().optional(),
  preferredLanguage: z.enum(["en-GB", "en-US", "fr", "es", "de", "nl", "pt"]).optional(),
  profileVisibility: z.enum(["public", "connections", "private"]).optional(),
  preferredCurrency: z.enum(["GBP", "USD", "EUR", "CAD", "AUD", "NGN"]).optional(),
  preferredTimezone: z.string().min(2).max(80).optional(),
  dateFormat: z.enum(["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]).optional(),
  timeFormat: z.enum(["12h", "24h"]).optional(),
  measurementUnit: z.enum(["metric", "imperial"]).optional(),
  preferredJobLocations: z.array(z.string().max(80)).max(15).optional(),
  remotePreference: z.enum(["any", "remote", "hybrid", "onsite"]).optional(),
  allowLikes: z.enum(["everyone", "connections", "nobody"]).optional(),
  allowComments: z.enum(["everyone", "connections", "nobody"]).optional(),
  allowReshares: z.enum(["everyone", "connections", "nobody"]).optional(),
  allowMessagesFrom: z.enum(["everyone", "connections"]).optional(),
  allowCallsFrom: z.enum(["everyone", "connections", "nobody"]).optional(),
});

export async function GET() {
  try {
    const { supabase, user } = await requireUser();

    const [profileRes, careerRes, subRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).single(),
      supabase.from("career_profiles").select("*").eq("user_id", user.id).single(),
      supabase.from("subscriptions").select("*").eq("user_id", user.id).single(),
    ]);

    return jsonSuccess({
      profile: profileRes.data,
      careerProfile: careerRes.data,
      subscription: subRes.data,
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const { supabase, user } = await requireUser();
    const raw = await request.json();
    const parsed = patchProfileSchema.safeParse(raw);

    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid profile fields.", 400, {
        details: parsed.error.flatten(),
      });
    }

    const input = parsed.data;
    const update: Record<string, unknown> = {};

    if (input.fullName !== undefined) update.full_name = input.fullName;
    if (input.currentCountry !== undefined) update.current_country = input.currentCountry;
    if (input.defaultTargetRegion !== undefined)
      update.default_target_region = input.defaultTargetRegion;
    if (input.industry !== undefined) update.industry = input.industry;
    if (input.experienceLevel !== undefined) update.experience_level = input.experienceLevel;
    if (input.employmentPreferences !== undefined)
      update.employment_preferences = input.employmentPreferences;
    if (input.onboardingCompleted !== undefined)
      update.onboarding_completed = input.onboardingCompleted;
    if (input.onboardingStep !== undefined) update.onboarding_step = input.onboardingStep;
    if (input.marketingOptIn !== undefined) update.marketing_opt_in = input.marketingOptIn;
    if (input.aiProcessingConsent) {
      update.ai_processing_consent_at = new Date().toISOString();
    }
    if (input.welcomeSeenAt !== undefined) update.welcome_seen_at = input.welcomeSeenAt;
    if (input.tourCompletedAt !== undefined) update.tour_completed_at = input.tourCompletedAt;
    if (input.tourDismissedAt !== undefined) update.tour_dismissed_at = input.tourDismissedAt;
    if (input.tourCurrentStep !== undefined) update.tour_current_step = input.tourCurrentStep;
    if (input.tourPaused !== undefined) update.tour_paused = input.tourPaused;
    if (input.avatarUrl !== undefined) update.avatar_url = input.avatarUrl;
    if (input.headline !== undefined) update.headline = input.headline;
    if (input.bio !== undefined) update.bio = input.bio;
    if (input.preferredLanguage !== undefined) update.preferred_language = input.preferredLanguage;
    if (input.profileVisibility !== undefined) update.profile_visibility = input.profileVisibility;
    if (input.preferredCurrency !== undefined) update.preferred_currency = input.preferredCurrency;
    if (input.preferredTimezone !== undefined) update.preferred_timezone = input.preferredTimezone;
    if (input.dateFormat !== undefined) update.date_format = input.dateFormat;
    if (input.timeFormat !== undefined) update.time_format = input.timeFormat;
    if (input.measurementUnit !== undefined) update.measurement_unit = input.measurementUnit;
    if (input.preferredJobLocations !== undefined)
      update.preferred_job_locations = input.preferredJobLocations;
    if (input.remotePreference !== undefined) update.remote_preference = input.remotePreference;
    if (input.allowLikes !== undefined) update.allow_likes = input.allowLikes;
    if (input.allowComments !== undefined) update.allow_comments = input.allowComments;
    if (input.allowReshares !== undefined) update.allow_reshares = input.allowReshares;
    if (input.allowMessagesFrom !== undefined) update.allow_messages_from = input.allowMessagesFrom;
    if (input.allowCallsFrom !== undefined) update.allow_calls_from = input.allowCallsFrom;

    const { data, error } = await supabase
      .from("profiles")
      .update(update)
      .eq("id", user.id)
      .select("*")
      .single();

    if (error) {
      throw new AppError("INTERNAL_ERROR", error.message, 500, { retryable: true });
    }

    return jsonSuccess({ profile: data });
  } catch (err) {
    return jsonError(err);
  }
}
