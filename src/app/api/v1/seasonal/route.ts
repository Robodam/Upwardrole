import { createAdminClient } from "@/lib/supabase/admin";
import { jsonSuccess } from "@/lib/errors";

export interface ChristmasCampaignConfig {
  active: boolean;
  enabled: boolean;
  showHat: boolean;
  showSnowfall: boolean;
  startDate: string;
  endDate: string;
  label: string;
}

const DEFAULT_CONFIG: ChristmasCampaignConfig = {
  active: false,
  enabled: true,
  showHat: true,
  showSnowfall: true,
  startDate: "2026-12-01",
  endDate: "2027-01-06",
  label: "Season's Greetings",
};

export async function GET() {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("platform_settings")
      .select("value")
      .eq("key", "christmas_campaign")
      .maybeSingle();

    const v = (!error && data?.value ? data.value : DEFAULT_CONFIG) as Partial<ChristmasCampaignConfig>;
    const startDate = v.startDate ?? DEFAULT_CONFIG.startDate;
    const endDate = v.endDate ?? DEFAULT_CONFIG.endDate;
    const enabled = v.enabled ?? DEFAULT_CONFIG.enabled;
    const today = new Date().toISOString().slice(0, 10);
    const inWindow = today >= startDate && today <= endDate;

    return jsonSuccess({
      christmas: {
        active: Boolean(enabled && inWindow),
        enabled,
        showHat: v.showHat ?? true,
        showSnowfall: v.showSnowfall ?? true,
        startDate,
        endDate,
        label: v.label ?? "Season's Greetings",
      } satisfies ChristmasCampaignConfig,
    });
  } catch {
    return jsonSuccess({ christmas: DEFAULT_CONFIG });
  }
}
