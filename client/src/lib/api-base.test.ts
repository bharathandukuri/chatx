import assert from "node:assert/strict";
import test from "node:test";
import {
  resolveApiBaseUrl,
  resolveSocketOrigin,
  resolveUploadUrl,
} from "./api-base.ts";

test("defaults to /api when VITE_BACKEND_URL is unset or empty", () => {
  assert.equal(resolveApiBaseUrl(undefined), "/api");
  assert.equal(resolveApiBaseUrl(""), "/api");
  assert.equal(resolveApiBaseUrl("   "), "/api");
  assert.equal(resolveApiBaseUrl("/"), "/api");
});

test("normalizes /api and trims trailing slashes", () => {
  assert.equal(resolveApiBaseUrl("/api"), "/api");
  assert.equal(resolveApiBaseUrl("/api/"), "/api");
  assert.equal(resolveApiBaseUrl("/api///"), "/api");
  assert.equal(resolveSocketOrigin("/api"), undefined);
  assert.equal(
    resolveUploadUrl("/uploads/avatars/avatar.png", "/api"),
    "/uploads/avatars/avatar.png"
  );
  assert.equal(
    resolveUploadUrl("uploads/images/photo.png", "/api"),
    "/uploads/images/photo.png"
  );
});

test("detects stale legacy origin-only URL (http://localhost:8000), logs in dev, and appends /api", () => {
  const warnings: string[] = [];
  const devResult = resolveApiBaseUrl("http://localhost:8000", {
    isDev: true,
    onLegacyWarning: (msg) => warnings.push(msg),
  });

  assert.equal(devResult, "http://localhost:8000/api");
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /\/api/);
  assert.match(warnings[0], /\.env/);

  // Also works with trailing slash and stays silent outside dev mode
  const prodWarnings: string[] = [];
  assert.equal(
    resolveApiBaseUrl("http://localhost:8000/", {
      isDev: false,
      onLegacyWarning: (msg) => prodWarnings.push(msg),
    }),
    "http://localhost:8000/api"
  );
  assert.equal(prodWarnings.length, 0);

  assert.equal(resolveSocketOrigin(devResult), "http://localhost:8000");
  assert.equal(
    resolveUploadUrl("/uploads/avatars/avatar.png", devResult),
    "http://localhost:8000/uploads/avatars/avatar.png"
  );
});

test("keeps http://localhost:8000/api intact without logging a legacy warning", () => {
  const warnings: string[] = [];
  const base = resolveApiBaseUrl("http://localhost:8000/api", {
    isDev: true,
    onLegacyWarning: (msg) => warnings.push(msg),
  });

  assert.equal(base, "http://localhost:8000/api");
  assert.equal(warnings.length, 0);
  assert.equal(resolveSocketOrigin(base), "http://localhost:8000");
  assert.equal(
    resolveUploadUrl("/uploads/documents/file.pdf", base),
    "http://localhost:8000/uploads/documents/file.pdf"
  );
});

test("handles https production URLs (with /api and origin-only)", () => {
  const prodWarnings: string[] = [];
  const prodWithApi = resolveApiBaseUrl("https://chat.example.com/api/", {
    isDev: true,
    onLegacyWarning: (msg) => prodWarnings.push(msg),
  });
  assert.equal(prodWithApi, "https://chat.example.com/api");
  assert.equal(prodWarnings.length, 0);
  assert.equal(resolveSocketOrigin(prodWithApi), "https://chat.example.com");
  assert.equal(
    resolveUploadUrl("/uploads/avatars/user.png", prodWithApi),
    "https://chat.example.com/uploads/avatars/user.png"
  );
  assert.equal(
    resolveUploadUrl("https://cdn.example.com/external.png", prodWithApi),
    "https://cdn.example.com/external.png"
  );

  // Origin-only https URL also upgrades to /api cleanly
  const legacyWarnings: string[] = [];
  const legacyProd = resolveApiBaseUrl("https://chat.example.com", {
    isDev: true,
    onLegacyWarning: (msg) => legacyWarnings.push(msg),
  });
  assert.equal(legacyProd, "https://chat.example.com/api");
  assert.equal(legacyWarnings.length, 1);
  assert.equal(resolveSocketOrigin(legacyProd), "https://chat.example.com");
});
