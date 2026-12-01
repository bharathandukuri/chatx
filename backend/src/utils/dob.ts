export const MIN_DOB_AGE_YEARS = 13;
export const MAX_DOB_AGE_YEARS = 120;

const YMD_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface YmdParts {
  year: number;
  month: number;
  day: number;
}

export function getUtcTodayYmd(referenceDate: Date = new Date()): YmdParts {
  return {
    year: referenceDate.getUTCFullYear(),
    month: referenceDate.getUTCMonth() + 1,
    day: referenceDate.getUTCDate(),
  };
}

export function parseStrictYmd(value: string): YmdParts | null {
  const match = YMD_PATTERN.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const utcCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    utcCheck.getUTCFullYear() !== year ||
    utcCheck.getUTCMonth() !== month - 1 ||
    utcCheck.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

function compareYmd(a: YmdParts, b: YmdParts): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

function calculateAgeYears(dob: YmdParts, today: YmdParts): number {
  let age = today.year - dob.year;
  if (
    today.month < dob.month ||
    (today.month === dob.month && today.day < dob.day)
  ) {
    age -= 1;
  }
  return age;
}

/** Validates a canonical YYYY-MM-DD date of birth string against calendar and age bounds. */
export function validateDobString(
  rawValue: string | undefined | null,
  todayYmd: YmdParts = getUtcTodayYmd(),
): string | null {
  const value = typeof rawValue === "string" ? rawValue.trim() : "";
  if (!value) {
    return "Date of birth is required";
  }

  if (!YMD_PATTERN.test(value)) {
    return "Enter date as YYYY-MM-DD";
  }

  const parsed = parseStrictYmd(value);
  if (!parsed) {
    return "Please enter a valid calendar date";
  }

  if (compareYmd(parsed, todayYmd) > 0) {
    return "Date of birth cannot be in the future";
  }

  const age = calculateAgeYears(parsed, todayYmd);
  if (age < MIN_DOB_AGE_YEARS) {
    return `You must be at least ${MIN_DOB_AGE_YEARS} years old`;
  }

  if (age > MAX_DOB_AGE_YEARS) {
    return "Please enter a valid date of birth";
  }

  return null;
}

/** Converts a validated YYYY-MM-DD string into a UTC-midnight Date without timezone drift. */
export function parseYmdToUtcDate(rawValue: string): Date {
  const parsed = parseStrictYmd(rawValue.trim());
  if (!parsed) {
    throw new Error(`Invalid canonical YYYY-MM-DD date: "${rawValue}"`);
  }
  return new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
}
