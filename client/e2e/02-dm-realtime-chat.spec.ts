import { expect, test } from "@playwright/test";
import {
  createSamplePngFile,
  createSignedInSession,
  openConversationByTitle,
  waitForExternalRequestsCheck,
} from "./helpers/chatx";

test.describe("Live multi-user DM chat simulation", () => {
  test("simulates real-time bidirectional chatting: unread badge, typing, self-hosted Frimousse emoji picker, reply, edit, reactions, image upload + lightbox, and delete", async ({
    browser,
  }) => {
    const alice = await createSignedInSession(browser, "alice@chatx.local");
    const bob = await createSignedInSession(browser, "bob@chatx.local");

    const getAliceExternalUrls = await waitForExternalRequestsCheck(alice.page);

    try {
      // Bob starts on a different conversation so Alice's live message increments Alice's unread badge for Bob
      await openConversationByTitle(bob.page, "Release Updates");
      await openConversationByTitle(alice.page, "Bob Rivera");

      const aliceComposer = alice.page.getByLabel("Message input", {
        exact: true,
      });
      await expect(aliceComposer).toBeVisible();

      // Send button is disabled while empty
      await expect(
        alice.page.getByRole("button", { name: "Send message" })
      ).toBeDisabled();

      // 1. Alice opens self-hosted Frimousse emoji picker (assert 0 external requests), searches, inserts multiple emojis
      const firstPingText = `Realtime ping ${Date.now()}`;
      await aliceComposer.fill(firstPingText);

      await alice.page.getByRole("button", { name: "Add emoji" }).click();
      const emojiPopover = alice.page.locator('[data-slot="composer-emoji-popover"]');
      await expect(emojiPopover).toBeVisible();

      const emojiSearch = emojiPopover.getByRole("searchbox", {
        name: "Search emojis",
      });
      await expect(emojiSearch).toBeVisible();
      await emojiSearch.fill("rocket");

      const firstEmojiBtn = emojiPopover
        .locator(
          'button[data-slot="emoji-picker-emoji"][aria-label*="rocket" i]:visible'
        )
        .first();
      await expect(firstEmojiBtn).toBeVisible();
      await firstEmojiBtn.click();

      // Composer keeps picker open (closeOnSelect=false); Escape closes and returns focus
      await expect(emojiPopover).toBeVisible();
      await alice.page.keyboard.press("Escape");
      await expect(emojiPopover).toBeHidden();
      await expect(aliceComposer).toBeFocused();
      expect(getAliceExternalUrls()).toEqual([]);

      const fullFirstPing = (await aliceComposer.inputValue()).trim();
      expect(fullFirstPing).toContain(firstPingText);
      expect(fullFirstPing.length).toBeGreaterThan(firstPingText.length);
      await alice.page.keyboard.press("Enter");
      const aliceSentBubble = alice.page
        .locator("#message-log [data-message-id]")
        .filter({ hasText: fullFirstPing })
        .last();
      await expect(aliceSentBubble).toBeVisible();
      const alicePingId = await aliceSentBubble.getAttribute("data-message-id");
      expect(alicePingId).toBeTruthy();
      const alicePinnedBubble = alice.page.locator(
        `[data-message-id="${alicePingId}"]`
      );
      const bobPinnedBubble = bob.page.locator(
        `[data-message-id="${alicePingId}"]`
      );

      // Bob sees unread count badge bump on Alice Mercer's row while viewing Release Updates
      const bobAliceRow = bob.page
        .getByRole("list", { name: "Conversations" })
        .getByRole("listitem")
        .filter({ hasText: "Alice Mercer" })
        .first();
      await expect(
        bobAliceRow.locator('[aria-label*="unread"]')
      ).toBeVisible();

      // 2. Bob switches into Alice Mercer's DM -> receives live message -> clears unread -> Alice sees Read receipt
      await bobAliceRow.getByRole("button").first().click();
      await expect(bobPinnedBubble).toBeVisible();
      await expect(
        bobAliceRow.locator('[aria-label*="unread"]')
      ).toHaveCount(0);
      await expect(alicePinnedBubble.locator('[aria-label="Read"]')).toBeVisible();

      // 3. Live typing indicator simulation
      const bobComposer = bob.page.getByLabel("Message input", { exact: true });
      await bobComposer.click();
      await bobComposer.type("Typing a reply right now", { delay: 15 });

      await expect(
        alice.page.locator('#message-log [role="status"][aria-label*="typing"]')
      ).toBeVisible();

      // 4. Bob replies directly to Alice's ping message
      await bobPinnedBubble.hover();
      await bobPinnedBubble
        .getByRole("button", { name: "Reply to message" })
        .click();
      await bobComposer.fill("Copy that! Verified live receipt and typing.");
      await bob.page.getByRole("button", { name: "Send message" }).click();

      const aliceReplyMsg = alice.page
        .locator("#message-log [data-message-id]")
        .filter({ hasText: "Copy that! Verified live receipt and typing." })
        .last();
      await expect(aliceReplyMsg).toBeVisible();
      await expect(aliceReplyMsg).toContainText(firstPingText);

      // 5. Alice edits her ping message live and Bob sees both updated text and "(edited)"
      await alicePinnedBubble.hover();
      await alicePinnedBubble
        .getByRole("button", { name: "Message actions" })
        .click();
      await alice.page.getByRole("menuitem", { name: "Edit message" }).click();

      await expect(
        alice.page.locator('[data-slot="composer-edit-banner"]')
      ).toBeVisible();
      const editedPingText = `${firstPingText} (revised)`;
      await aliceComposer.fill(editedPingText);
      await alice.page
        .getByRole("button", { name: "Save edited message" })
        .click();

      await expect(alicePinnedBubble).toContainText(editedPingText);
      await expect(bobPinnedBubble).toContainText(editedPingText);
      await expect(bobPinnedBubble).toContainText("(edited)");

      // 6. Real-time emoji reaction sync between Bob and Alice
      await bobPinnedBubble.hover();
      await bobPinnedBubble
        .getByRole("button", { name: "Add reaction" })
        .click();

      const reactionDialog = bob.page.getByRole("dialog", {
        name: "React to message",
      });
      await expect(reactionDialog).toBeVisible();
      const quickReactBtn = reactionDialog
        .locator('button[aria-label^="React with "]')
        .first();
      const reactionChar = (await quickReactBtn.textContent())?.trim() || "👍";
      await quickReactBtn.click();

      await expect(alicePinnedBubble).toContainText(reactionChar);
      await expect(bobPinnedBubble).toContainText(reactionChar);

      // 7. Image attachment upload via composer menu + real-time delivery + lightbox preview
      const samplePng = await createSamplePngFile("e2e-snapshot.png");
      await alice.page.getByRole("button", { name: "Attach file" }).click();
      const [fileChooser] = await Promise.all([
        alice.page.waitForEvent("filechooser"),
        alice.page.getByRole("menuitem", { name: "Photo or video" }).click(),
      ]);
      await fileChooser.setFiles(samplePng);

      await aliceComposer.fill("Snapshot incoming");
      await alice.page.getByRole("button", { name: "Send message" }).click();

      const bobPhotoMsg = bob.page
        .locator("#message-log [data-message-id]")
        .filter({ hasText: "Snapshot incoming" })
        .last();
      await expect(bobPhotoMsg).toBeVisible();

      const openPreviewBtn = bobPhotoMsg.locator(
        'button[aria-label^="Open "][aria-label$="in media preview"]'
      );
      await expect(openPreviewBtn).toBeVisible();
      await expect
        .poll(() =>
          openPreviewBtn
            .locator("img")
            .evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)
        )
        .toBe(true);

      await openPreviewBtn.click();
      const lightbox = bob.page.locator(
        '[role="dialog"][aria-label^="Media preview:"]'
      );
      await expect(lightbox).toBeVisible();
      await bob.page.keyboard.press("Escape");
      await expect(lightbox).toBeHidden();

      // 7b. Client-side pre-upload SHA-256 deduplication reuses same image without re-uploading bytes
      await alice.page.getByRole("button", { name: "Attach file" }).click();
      const [dedupChooser] = await Promise.all([
        alice.page.waitForEvent("filechooser"),
        alice.page.getByRole("menuitem", { name: "Photo or video" }).click(),
      ]);
      await dedupChooser.setFiles(samplePng);
      await aliceComposer.fill("Snapshot deduplicated");

      const dedupCheckPromise = alice.page.waitForResponse(
        (res) =>
          res.url().includes("/api/messages/attachments/check") &&
          res.request().method() === "POST"
      );
      await alice.page.getByRole("button", { name: "Send message" }).click();
      const dedupCheckRes = await dedupCheckPromise;
      expect(dedupCheckRes.status()).toBe(200);
      const dedupBody = (await dedupCheckRes.json()) as {
        data?: { matches?: Array<{ reusable?: boolean }> };
      };
      expect(dedupBody.data?.matches?.[0]?.reusable).toBe(true);

      const bobDedupMsg = bob.page
        .locator("#message-log [data-message-id]")
        .filter({ hasText: "Snapshot deduplicated" })
        .last();
      await expect(bobDedupMsg).toBeVisible();
      await expect(
        bobDedupMsg.locator(
          'button[aria-label^="Open "][aria-label$="in media preview"]'
        )
      ).toBeVisible();

      // 8. Delete message removes text for both participants
      await alicePinnedBubble.hover();
      await alicePinnedBubble
        .getByRole("button", { name: "Message actions" })
        .click();
      await alice.page.getByRole("menuitem", { name: "Delete message" }).click();

      await expect(alicePinnedBubble).toContainText("This message was deleted");
      await expect(bobPinnedBubble).toContainText("This message was deleted");

      alice.errors.assertNoErrors();
      bob.errors.assertNoErrors();
    } finally {
      await Promise.all([alice.context.close(), bob.context.close()]);
    }
  });

  test("starts a new DM, blocks the peer, verifies composer lock, and unblocks inline", async ({
    browser,
  }) => {
    const bob = await createSignedInSession(browser, "bob@chatx.local");

    try {
      await bob.page.getByRole("button", { name: "New message" }).click();
      const dmDialog = bob.page.getByRole("dialog", { name: "New chat" });
      await expect(dmDialog).toBeVisible();

      await dmDialog.locator("#dm-search").fill("dave");
      const daveOption = dmDialog
        .getByRole("listbox", { name: "Matching users" })
        .getByRole("option", { name: /Dave Patel/i });
      await expect(daveOption).toBeVisible();
      await daveOption.click();

      await expect(
        bob.page.getByRole("heading", { name: "Dave Patel" })
      ).toBeVisible();

      const msgText = `Hey Dave, sync check ${Date.now()}`;
      const bobComposer = bob.page.getByLabel("Message input", { exact: true });
      await bobComposer.fill(msgText);
      await bob.page.keyboard.press("Enter");
      await expect(bob.page.locator("#message-log")).toContainText(msgText);

      await bob.page
        .getByRole("button", { name: /Show conversation info/i })
        .click();
      const details = bob.page.getByRole("complementary", {
        name: "Contact details",
      });
      await expect(details).toBeVisible();

      await details.getByRole("button", { name: "Block Dave Patel" }).click();
      const blockConfirm = bob.page.getByRole("alertdialog", {
        name: "Block Dave Patel?",
      });
      await expect(blockConfirm).toBeVisible();
      await blockConfirm.getByRole("button", { name: "Block" }).click();

      const disabledBanner = bob.page.locator(
        '[data-slot="composer-disabled-banner"]'
      );
      await expect(disabledBanner).toBeVisible();
      await expect(disabledBanner).toContainText(
        "You blocked this user. Unblock to send messages."
      );
      await expect(bobComposer).toBeDisabled();

      await disabledBanner.getByRole("button", { name: "Unblock" }).click();
      await expect(disabledBanner).toBeHidden();
      await expect(bobComposer).toBeEnabled();

      bob.errors.assertNoErrors();
    } finally {
      await bob.context.close();
    }
  });
});
