import { expect, test } from "@playwright/test";
import { BASE_URL, DEMO_PASSWORD } from "./helpers/constants";
import {
  loginViaUi,
  trackPageErrors,
  waitForVerificationLink,
} from "./helpers/chatx";

test.describe("Auth, email verification, onboarding, settings, and navigation guards", () => {
  test("redirects unauthenticated visitors, rejects invalid login, verifies new user via Mailpit, completes profile, updates settings & theme, and signs out", async ({
    page,
  }) => {
    const errors = trackPageErrors(page);

    // 1. Protected route redirects unauthenticated users to login
    await page.goto(`${BASE_URL}/chat`);
    await expect(page).toHaveURL(/\/auth\/login/);

    // 2. Invalid login credentials display inline error without crashing
    await page.getByLabel("Email", { exact: true }).fill("alice@chatx.local");
    await page.getByLabel("Password", { exact: true }).fill("WrongPassword!99");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/auth\/login/);

    // 3. Register a brand-new user and verify via real Mailpit SMTP delivery
    const uniqueSuffix = Date.now().toString().slice(-6);
    const newEmail = `maya.${uniqueSuffix}@chatx.local`;
    const newUsername = `maya_${uniqueSuffix}`;
    const newPassword = DEMO_PASSWORD;

    await page.getByRole("link", { name: "Create an account" }).click();
    await expect(page).toHaveURL(/\/auth\/register/);

    await page.getByLabel("Full Name", { exact: true }).fill("Maya Lin");
    await page.getByLabel("Email", { exact: true }).fill(newEmail);
    await page.getByLabel("Password", { exact: true }).fill(newPassword);
    await page.getByLabel("Confirm Password", { exact: true }).fill(newPassword);
    await page.getByRole("button", { name: "Create account" }).click();

    const verificationLink = await waitForVerificationLink(newEmail);
    await page.goto(verificationLink);
    await expect(page.getByText(/email has been verified/i)).toBeVisible();

    // 4. Sign in -> forced into /complete-profile onboarding
    await page.goto(`${BASE_URL}/auth/login`);
    await page.getByLabel("Email", { exact: true }).fill(newEmail);
    await page.getByLabel("Password", { exact: true }).fill(newPassword);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/complete-profile/);
    await expect(
      page.getByRole("heading", { name: "Welcome to ChatX" })
    ).toBeVisible();

    // Fill DOB and verify username availability feedback works live
    await page.getByLabel("Date of Birth", { exact: true }).fill("1997-08-19");
    await page.getByLabel("Date of Birth", { exact: true }).blur();

    const usernameInput = page.getByLabel("Username", { exact: true });
    await usernameInput.fill("alice");
    await expect(page.getByText(/already taken/i)).toBeVisible();

    const submitProfileBtn = page.getByRole("button", {
      name: "Complete profile",
    });
    await expect(submitProfileBtn).toBeDisabled();

    await usernameInput.fill(newUsername);
    await expect(page.getByText("Available", { exact: true })).toBeVisible();
    await expect(submitProfileBtn).toBeEnabled();
    await submitProfileBtn.click();

    await expect(page).toHaveURL(/\/chat(\/|$)/);
    await expect(page.getByRole("heading", { name: "Messages" })).toBeVisible();

    // 5. Navigate via Account Menu to Settings, update profile & theme, verify 404 recovery, and sign out
    await page.getByRole("button", { name: "Account menu" }).first().click();
    await expect(page.getByText(`@${newUsername}`)).toBeVisible();
    await page.getByRole("menuitem", { name: "Settings" }).click();
    await expect(page).toHaveURL(/\/settings/);

    await page.getByRole("link", { name: /Profile/i }).click();
    await expect(page).toHaveURL(/\/settings\/profile/);
    const bioField = page.getByLabel("Bio", { exact: true });
    await bioField.fill("E2E verified product engineer.");
    await page.getByRole("button", { name: "Save Changes" }).click();
    await expect(page.getByText("Profile updated successfully")).toBeVisible();

    await page.getByRole("link", { name: /Appearance/i }).click();
    await expect(page).toHaveURL(/\/settings\/appearance/);
    await page.getByRole("radio", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await page.getByRole("radio", { name: "Light" }).click();
    await expect(page.locator("html")).toHaveClass(/\blight\b/);

    // Verify 404 route fallback and recovery
    await page.goto(`${BASE_URL}/nonexistent-e2e-route`);
    await expect(page.locator('[data-slot="not-found-page"]')).toBeVisible();

    await page.goto(`${BASE_URL}/chat`);
    await page.getByRole("button", { name: "Account menu" }).first().click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/auth\/login/);

    // Confirm existing demo user login still works after onboarding
    await loginViaUi(page, "alice@chatx.local");
    await expect(
      page.getByRole("list", { name: "Conversations" })
    ).toBeVisible();

    errors.assertNoErrors();
  });
});
