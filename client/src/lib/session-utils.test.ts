import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  formatRelativeSessionTime,
  parseSessionDevice,
} from "./session-utils.ts";

describe("session-utils", () => {
  it("extracts browser, OS, and device type from desktop and mobile UA strings cleanly", () => {
    const linuxChrome = parseSessionDevice(
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    );
    assert.deepEqual(linuxChrome, {
      browser: "Chrome 131.0",
      os: "Linux",
      deviceType: "desktop",
      label: "Chrome 131.0 on Linux",
    });

    const iosSafari = parseSessionDevice(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
    );
    assert.equal(iosSafari.browser, "Safari 18.1");
    assert.equal(iosSafari.os, "iOS 18.1");
    assert.equal(iosSafari.deviceType, "mobile");

    const ipadFirefox = parseSessionDevice(
      "Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/124.0 Mobile/15E148 Safari/605.1.15"
    );
    assert.equal(ipadFirefox.browser, "Firefox 124.0");
    assert.equal(ipadFirefox.os, "iPadOS 17.4");
    assert.equal(ipadFirefox.deviceType, "tablet");

    const winEdge = parseSessionDevice(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.2849.68"
    );
    assert.equal(winEdge.browser, "Edge 130.0");
    assert.equal(winEdge.os, "Windows 10/11");
    assert.equal(winEdge.deviceType, "desktop");
  });

  it("falls back cleanly without exposing raw UA text when UA is empty or unrecognized", () => {
    const empty = parseSessionDevice("", {
      browser: "Firefox 128",
      os: "macOS",
      device: "desktop",
    });
    assert.equal(empty.label, "Firefox 128 on macOS");
    assert.equal(empty.deviceType, "desktop");

    const unknown = parseSessionDevice("CustomBot/9.9");
    assert.equal(unknown.label, "Unknown browser");
  });

  it("formats relative session activity timestamps cleanly", () => {
    const now = new Date("2026-12-07T00:00:00Z").getTime();
    assert.equal(
      formatRelativeSessionTime("2026-12-06T23:59:35Z", now),
      "Just now"
    );
    assert.equal(
      formatRelativeSessionTime("2026-12-06T23:45:00Z", now),
      "15m ago"
    );
    assert.equal(
      formatRelativeSessionTime("2026-12-06T20:00:00Z", now),
      "4h ago"
    );
    assert.equal(
      formatRelativeSessionTime("2026-12-02T00:00:00Z", now),
      "5d ago"
    );
    assert.equal(formatRelativeSessionTime("bad-date", now), "Unknown");
  });
});
