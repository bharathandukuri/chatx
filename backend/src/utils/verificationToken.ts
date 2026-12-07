import jwt, { JwtPayload, TokenExpiredError } from "jsonwebtoken";
import { env } from "@/config/env.config";

export const VerificationTokenTypes = {
    EMAIL_VERIFICATION: "EMAIL_VERIFICATION",
    PASSWORD_RESET: "PASSWORD_RESET",
    EMAIL_CHANGE: "EMAIL_CHANGE",
} as const;

export type VerificationTokenType =
    (typeof VerificationTokenTypes)[keyof typeof VerificationTokenTypes];

export interface VerificationPayload extends JwtPayload {
    sub: string;
    type: VerificationTokenType;
    exp: number;
}

export type VerifyTokenResult =
    | { status: "valid"; payload: VerificationPayload }
    | { status: "expired"; payload: VerificationPayload }
    | { status: "invalid" };

export const generateVerificationToken = (
    userId: string,
    tokenType: VerificationTokenType,
) => {
    return jwt.sign(
        { sub: userId, type: tokenType },
        env.VERIFICATION_TOKEN_SECRET,
        { expiresIn: env.VERIFICATION_TOKEN_EXPIRES_IN },
    );
};

export const verifyVerificationToken = (
    token: string,
    expectedType?: VerificationTokenType,
): VerifyTokenResult => {
    try {
        const decoded = jwt.verify(
            token,
            env.VERIFICATION_TOKEN_SECRET,
        ) as VerificationPayload;

        if (!decoded?.sub || (expectedType && decoded.type !== expectedType)) {
            return { status: "invalid" };
        }

        return { status: "valid", payload: decoded };
    } catch (error) {
        if (error instanceof TokenExpiredError) {
            const decoded = jwt.decode(token) as VerificationPayload | null;
            if (!decoded?.sub || (expectedType && decoded.type !== expectedType)) {
                return { status: "invalid" };
            }
            return { status: "expired", payload: decoded };
        }
        return { status: "invalid" };
    }
};

export const isVerificationTokenValid = (
    token: string,
    tokenType: VerificationTokenType,
) => {
    return verifyVerificationToken(token, tokenType).status === "valid";
};

export const getVerificationTokenPayload = (token: string) => {
    const result = verifyVerificationToken(token);
    return result.status === "valid" ? result.payload : null;
};
