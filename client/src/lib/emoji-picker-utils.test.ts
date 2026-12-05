import assert from "node:assert/strict";
import test from "node:test";
import {
  getEmojiPickerColumns,
  handleEmojiPickerSelect,
  runEmojiDataResolve,
} from "./emoji-picker-utils.ts";
import {
  getEmojiDataVersion,
  lookupLoadedEmojiLabel,
  notifyEmojiDataReady,
  registerEmojiLabelLookup,
  resetEmojiLookupForTests,
  subscribeEmojiDataReady,
} from "./emoji-lookup.ts";

test("handleEmojiPickerSelect calls onSelect and honors closeOnSelect flag", () => {
  const picked: string[] = [];
  let closes = 0;

  // Default (closeOnSelect=true, reactions mode): calls onClose after select
  handleEmojiPickerSelect({
    emoji: "🎉",
    onSelect: (e) => picked.push(e),
    onClose: () => {
      closes += 1;
    },
  });
  assert.deepEqual(picked, ["🎉"]);
  assert.equal(closes, 1);

  // Composer mode (closeOnSelect=false): stays open across multiple picks
  handleEmojiPickerSelect({
    emoji: "🚀",
    onSelect: (e) => picked.push(e),
    closeOnSelect: false,
    onClose: () => {
      closes += 1;
    },
  });
  handleEmojiPickerSelect({
    emoji: "🔥",
    onSelect: (e) => picked.push(e),
    closeOnSelect: false,
    onClose: () => {
      closes += 1;
    },
  });
  assert.deepEqual(picked, ["🎉", "🚀", "🔥"]);
  assert.equal(closes, 1);
});

test("getEmojiPickerColumns adapts to 320px, 390px, and desktop widths without shrinking targets", () => {
  assert.equal(getEmojiPickerColumns(320), 6);
  assert.equal(getEmojiPickerColumns(375), 6);
  assert.equal(getEmojiPickerColumns(390), 7);
  assert.equal(getEmojiPickerColumns(767), 7);
  assert.equal(getEmojiPickerColumns(768), 8);
  assert.equal(getEmojiPickerColumns(1440), 8);
});

test("runEmojiDataResolve notifies error and recovers cleanly on retry", async () => {
  let failed = 0;
  let succeeded = 0;
  let attempt = 0;

  await assert.rejects(
    () =>
      runEmojiDataResolve(
        "en",
        {},
        {
          resolve: async () => {
            attempt += 1;
            throw new Error("Network failure");
          },
          onSuccess: () => {
            succeeded += 1;
          },
          onError: () => {
            failed += 1;
          },
        }
      ),
    /Network failure/
  );
  assert.equal(failed, 1);
  assert.equal(succeeded, 0);

  // Retrying succeeds without reporting spurious error
  const payload = await runEmojiDataResolve(
    "en",
    {},
    {
      resolve: async () => {
        attempt += 1;
        return { ok: true };
      },
      onSuccess: () => {
        succeeded += 1;
      },
      onError: () => {
        failed += 1;
      },
    }
  );
  assert.equal(attempt, 2);
  assert.equal(failed, 1);
  assert.equal(succeeded, 1);
  assert.deepEqual(payload, { ok: true });
});

test("emoji-lookup registry stays safe before load and updates subscribers when ready", () => {
  resetEmojiLookupForTests();
  assert.equal(lookupLoadedEmojiLabel("🌮"), undefined);
  assert.equal(getEmojiDataVersion(), 0);

  let notified = 0;
  const unsub = subscribeEmojiDataReady(() => {
    notified += 1;
  });
  registerEmojiLabelLookup((emoji) => (emoji === "🌮" ? "taco" : undefined));
  notifyEmojiDataReady();

  assert.equal(lookupLoadedEmojiLabel("🌮"), "taco");
  assert.equal(lookupLoadedEmojiLabel("🪐"), undefined);
  assert.equal(getEmojiDataVersion(), 1);
  assert.equal(notified, 1);

  unsub();
  resetEmojiLookupForTests();
});
