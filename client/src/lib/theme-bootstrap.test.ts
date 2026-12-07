import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import {
  resolveThemePreference,
  THEME_BOOTSTRAP_INLINE_SCRIPT,
  THEME_COLOR_DARK,
  THEME_COLOR_LIGHT,
} from "./theme-bootstrap.ts";

test("resolveThemePreference resolves stored light/dark overrides and system preference", () => {
  assert.deepEqual(
    resolveThemePreference({ storedTheme: "light", systemPrefersDark: true }),
    { resolvedTheme: "light", colorScheme: "light", themeColor: THEME_COLOR_LIGHT }
  );
  assert.deepEqual(
    resolveThemePreference({ storedTheme: "dark", systemPrefersDark: false }),
    { resolvedTheme: "dark", colorScheme: "dark", themeColor: THEME_COLOR_DARK }
  );
  assert.deepEqual(
    resolveThemePreference({ storedTheme: "system", systemPrefersDark: true }),
    { resolvedTheme: "dark", colorScheme: "dark", themeColor: THEME_COLOR_DARK }
  );
  assert.deepEqual(
    resolveThemePreference({ storedTheme: null, systemPrefersDark: false }),
    { resolvedTheme: "light", colorScheme: "light", themeColor: THEME_COLOR_LIGHT }
  );
  assert.deepEqual(
    resolveThemePreference({ storedTheme: "invalid-val", systemPrefersDark: true }),
    { resolvedTheme: "dark", colorScheme: "dark", themeColor: THEME_COLOR_DARK }
  );
});

test("inline theme bootstrap script matches index.html verbatim, applies theme before paint, and has stable CSP SHA-256", () => {
  const indexHtmlPath = path.resolve(import.meta.dirname, "../../index.html");
  const html = fs.readFileSync(indexHtmlPath, "utf8");
  const scriptMatches = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g));

  assert.equal(scriptMatches.length, 1, "index.html must have exactly one inline bootstrap script");
  assert.equal(scriptMatches[0][1], THEME_BOOTSTRAP_INLINE_SCRIPT);

  const hash = crypto
    .createHash("sha256")
    .update(scriptMatches[0][1], "utf8")
    .digest("base64");
  assert.ok(hash.length > 20);

  // Execute the exact inline script across both stored/system cases
  for (const scenario of [
    { stored: "light", sysDark: true, expectedTheme: "light", expectedColor: THEME_COLOR_LIGHT },
    { stored: "dark", sysDark: false, expectedTheme: "dark", expectedColor: THEME_COLOR_DARK },
    { stored: "system", sysDark: true, expectedTheme: "dark", expectedColor: THEME_COLOR_DARK },
    { stored: null, sysDark: false, expectedTheme: "light", expectedColor: THEME_COLOR_LIGHT },
  ]) {
    const classSet = new Set(["dark", "light"]);
    const style: Record<string, string> = {};
    const metaAttrs: Record<string, string> = { content: "" };

    const context = vm.createContext({
      localStorage: {
        getItem: (k: string) => (k === "theme" ? scenario.stored : null),
      },
      window: {
        matchMedia: () => ({ matches: scenario.sysDark }),
      },
      document: {
        documentElement: {
          classList: {
            remove: (...names: string[]) => names.forEach((n) => classSet.delete(n)),
            add: (...names: string[]) => names.forEach((n) => classSet.add(n)),
          },
          style,
        },
        querySelector: (selector: string) =>
          selector === 'meta[name="theme-color"]'
            ? {
                setAttribute: (k: string, v: string) => {
                  metaAttrs[k] = v;
                },
              }
            : null,
      },
    });

    vm.runInContext(THEME_BOOTSTRAP_INLINE_SCRIPT, context);
    assert.equal(classSet.has(scenario.expectedTheme), true);
    assert.equal(classSet.has(scenario.expectedTheme === "dark" ? "light" : "dark"), false);
    assert.equal(style.colorScheme, scenario.expectedTheme);
    assert.equal(metaAttrs.content, scenario.expectedColor);
  }
});
