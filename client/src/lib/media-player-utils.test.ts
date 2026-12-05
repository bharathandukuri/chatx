import assert from "node:assert/strict";
import test from "node:test";
import {
  getActiveMediaId,
  registerActiveMedia,
  releaseActiveMedia,
  resetActiveMediaForTests,
} from "./media-playback-controller.ts";
import {
  clampSeekTime,
  computeBufferedPercent,
  computeMediaProgressPercent,
  formatMediaTime,
  getNextPlaybackRate,
  getSeekTimeFromFraction,
  isFiniteMediaDuration,
  probeInfinityMediaDuration,
  resolveDisplayDurationState,
  stepSeekTime,
} from "./media-player-utils.ts";

test("formatMediaTime formats seconds, minutes, hours, and non-finite edge cases cleanly", () => {
  assert.equal(formatMediaTime(0), "0:00");
  assert.equal(formatMediaTime(9.8), "0:09");
  assert.equal(formatMediaTime(75), "1:15");
  assert.equal(formatMediaTime(3661), "1:01:01");
  assert.equal(formatMediaTime(-3), "0:00");
  assert.equal(formatMediaTime(Number.NaN), "0:00");
  assert.equal(formatMediaTime(Number.POSITIVE_INFINITY), "0:00");
});

test("seek, progress, buffered percent, and playback speed math compute accurate bounds", () => {
  assert.equal(clampSeekTime(-4, 20), 0);
  assert.equal(clampSeekTime(12, 20), 12);
  assert.equal(clampSeekTime(29, 20), 20);
  assert.equal(stepSeekTime(3, -5, 20), 0);
  assert.equal(stepSeekTime(17, 5, 20), 20);
  assert.equal(stepSeekTime(6, 5, 20), 11);

  assert.equal(getSeekTimeFromFraction(-0.5, 40), 0);
  assert.equal(getSeekTimeFromFraction(0.25, 40), 10);
  assert.equal(getSeekTimeFromFraction(2, 40), 40);
  assert.equal(getSeekTimeFromFraction(0.5, Number.POSITIVE_INFINITY), 0);

  assert.equal(computeMediaProgressPercent(5, 20), 25);
  assert.equal(computeMediaProgressPercent(25, 20), 100);
  assert.equal(computeMediaProgressPercent(5, 0), 0);
  assert.equal(computeMediaProgressPercent(5, Number.POSITIVE_INFINITY), 0);

  const mockRanges = {
    length: 2,
    start: (i: number) => (i === 0 ? 0 : 12),
    end: (i: number) => (i === 0 ? 8 : 20),
  };
  assert.equal(computeBufferedPercent(mockRanges, 4, 40), 20);
  assert.equal(computeBufferedPercent(mockRanges, 15, 40), 50);
  assert.equal(computeBufferedPercent(null, 4, 40), 0);

  assert.equal(getNextPlaybackRate(1), 1.5);
  assert.equal(getNextPlaybackRate(1.5), 2);
  assert.equal(getNextPlaybackRate(2), 1);
});

test("Infinity-duration audio falls back to elapsed-only display and probes finite duration cleanly", () => {
  assert.equal(isFiniteMediaDuration(Number.POSITIVE_INFINITY), false);
  assert.equal(isFiniteMediaDuration(0), false);
  assert.equal(isFiniteMediaDuration(12.4), true);

  const unknownState = resolveDisplayDurationState({
    currentTime: 4.2,
    rawDuration: Number.POSITIVE_INFINITY,
  });
  assert.equal(unknownState.isDurationKnown, false);
  assert.equal(unknownState.duration, 0);
  assert.equal(unknownState.elapsedLabel, "0:04");
  assert.equal(unknownState.totalLabel, null);
  assert.equal(unknownState.timeDisplay, "0:04");
  assert.equal(unknownState.progressPercent, 0);

  const resolvedState = resolveDisplayDurationState({
    currentTime: 4.2,
    rawDuration: Number.POSITIVE_INFINITY,
    fallbackDuration: 12.4,
  });
  assert.equal(resolvedState.isDurationKnown, true);
  assert.equal(resolvedState.timeDisplay, "0:04 / 0:12");
  assert.ok(resolvedState.progressPercent > 33 && resolvedState.progressPercent < 35);

  // Exercise probeInfinityMediaDuration event resolution and cursor reset
  const listeners = new Map<string, Set<() => void>>();
  let curTime = 0;
  let dur = Number.POSITIVE_INFINITY;
  const assignedTimeHistory: number[] = [];

  const fakeMedia = {
    get duration() {
      return dur;
    },
    get currentTime() {
      return curTime;
    },
    set currentTime(val: number) {
      curTime = val;
      assignedTimeHistory.push(val);
    },
    addEventListener(type: string, fn: () => void) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: () => void) {
      listeners.get(type)?.delete(fn);
    },
  };

  let resolvedDuration = 0;
  const cleanup = probeInfinityMediaDuration(
    fakeMedia,
    (d) => {
      resolvedDuration = d;
    },
    500
  );

  // Immediately sought far forward to trigger Chrome duration calculation
  assert.equal(assignedTimeHistory[0], 1e101);
  dur = 14.8;
  for (const fn of listeners.get("durationchange") ?? []) fn();

  assert.equal(resolvedDuration, 14.8);
  assert.equal(curTime, 0);
  cleanup();
});

test("single-playback controller pauses any previous player when another starts", () => {
  resetActiveMediaForTests();
  const pausedIds: string[] = [];

  const unregisterAudio1 = registerActiveMedia("audio-1", () => {
    pausedIds.push("audio-1");
  });
  assert.equal(getActiveMediaId(), "audio-1");
  assert.equal(pausedIds.length, 0);

  // Re-registering same ID does not pause self
  registerActiveMedia("audio-1", () => {
    pausedIds.push("audio-1");
  });
  assert.equal(pausedIds.length, 0);

  // Starting video-2 pauses audio-1
  const unregisterVideo2 = registerActiveMedia("video-2", () => {
    pausedIds.push("video-2");
  });
  assert.deepEqual(pausedIds, ["audio-1"]);
  assert.equal(getActiveMediaId(), "video-2");

  // Releasing old owner does not clear active video-2
  releaseActiveMedia("audio-1");
  assert.equal(getActiveMediaId(), "video-2");
  unregisterAudio1();
  assert.equal(getActiveMediaId(), "video-2");

  // Unregistering video-2 clears active owner cleanly
  unregisterVideo2();
  assert.equal(getActiveMediaId(), null);

  resetActiveMediaForTests();
});
