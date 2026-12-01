import assert from "node:assert/strict";
import test from "node:test";
import { FieldApi, FormApi } from "@tanstack/form-core";
import { z } from "zod";
import {
  MAX_DOB_AGE_YEARS,
  MIN_DOB_AGE_YEARS,
  applyDateFieldChange,
  formatLocalDateToYmd,
  normalizeStoredDobToYmd,
  parseYmdToLocalDate,
  validateDobString,
} from "./dob.ts";

const FIXED_TODAY = { year: 2026, month: 12, day: 1 };

test("validateDobString validates required, format, calendar dates, future dates, and exact age boundaries", () => {
  assert.equal(validateDobString("", FIXED_TODAY), "Date of birth is required");
  assert.equal(validateDobString("   ", FIXED_TODAY), "Date of birth is required");
  assert.equal(
    validateDobString("1996/04/14", FIXED_TODAY),
    "Enter date as YYYY-MM-DD"
  );
  assert.equal(
    validateDobString("2024-02-30", FIXED_TODAY),
    "Please enter a valid calendar date"
  );
  assert.equal(
    validateDobString("2023-02-29", FIXED_TODAY),
    "Please enter a valid calendar date"
  );
  assert.equal(
    validateDobString("2024-02-29", FIXED_TODAY),
    `You must be at least ${MIN_DOB_AGE_YEARS} years old`
  );
  assert.equal(
    validateDobString("2026-12-02", FIXED_TODAY),
    "Date of birth cannot be in the future"
  );
  assert.equal(
    validateDobString("2013-12-02", FIXED_TODAY),
    `You must be at least ${MIN_DOB_AGE_YEARS} years old`
  );
  assert.equal(validateDobString("2013-12-01", FIXED_TODAY), null);
  assert.equal(
    validateDobString(`${FIXED_TODAY.year - MAX_DOB_AGE_YEARS - 1}-01-01`, FIXED_TODAY),
    "Please enter a valid date of birth"
  );
  assert.equal(validateDobString("1996-04-14", FIXED_TODAY), null);
});

test("YYYY-MM-DD formatting and parsing preserve calendar day without timezone shift", () => {
  const local = new Date(1996, 3, 14);
  const formatted = formatLocalDateToYmd(local);
  assert.equal(formatted, "1996-04-14");

  const reparsed = parseYmdToLocalDate(formatted);
  assert.ok(reparsed);
  assert.equal(reparsed.getFullYear(), 1996);
  assert.equal(reparsed.getMonth(), 3);
  assert.equal(reparsed.getDate(), 14);

  assert.equal(normalizeStoredDobToYmd("1996-04-14T00:00:00.000Z"), "1996-04-14");
  assert.equal(normalizeStoredDobToYmd(new Date("1996-04-14T00:00:00.000Z")), "1996-04-14");
  assert.equal(normalizeStoredDobToYmd("1996/4/7"), "1996-04-07");
  assert.equal(normalizeStoredDobToYmd("04/14/1996"), "1996-04-14");
  assert.equal(normalizeStoredDobToYmd("Apr 14, 1996"), "1996-04-14");
  assert.equal(normalizeStoredDobToYmd("1890-01-01T00:00:00.000Z"), "1890-01-01");
  assert.equal(normalizeStoredDobToYmd("not-a-date"), "");
});

test("Profile settings schema preserves untouched legacy DOBs while validating changed DOBs", async () => {
  const makeProfileSchema = (initialDob: string) =>
    z.object({
      name: z.string().min(2),
      dob: z.string().superRefine((val, ctx) => {
        if (val.trim() === initialDob.trim()) return;
        const err = validateDobString(val, FIXED_TODAY);
        if (err) ctx.addIssue({ code: "custom", message: err });
      }),
    });

  // Legacy under-13 DOB stays valid for saving unrelated profile fields
  const form = new FormApi({
    defaultValues: { name: "Legacy User", dob: "2018-05-01" },
    validators: {
      onChange: makeProfileSchema("2018-05-01"),
      onBlur: makeProfileSchema("2018-05-01"),
      onSubmit: makeProfileSchema("2018-05-01"),
    },
  });
  form.mount();

  const nameField = new FieldApi({ form, name: "name" });
  const dobField = new FieldApi({ form, name: "dob" });
  nameField.mount();
  dobField.mount();

  nameField.handleChange("Updated Name");
  assert.equal(form.state.canSubmit, true);

  // Attempting to change DOB to another invalid/under-13 date fails immediately
  applyDateFieldChange(dobField, "2020-01-01", true);
  assert.equal(dobField.state.meta.isValid, false);
  assert.equal(form.state.canSubmit, false);

  // Restoring or updating to a valid DOB clears the error immediately
  applyDateFieldChange(dobField, "1996-04-14", true);
  assert.equal(dobField.state.meta.isValid, true);
  assert.deepEqual(dobField.state.meta.errors, []);
  assert.equal(form.state.canSubmit, true);
});

test("TanStack Form DOB field clears blur and submit errors immediately upon valid change, clear, or pick", async () => {
  const schema = z.object({
    dob: z.string().superRefine((val, ctx) => {
      const err = validateDobString(val, FIXED_TODAY);
      if (err) ctx.addIssue({ code: "custom", message: err });
    }),
  });

  const form = new FormApi({
    defaultValues: { dob: "" },
    validators: {
      onChange: schema,
      onBlur: schema,
      onSubmit: schema,
    },
  });
  form.mount();

  const field = new FieldApi({
    form,
    name: "dob",
  });
  field.mount();

  // Submit while empty sets onBlur/onSubmit/onChange errors
  await form.handleSubmit();
  assert.equal(field.state.meta.isValid, false);
  assert.ok(field.state.meta.errors.length > 0);

  // Pick a valid date from calendar -> clears ALL error slots immediately
  applyDateFieldChange(field, "1996-04-14", true);
  assert.equal(field.state.meta.isValid, true);
  assert.deepEqual(field.state.meta.errors, []);

  // Enter future date -> shows future error immediately
  applyDateFieldChange(field, "2099-01-01", true);
  assert.equal(field.state.meta.isValid, false);

  // Type valid date without calling blur separately -> error clears immediately
  applyDateFieldChange(field, "2000-05-10", false);
  assert.equal(field.state.meta.isValid, true);
  assert.deepEqual(field.state.meta.errors, []);

  // Clear field -> required error shows immediately
  applyDateFieldChange(field, "", true);
  assert.equal(field.state.meta.isValid, false);

  // Pick another valid date -> error clears immediately
  applyDateFieldChange(field, "1998-01-19", true);
  assert.equal(field.state.meta.isValid, true);
  assert.deepEqual(field.state.meta.errors, []);
});
