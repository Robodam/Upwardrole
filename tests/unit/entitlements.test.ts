import { describe, expect, it } from "vitest";
import {
  DEFAULT_ENTITLEMENTS,
  getPeriodKey,
  resolveEffectiveTier,
} from "@/lib/entitlements/definitions";

describe("Subscription entitlements & lifecycle", () => {
  it("clearly differentiates Free, Pro, and Premium allowances", () => {
    expect(DEFAULT_ENTITLEMENTS.free.docx_export.enabled).toBe(false);
    expect(DEFAULT_ENTITLEMENTS.pro.docx_export.enabled).toBe(true);
    expect(DEFAULT_ENTITLEMENTS.premium.docx_export.enabled).toBe(true);

    expect(DEFAULT_ENTITLEMENTS.free.instant_job_alerts.enabled).toBe(false);
    expect(DEFAULT_ENTITLEMENTS.pro.instant_job_alerts.enabled).toBe(false);
    expect(DEFAULT_ENTITLEMENTS.premium.instant_job_alerts.enabled).toBe(true);

    expect(DEFAULT_ENTITLEMENTS.free.active_applications.limit).toBe(1);
    expect(DEFAULT_ENTITLEMENTS.pro.active_applications.limit).toBe(100);
    expect(DEFAULT_ENTITLEMENTS.premium.active_applications.limit).toBeNull();
  });

  it("resolves effective tier with past_due grace window and expiration fallback", () => {
    const future = new Date(Date.now() + 7 * 86_400_000).toISOString();
    const recentPast = new Date(Date.now() - 86_400_000).toISOString();
    const oldPast = new Date(Date.now() - 10 * 86_400_000).toISOString();

    expect(resolveEffectiveTier("pro", "active", future)).toBe("pro");
    expect(resolveEffectiveTier("premium", "past_due", recentPast)).toBe("premium");
    expect(resolveEffectiveTier("premium", "past_due", oldPast)).toBe("free");
    expect(resolveEffectiveTier("pro", "canceled", future)).toBe("free");
    expect(resolveEffectiveTier("free", "active", null)).toBe("free");
  });

  it("generates deterministic reset period keys", () => {
    const fixed = new Date("2026-12-24T10:30:00Z");
    expect(getPeriodKey("daily", fixed)).toBe("2026-12-24");
    expect(getPeriodKey("monthly", fixed)).toBe("2026-12");
    expect(getPeriodKey("none", fixed)).toBe("lifetime");
  });
});
