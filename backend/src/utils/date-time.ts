export type Time = `${number}${"s" | "m" | "h" | "d" | "w" | "M" | "y"}`;

const TIME_REGEX = /^(\d+)([smhdwMy])$/;

export const validateTime = (time: string): Time => {
    const isValid = TIME_REGEX.test(time);
    if (!isValid) {
        throw new Error(
            `Invalid time format: "${time}". Expected a number followed by s, m, h, d, w, M, or y (e.g., "15m", "7d").`,
        );
    }
    return time as Time;
};

const getParts = (time: string) => {
    const match = time.match(TIME_REGEX);
    if (!match) throw new Error(`Invalid time format: ${time}`);
    return {
        value: parseInt(match[1], 10),
        unit: match[2],
    };
};

export const parseTime = (time: Time): number => {
    const { value, unit } = getParts(time);

    switch (unit) {
        case "s":
            return value * 1000;
        case "m":
            return value * 60 * 1000;
        case "h":
            return value * 60 * 60 * 1000;
        case "d":
            return value * 24 * 60 * 60 * 1000;
        case "w":
            return value * 7 * 24 * 60 * 60 * 1000;
        case "M":
            return value * 30 * 24 * 60 * 60 * 1000;
        case "y":
            return value * 365 * 24 * 60 * 60 * 1000;
        default:
            throw new Error("Invalid time unit");
    }
};

export const parseDate = (time: Time): Date => {
    return new Date(Date.now() + parseTime(time));
};

export const timeToString = (time: Time): string => {
    const { value, unit } = getParts(time);
    const labels: Record<string, string> = {
        s: "seconds",
        m: "minutes",
        h: "hours",
        d: "days",
        w: "weeks",
        M: "months",
        y: "years",
    };
    return `${value} ${labels[unit]}`;
};

export const isExpired = (date: Date | number): boolean => {
    return new Date().getTime() > new Date(date).getTime();
};
