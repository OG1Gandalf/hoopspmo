import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";
import { USERS } from "../fixtures/users";

test.describe("@smoke auth & routes", () => {
  test("login page renders email/password form", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("button", { name: /Create account/i })).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/password/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /Privacy Policy/i })).toBeVisible();
  });

  test("outsider test-login is rejected (403)", async ({ request }) => {
    const res = await request.post("/api/test/login", {
      data: {
        email: USERS.O.email,
        fullName: USERS.O.fullName,
        emailVerified: true,
      },
    });
    expect(res.status(), await res.text()).toBe(403);
    const body = (await res.json()) as { reason?: string };
    expect(body.reason).toMatch(/not_invited|no_profile/);
  });

  test("member can open main routes without console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await loginAs(page, "A");
    await expect(page).toHaveURL(/\/(home|onboarding)/);

    if (page.url().includes("/onboarding")) {
      for (let i = 0; i < 4; i++) {
        if (page.url().includes("/home")) break;
        const terms = page.getByRole("checkbox");
        if (await terms.count()) await terms.first().check();
        const btn = page.getByRole("button", { name: /continue|join my day/i });
        if ((await btn.count()) === 0) break;
        await btn.first().click();
        await page.waitForLoadState("networkidle");
      }
    }

    await page.goto("/home");
    await expect(page).toHaveURL(/\/home/);

    const routes = [
      "/home",
      "/board",
      "/backlog",
      "/cycles",
      "/calendar",
      "/standups",
      "/time",
      "/reports",
      "/team",
      "/activity",
      "/settings",
    ];

    for (const route of routes) {
      await page.goto(route);
      await expect(page.locator("body")).toBeVisible();
      expect(page.url(), route).toContain(route);
    }

    const critical = errors.filter(
      (e) => !/favicon|Download the React DevTools|hydration|Third-party cookie/i.test(e),
    );
    expect(critical, critical.join("\n")).toEqual([]);
  });

  test("create task via shortcut when dialog opens", async ({ page }) => {
    await loginAs(page, "A");
    await page.goto("/board");
    await expect(page.locator("body")).toBeVisible();
    await page.keyboard.press("c");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    const title = `Smoke task ${Date.now()}`;
    const titleField = dialog.getByLabel(/title/i).or(dialog.getByPlaceholder(/title|task/i)).first();
    await titleField.fill(title);
    await dialog.getByRole("button", { name: /create|save|add task/i }).first().click();
    await expect(page.getByText(title).first()).toBeVisible({ timeout: 15_000 });
  });

  test("command palette opens", async ({ page }) => {
    await loginAs(page, "A");
    await page.goto("/home");
    await page.keyboard.press("Meta+k");
    const palette = page.getByPlaceholder(/search|command/i).or(page.getByRole("combobox"));
    await expect(palette.first()).toBeVisible({ timeout: 10_000 });
  });
});
