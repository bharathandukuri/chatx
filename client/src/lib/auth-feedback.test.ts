import assert from "node:assert/strict";
import test from "node:test";
import { evaluatePasswordStrength } from "./auth-feedback.ts";

test("evaluatePasswordStrength caps short passwords at score 1 even with mixed characters", () => {
  const empty = evaluatePasswordStrength("");
  assert.equal(empty.score, 0);
  assert.equal(empty.label, "At least 8 characters");

  const shortMixed = evaluatePasswordStrength("Ab1!");
  assert.equal(shortMixed.score, 1);
  assert.equal(shortMixed.label, "Too short");
  assert.equal(shortMixed.requirements[0].met, false);
});

test("evaluatePasswordStrength scores 8+ character passwords cleanly across Weak, Good, and Strong", () => {
  const weak = evaluatePasswordStrength("abcdefgh");
  assert.equal(weak.score, 1);
  assert.equal(weak.label, "Weak");

  const good = evaluatePasswordStrength("Abcdefg1");
  assert.equal(good.score, 3);
  assert.equal(good.label, "Good");

  const strong = evaluatePasswordStrength("StrongPass1!");
  assert.equal(strong.score, 4);
  assert.equal(strong.label, "Strong");
  assert.equal(
    strong.requirements.every((r) => r.met),
    true
  );
});
