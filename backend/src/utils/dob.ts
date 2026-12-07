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

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Converts a validated YYYY-MM-DD string into a UTC-midnight Date without timezone drift. */
export function parseYmdToUtcDate(rawValue: string): Date {
  const parsed = parseStrictYmd(rawValue.trim());
  if (!parsed) {
    throw new Error(`Invalid canonical YYYY-MM-DD date: "${rawValue}"`);
  }
  return new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
}

/** Normalizes a stored/legacy DOB (Date, ISO string, YYYY/MM/DD, MM/DD/YYYY, or text date) into YYYY-MM-DD. */
export function normalizeStoredDobToYmd(
  value: string | Date | null | undefined,
): string {
  if (!value) return "";
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return "";

    const isoPrefixMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:$|T|\s)/.exec(
      trimmed,
    );
    if (isoPrefixMatch) {
      const candidate = `${isoPrefixMatch[1]}-${pad2(Number(isoPrefixMatch[2]))}-${pad2(Number(isoPrefixMatch[3]))}`;
      return parseStrictYmd(candidate) ? candidate : "";
    }

    const slashUsMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
    if (slashUsMatch) {
      const candidate = `${slashUsMatch[3]}-${pad2(Number(slashUsMatch[1]))}-${pad2(Number(slashUsMatch[2]))}`;
      return parseStrictYmd(candidate) ? candidate : "";
    }

    const parsedTime = Date.parse(trimmed);
    if (Number.isNaN(parsedTime)) return "";
    const d = new Date(parsedTime);
    const hasExplicitTz = /(?:Z|[+-]\d{2}:?\d{2}|GMT|UTC)$/i.test(trimmed);
    return hasExplicitTz
      ? `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`
      : `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }
  if (Number.isNaN(value.getTime())) return "";
  return `${value.getUTCFullYear()}-${pad2(value.getUTCMonth() + 1)}-${pad2(value.getUTCDate())}`;
}
