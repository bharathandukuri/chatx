import crypto from "node:crypto";
import { env } from "@/config/env.config";
import jwt, { SignOptions } from "jsonwebtoken";

export type JwtPayload = {
    sub: string;
    sid: string;
    iat: number;
    exp: number;
};

export const verifyJWT = (token: string, secret: string) => {
    return jwt.verify(token, secret) as JwtPayload;
};

export const generateJWT = (
    sub: string,
    expiresIn: string | number,
    secret: string,
    data?: object,
) => {
    return jwt.sign({ sub, ...data }, secret, {
        expiresIn,
    } as SignOptions);
};

export const generateAccessToken = (userId: string, sessionId: string) => {
    return generateJWT(
        userId,
        env.JWT.ACCESS_TOKEN_EXPIRES_IN,
        env.JWT.ACCESS_TOKEN_SECRET,
        { sid: sessionId },
    );
};

export const generateRefreshToken = (
    userId: string,
    sessionId: string,
    expireAt?: number,
) => {
    let expiresIn: string | number = env.JWT.REFRESH_TOKEN_EXPIRES_IN;

    if (expireAt) {
        const nowInSeconds = Math.floor(Date.now() / 1000);
        expiresIn = Math.max(0, expireAt - nowInSeconds);
    }

    return generateJWT(userId, expiresIn, env.JWT.REFRESH_TOKEN_SECRET, {
        sid: sessionId,
        jti: crypto.randomUUID(),
    });
};

export const verifyAccessToken = (token: string) => {
    return verifyJWT(token, env.JWT.ACCESS_TOKEN_SECRET);
};

export const verifyRefreshToken = (token: string) => {
    return verifyJWT(token, env.JWT.REFRESH_TOKEN_SECRET);
};
