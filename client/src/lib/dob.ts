export const MIN_DOB_AGE_YEARS = 13;
export const MAX_DOB_AGE_YEARS = 120;

const YMD_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface YmdParts {
  year: number;
  month: number;
  day: number;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function getLocalTodayYmd(referenceDate: Date = new Date()): YmdParts {
  return {
    year: referenceDate.getFullYear(),
    month: referenceDate.getMonth() + 1,
    day: referenceDate.getDate(),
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

export function compareYmd(a: YmdParts, b: YmdParts): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

export function calculateAgeYears(dob: YmdParts, today: YmdParts): number {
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
  todayYmd: YmdParts = getLocalTodayYmd()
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

/** Formats a local calendar Date (e.g. from DayPicker) to YYYY-MM-DD without UTC timezone shift. */
export function formatLocalDateToYmd(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** Parses a canonical YYYY-MM-DD string to a local calendar Date for DayPicker without UTC shift. */
export function parseYmdToLocalDate(value: string | undefined | null): Date | undefined {
  if (typeof value !== "string") return undefined;
  const parsed = parseStrictYmd(value.trim());
  if (!parsed) return undefined;
  return new Date(parsed.year, parsed.month - 1, parsed.day);
}

/** Normalizes a stored API DOB (UTC ISO string, Date, YYYY-MM-DD, YYYY/MM/DD, MM/DD/YYYY, or text date) into canonical YYYY-MM-DD. */
export function normalizeStoredDobToYmd(
  value: string | Date | null | undefined
): string {
  if (!value) return "";
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return "";

    const isoPrefixMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:$|T|\s)/.exec(trimmed);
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
      : formatLocalDateToYmd(d);
  }
  if (Number.isNaN(value.getTime())) return "";
  return `${value.getUTCFullYear()}-${pad2(value.getUTCMonth() + 1)}-${pad2(value.getUTCDate())}`;
}

export interface DateFieldControl {
  state: { meta: { isTouched: boolean } };
  handleChange: (nextValue: string) => void;
  handleBlur: () => void;
}

/**
 * Updates a date field value and immediately recalculates blur validation
 * whenever the field is already touched or forceTouch is requested.
 */
export function applyDateFieldChange(
  field: DateFieldControl,
  nextValue: string,
  forceTouch: boolean
): void {
  const shouldRevalidateBlur = forceTouch || field.state.meta.isTouched;
  field.handleChange(nextValue);
  if (shouldRevalidateBlur) {
    field.handleBlur();
  }
}
