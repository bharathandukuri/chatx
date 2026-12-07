import assert from "node:assert/strict";
import test from "node:test";
import { resolveForgotPasswordPrefill } from "./forgot-password-prefill.ts";

test("resolveForgotPasswordPrefill requires signed-in user matching router state email", () => {
  assert.equal(
    resolveForgotPasswordPrefill({
      isAuthenticated: false,
      signedInEmail: "alice@chatx.local",
      routerState: { fromAccountSettings: true, prefillEmail: "alice@chatx.local" },
    }),
    ""
  );

  assert.equal(
    resolveForgotPasswordPrefill({
      isAuthenticated: true,
      signedInEmail: "alice@chatx.local",
      routerState: null,
    }),
    ""
  );

  assert.equal(
    resolveForgotPasswordPrefill({
      isAuthenticated: true,
      signedInEmail: "alice@chatx.local",
      routerState: { fromAccountSettings: true, prefillEmail: "bob@chatx.local" },
    }),
    ""
  );

  assert.equal(
    resolveForgotPasswordPrefill({
      isAuthenticated: true,
      signedInEmail: "alice@chatx.local",
      routerState: { fromAccountSettings: true, prefillEmail: "ALICE@chatx.local" },
    }),
    "alice@chatx.local"
  );
});
