import { expect, test } from "@playwright/test";
import { createSignedInSession } from "./helpers/chatx";

test.describe("Multi-user group chat creation, live discussion, details panel, and member removal", () => {
  test("creates a group with multiple members, simulates live group chat + seen-by + filters + mute + rename + member removal enforcement", async ({
    browser,
  }) => {
    const alice = await createSignedInSession(browser, "alice@chatx.local");
    const bob = await createSignedInSession(browser, "bob@chatx.local");
    const carol = await createSignedInSession(browser, "carol@chatx.local");
    const dave = await createSignedInSession(browser, "dave@chatx.local");

    try {
      // 1. Alice creates a new group conversation with Bob, Carol, and Dave
      const groupName = `Launch Crew ${Date.now().toString().slice(-4)}`;
      await alice.page.getByRole("button", { name: "Create group" }).click();

      const groupDialog = alice.page.getByRole("dialog", {
        name: "Add group members",
      });
      const memberSearch = alice.page.locator("#group-user-search");
      await expect(memberSearch).toBeVisible();

      for (const name of ["Bob Rivera", "Carol Chen", "Dave Patel"]) {
        await memberSearch.fill(name);
        const userBtn = groupDialog
          .locator("button[aria-pressed]")
          .filter({ hasText: name })
          .first();
        await expect(userBtn).toBeVisible();
        await userBtn.click();
      }

      await alice.page.getByRole("button", { name: "Next" }).click();
      await alice.page.locator("#group-name").fill(groupName);
      await alice.page.getByRole("button", { name: "Create group" }).click();

      await expect(
        alice.page.getByRole("heading", { name: groupName })
      ).toBeVisible();

      // 2. Bob, Carol, and Dave see the new group arrive live and open it
      for (const memberPage of [bob.page, carol.page, dave.page]) {
        const groupRow = memberPage
          .getByRole("list", { name: "Conversations" })
          .getByRole("listitem")
          .filter({ hasText: groupName })
          .first();
        await expect(groupRow).toBeVisible();
        await groupRow.getByRole("button").first().click();
        await expect(memberPage.locator("#message-log")).toBeVisible();
      }

      // 3. Simulate 3-way group chatting
      const kickOffMsg = `Welcome everyone to ${groupName}!`;
      await alice.page.getByLabel("Message input", { exact: true }).fill(kickOffMsg);
      await alice.page.keyboard.press("Enter");

      await expect(
        bob.page.locator("#message-log").filter({ hasText: kickOffMsg })
      ).toBeVisible();
      await expect(
        carol.page.locator("#message-log").filter({ hasText: kickOffMsg })
      ).toBeVisible();

      await bob.page
        .getByLabel("Message input", { exact: true })
        .fill("Realtime transport looks rock solid.");
      await bob.page.keyboard.press("Enter");

      await carol.page
        .getByLabel("Message input", { exact: true })
        .fill("Mobile layout QA signed off.");
      await carol.page.keyboard.press("Enter");

      await expect(alice.page.locator("#message-log")).toContainText(
        "Realtime transport looks rock solid."
      );
      await expect(alice.page.locator("#message-log")).toContainText(
        "Mobile layout QA signed off."
      );

      // 4. Open Seen-by modal on Alice's kickoff message
      const aliceKickoffBubble = alice.page
        .locator("#message-log [data-message-id]")
        .filter({ hasText: kickOffMsg })
        .last();
      await aliceKickoffBubble.hover();
      await aliceKickoffBubble
        .getByRole("button", { name: "Message actions" })
        .click();
      await alice.page.getByRole("menuitem", { name: "Seen by..." }).click();
      const seenByDialog = alice.page.getByRole("dialog", {
        name: "Message Views",
      });
      await expect(seenByDialog).toBeVisible();
      await expect(seenByDialog).toContainText("Bob Rivera");
      await expect(seenByDialog).toContainText("Carol Chen");
      await alice.page.keyboard.press("Escape");
      await expect(seenByDialog).toBeHidden();

      // 5. Filter tabs in left sidebar ("Groups" tab shows groups, hides DMs)
      await alice.page
        .getByRole("tablist", { name: "Filter conversations" })
        .getByRole("tab", { name: "Groups" })
        .click();
      await expect(
        alice.page
          .getByRole("list", { name: "Conversations" })
          .getByRole("listitem")
          .filter({ hasText: groupName })
      ).toBeVisible();
      await alice.page
        .getByRole("tablist", { name: "Filter conversations" })
        .getByRole("tab", { name: "All" })
        .click();

      // 6. Alice opens details panel, mutes group, renames group, and removes Dave
      await alice.page
        .getByRole("button", { name: /Show conversation info/i })
        .click();
      const detailPanel = alice.page.getByRole("complementary", {
        name: "Group details",
      });
      await expect(detailPanel).toBeVisible();

      await detailPanel.locator("#detail-mute-switch").click();
      await expect(
        alice.page.getByRole("img", { name: "Notifications muted" })
      ).toBeVisible();

      const updatedGroupName = `${groupName} v2`;
      await detailPanel
        .getByRole("button", { name: "Edit group details" })
        .click();
      await detailPanel.getByPlaceholder("Group name").fill(updatedGroupName);
      await detailPanel.getByRole("button", { name: "Save" }).click();
      await expect(
        bob.page.getByRole("heading", { name: updatedGroupName })
      ).toBeVisible();

      await detailPanel
        .getByRole("button", { name: "Member actions for Dave Patel" })
        .click();
      await alice.page.getByRole("menuitem", { name: "Remove" }).click();
      const removeConfirm = alice.page.getByRole("alertdialog", {
        name: "Remove Dave Patel?",
      });
      await expect(removeConfirm).toBeVisible();
      await removeConfirm.getByRole("button", { name: "Remove" }).click();

      // 7. Dave immediately gets disabled composer banner via live socket removal and receives no post-removal messages
      await expect(
        dave.page.locator('[data-slot="composer-disabled-banner"]')
      ).toBeVisible();
      await expect(
        dave.page.locator('[data-slot="composer-disabled-banner"]')
      ).toContainText(/no longer a member/i);

      const postRemovalSecret = `Secret after removal ${Date.now()}`;
      await alice.page
        .getByLabel("Message input", { exact: true })
        .fill(postRemovalSecret);
      await alice.page.keyboard.press("Enter");

      await expect(bob.page.locator("#message-log")).toContainText(
        postRemovalSecret
      );
      await expect(dave.page.locator("#message-log")).not.toContainText(
        postRemovalSecret
      );

      alice.errors.assertNoErrors();
      bob.errors.assertNoErrors();
      carol.errors.assertNoErrors();
      dave.errors.assertNoErrors();
    } finally {
      await Promise.all([
        alice.context.close(),
        bob.context.close(),
        carol.context.close(),
        dave.context.close(),
      ]);
    }
  });
});
