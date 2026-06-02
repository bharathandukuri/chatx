import jwt, { JwtPayload } from "jsonwebtoken";
import { env } from "@/config/env.config";

export const VerificationTokenTypes = {
    EMAIL_VERIFICATION: "EMAIL_VERIFICATION",
    PASSWORD_RESET: "PASSWORD_RESET",
    EMAIL_CHANGE: "EMAIL_CHANGE",
} as const;

export type VerificationTokenType =
    (typeof VerificationTokenTypes)[keyof typeof VerificationTokenTypes];

interface VerificationPayload extends JwtPayload {
    sub: string;
    type: VerificationTokenType;
    exp: number;
}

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

export const isVerificationTokenValid = (
    token: string,
    tokenType: VerificationTokenType,
) => {
    try {
        const decoded = jwt.verify(
            token,
            env.VERIFICATION_TOKEN_SECRET,
        ) as VerificationPayload;

        return decoded.type === tokenType;
    } catch (error) {
        return false;
    }
};

export const getVerificationTokenPayload = (token: string) => {
    try {
        return jwt.verify(
            token,
            env.VERIFICATION_TOKEN_SECRET,
        ) as VerificationPayload;
    } catch (error) {
        return null;
    }
};
