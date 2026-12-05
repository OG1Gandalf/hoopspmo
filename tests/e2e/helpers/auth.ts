import type { APIRequestContext, Page } from "@playwright/test";
import { USERS, type TestUserKey } from "../../fixtures/users";

export async function testLogin(request: APIRequestContext, key: TestUserKey) {
  const user = USERS[key];
  const res = await request.post("/api/test/login", {
    data: {
      email: user.email,
      fullName: user.fullName,
      emailVerified: true,
    },
  });
  if (!res.ok()) {
    throw new Error(`test login failed for ${user.email}: ${res.status()} ${await res.text()}`);
  }
  return res.json();
}

/** Login via API then open app with cookies from the storage context. */
export async function loginAs(page: Page, key: TestUserKey) {
  const user = USERS[key];
  const res = await page.request.post("/api/test/login", {
    data: {
      email: user.email,
      fullName: user.fullName,
      emailVerified: true,
    },
  });
  if (!res.ok()) {
    throw new Error(`test login failed for ${user.email}: ${res.status()} ${await res.text()}`);
  }
  await page.goto("/home");
}
