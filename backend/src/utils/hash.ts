import crypto from "node:crypto";
import bcrypt from "bcrypt";

export const hashValue = async (password: string): Promise<string> => {
    const saltRounds = 10;
    return await bcrypt.hash(password, saltRounds);
};

export const compareValue = async (
    password: string,
    hash: string,
): Promise<boolean> => {
    return await bcrypt.compare(password, hash);
};

/**
 * Deterministic full-length SHA-256 hash for high-entropy tokens (e.g. JWTs),
 * avoiding bcrypt's 72-byte input truncation limit.
 */
export const hashToken = (token: string): string => {
    return crypto.createHash("sha256").update(token).digest("hex");
};

export const compareHashedToken = (
    token: string,
    storedHash: string,
): boolean => {
    if (!storedHash) return false;
    const candidate = Buffer.from(hashToken(token), "utf8");
    const expected = Buffer.from(storedHash, "utf8");
    if (candidate.length !== expected.length) return false;
    return crypto.timingSafeEqual(candidate, expected);
};
