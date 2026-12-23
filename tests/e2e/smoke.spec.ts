import { expect, test } from "@playwright/test";

test.describe("UpwardRole Public Smoke & Responsive Suite", () => {
  test("landing page renders cleanly with zero horizontal overflow", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Make your next career move with confidence."
    );
    await expect(page.getByRole("link", { name: "Build my CV" })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflow).toBe(false);
  });

  test("signup page exposes Google, LinkedIn, GitHub OAuth and email signup", async ({
    page,
  }) => {
    await page.goto("/signup");
    await expect(page.getByRole("button", { name: /Google/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /LinkedIn/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /GitHub/i })).toBeVisible();
    await expect(page.getByLabel("Full name")).toBeVisible();
    await expect(page.getByLabel("Email address")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
  });

  test("login page exposes OAuth buttons and redirects unauthenticated workspace routes", async ({
    page,
  }) => {
    await page.goto("/overview");
    await expect(page).toHaveURL(/\/login\?next=%2Foverview/);
    await expect(page.getByRole("button", { name: /Google/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /LinkedIn/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /GitHub/i })).toBeVisible();
  });

  test("API health and regions endpoints respond cleanly", async ({ request }) => {
    const health = await request.get("/api/v1/health");
    expect(health.ok()).toBe(true);
    const healthJson = await health.json();
    expect(healthJson.data.status).toBe("ok");

    const regions = await request.get("/api/v1/regions");
    expect(regions.ok()).toBe(true);
    const regionsJson = await regions.json();
    expect(regionsJson.data.regions).toHaveLength(9);
  });
});
