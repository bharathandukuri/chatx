import {env} from "@/config/env.config";
import {SessionSubDocument, User} from "@/models/user.model";
import {
    EmailVerificationSubject, ForgotPasswordSubject,
    generate2FAOtpTemplate,
    generateEmailVerificationTemplate, generateForgotPasswordTemplate,
    TwoFAOtpSubject,
} from "@/templates/email-templates";
import {BadRequestError, NotFoundError, UnauthorizedError,} from "@/utils/app-error";
import {isExpired, parseDate} from "@/utils/date-time";
import {sendEmail} from "@/utils/email";
import {compareValue} from "@/utils/hash";
import {generateAccessToken, generateJWT, generateRefreshToken, verifyJWT, verifyRefreshToken,} from "@/utils/jwt";
import {
    generateVerificationToken,
    getVerificationTokenPayload,
    VerificationTokenTypes,
    verifyVerificationToken,
} from "@/utils/verificationToken";
import speakeasy from "speakeasy";
import crypto from "crypto";
import {LoginSchemaType, MfaLoginSchemaType, RegisterSchemaType, ResetPasswordSchemaType} from "@/schema/auth.schema";
import {RequestInfo} from "@/@types/global";

function buildEmailVerificationLink(token: string): string {
    return `${env.FRONTEND_URL}/auth/verify-email?token=${encodeURIComponent(token)}`;
}

export async function registerUser(data: RegisterSchemaType) {
    const {name, email, password} = data;

    const existingUser = await User.findOne({email});
    if (existingUser) {
        throw new BadRequestError("Email already exists", "EMAIL_ALREADY_EXISTS");
    }

    const verificationToken = generateVerificationToken(
        email,
        "EMAIL_VERIFICATION",
    );
    const verificationLink = buildEmailVerificationLink(verificationToken);

    const newUser = await User.create({
        name,
        email,
        password,
        lastEmailVerificationToken: verificationToken,
    });

    await sendEmail(
        email,
        EmailVerificationSubject,
        generateEmailVerificationTemplate(name, email, verificationLink),
    );

    return newUser;
}

export async function verifyEmail(
    token: string,
): Promise<{ alreadyVerified: boolean }> {
    const verification = verifyVerificationToken(
        token,
        VerificationTokenTypes.EMAIL_VERIFICATION,
    );

    if (verification.status === "invalid") {
        throw new BadRequestError(
            "Invalid or missing token",
            "INVALID_VERIFICATION_TOKEN",
        );
    }

    if (verification.status === "expired") {
        throw new BadRequestError(
            "Verification link has expired. Please request a new one.",
            "VERIFICATION_TOKEN_EXPIRED",
        );
    }

    const user = await User.findOne({email: verification.payload.sub});

    if (!user) {
        throw new BadRequestError("User not found", "USER_NOT_FOUND");
    }

    if (user.isEmailVerified) {
        return {alreadyVerified: true};
    }

    if (!(await user.compareEmailVerificationToken(token))) {
        throw new BadRequestError(
            "Invalid verification token",
            "INVALID_VERIFICATION_TOKEN",
        );
    }

    user.isEmailVerified = true;
    user.lastEmailVerificationToken = undefined;
    await user.save();

    return {alreadyVerified: false};
}

export async function resendVerification(email: string): Promise<void> {
    const user = await User.findOne({email});

    if (!user) {
        throw new NotFoundError("User not found", "USER_NOT_FOUND");
    }

    if (user.isEmailVerified) {
        throw new BadRequestError(
            "Email is already verified",
            "EMAIL_ALREADY_VERIFIED",
        );
    }

    const verificationToken = generateVerificationToken(
        email,
        "EMAIL_VERIFICATION",
    );
    const verificationLink = buildEmailVerificationLink(verificationToken);

    user.lastEmailVerificationToken = verificationToken;
    await user.save();

    await sendEmail(
        email,
        EmailVerificationSubject,
        generateEmailVerificationTemplate(user.name, email, verificationLink),
    );
}

export async function loginUser(
    data: LoginSchemaType,
    requestInfo: RequestInfo | undefined,
): Promise<{
    mfaRequired?: boolean;
    mfaToken?: string;
    allowedMethods?: string[];
    accessToken?: string;
    refreshToken?: string;
    user?: typeof User.prototype;
    expiresAt?: Date;
}> {
    const {email, password} = data;

    const user = await User.findOne({email});

    if (!user) {
        throw new UnauthorizedError(
            "Invalid email or password",
            "INVALID_CREDENTIALS",
        );
    }

    if (!user.isEmailVerified) {
        throw new UnauthorizedError(
            "Email is not verified. Please check your email to verify your account.",
            "EMAIL_NOT_VERIFIED",
        );
    }

    const isPasswordValid = await user.comparePassword(password);

    if (!isPasswordValid) {
        throw new UnauthorizedError(
            "Invalid email or password",
            "INVALID_CREDENTIALS",
        );
    }

    if (user.twoFactorEnabled) {
        const mfaToken = generateJWT(
            user._id.toHexString(),
            "5m",
            env.JWT.ACCESS_TOKEN_SECRET,
            {purpose: "mfa_verification"}
        );
        const allowedMethods: ("totp" | "email")[] = [];
        if (user.twoFactorTotpEnabled) allowedMethods.push("totp");
        if (user.twoFactorEmailEnabled) allowedMethods.push("email");

        return {
            mfaRequired: true,
            mfaToken,
            allowedMethods,
        };
    }

    if (user.sessions.length >= 5) {
        user.sessions.shift();
    }

    const expiresAt = parseDate(env.JWT.REFRESH_TOKEN_EXPIRES_IN);

    const sessionCount = user.sessions.push({
        ...requestInfo,
        expiresAt,
    });

    const session: SessionSubDocument = user.sessions[sessionCount - 1];
    const sessionId = session._id.toHexString();

    const accessToken = generateAccessToken(user._id.toHexString(), sessionId);
    const refreshToken = generateRefreshToken(user._id.toHexString(), sessionId);

    session.token = refreshToken;

    await user.save();

    return {accessToken, refreshToken, user, expiresAt};
}

export async function logoutUser(
    refreshToken: string | undefined,
): Promise<void> {
    if (refreshToken) {
        try {
            const decoded = verifyRefreshToken(refreshToken);
            const {sub, sid} = decoded;

            await User.updateOne(
                {_id: sub, "sessions._id": sid},
                {
                    $set: {
                        "sessions.$.isRevoked": true,
                        "sessions.$.revokedAt": new Date(),
                    },
                },
            );
        } catch (error) {
            // Ignore token verification errors during logout
        }
    }
}

export async function forgotPassword(email: string): Promise<void> {
    const user = await User.findOne({email});

    if (!user) {
        throw new NotFoundError("User not found", "USER_NOT_FOUND");
    }

    const resetToken = generateVerificationToken(email, "PASSWORD_RESET");
    const resetLink = `${env.FRONTEND_URL}/auth/reset-password?token=${resetToken}`;

    user.passwordResetToken = resetToken;
    await user.save();

    await sendEmail(
        email,
        ForgotPasswordSubject,
        generateForgotPasswordTemplate(user.name, resetLink),
    );
}

export async function resetPassword(data: ResetPasswordSchemaType): Promise<void> {
    const {token, password} = data;

    const payload = getVerificationTokenPayload(token);

    if (!payload) {
        throw new BadRequestError(
            "Invalid or missing token",
            "INVALID_VERIFICATION_TOKEN",
        );
    }

    if (isExpired(new Date(payload.exp! * 1000))) {
        throw new BadRequestError(
            "Verification token has expired",
            "VERIFICATION_TOKEN_EXPIRED",
        );
    }

    const user = await User.findOne({
        email: payload.sub,
        passwordResetToken: token,
    });

    if (!user) {
        throw new BadRequestError(
            "Invalid or expired reset token",
            "INVALID_VERIFICATION_TOKEN",
        );
    }

    user.password = password;
    user.passwordResetToken = undefined;
    user.sessions = [] as any;

    await user.save();
}

export async function refreshTokens(
    refreshToken: string | undefined,
): Promise<{
    newAccessToken: string;
    newRefreshToken: string;
    exp: number;
}> {
    if (!refreshToken) {
        throw new UnauthorizedError("Refresh token missing", "INVALID_SESSION");
    }

    let decoded;
    try {
        decoded = verifyRefreshToken(refreshToken);
    } catch (error: any) {
        throw new UnauthorizedError(
            error.name === "TokenExpiredError"
                ? "Session expired"
                : "Invalid refresh token",
            "SESSION_EXPIRED",
        );
    }
    const {sub, sid, exp} = decoded;

    const user = await User.findById(sub);
    if (!user) {
        throw new UnauthorizedError("User not found", "UNAUTHORIZED");
    }

    const session: SessionSubDocument | null = user.sessions.id(sid);

    if (!session || session.isRevoked || isExpired(session.expiresAt)) {
        throw new UnauthorizedError(
            "Session expired or revoked",
            "SESSION_EXPIRED",
        );
    }

    const isMatch = await compareValue(refreshToken, session.token);

    if (!isMatch) {
        session.isRevoked = true;
        session.revokedAt = new Date();
        await user.save();

        throw new UnauthorizedError(
            "Security breach detected. Please login again.",
            "SECURITY_BREACH",
        );
    }

    const newRefreshToken = generateRefreshToken(
        user._id.toHexString(),
        sid,
        exp,
    );
    const newAccessToken = generateAccessToken(user._id.toHexString(), sid);

    session.token = newRefreshToken;
    await user.save();

    return {newAccessToken, newRefreshToken, exp};
}

export async function verifyEmailChange(token: string): Promise<void> {
    const payload = getVerificationTokenPayload(token);

    if (!payload) {
        throw new BadRequestError(
            "Invalid or missing token",
            "INVALID_VERIFICATION_TOKEN",
        );
    }

    if (isExpired(new Date(payload.exp! * 1000))) {
        throw new BadRequestError(
            "Verification token has expired",
            "VERIFICATION_TOKEN_EXPIRED",
        );
    }

    const user = await User.findOne({
        pendingEmail: payload.sub,
    });

    if (!user) {
        throw new BadRequestError("User not found or email change request not found", "USER_NOT_FOUND");
    }

    if (!(await user.comparePendingEmailVerificationToken(token))) {
        throw new BadRequestError(
            "Invalid verification token",
            "INVALID_VERIFICATION_TOKEN",
        );
    }

    user.email = user.pendingEmail!;
    user.pendingEmail = undefined;
    user.pendingEmailVerificationToken = undefined;
    user.pendingEmailVerificationExpiry = undefined;
    user.isEmailVerified = true;
    await user.save();
}

export async function sendMfaOtp(mfaToken: string): Promise<{ message: string }> {
    let decoded;
    try {
        decoded = verifyJWT(mfaToken, env.JWT.ACCESS_TOKEN_SECRET);
        if ((decoded as any).purpose !== "mfa_verification") {
            throw new Error("Invalid token purpose");
        }
    } catch (err) {
        throw new BadRequestError("Invalid or expired MFA token", "INVALID_MFA_TOKEN");
    }

    const user = await User.findById(decoded.sub);
    if (!user || !user.twoFactorEmailEnabled) {
        throw new BadRequestError("User not found or Email 2FA is not enabled", "BAD_REQUEST");
    }

    const otp = crypto.randomInt(100000, 999999).toString();
    const expiry = parseDate(env.VERIFICATION_TOKEN_EXPIRES_IN);

    user.twoFactorEmailOtp = otp;
    user.twoFactorEmailOtpExpiry = expiry;
    await user.save();

    await sendEmail(
        user.email,
        TwoFAOtpSubject,
        generate2FAOtpTemplate(user.name, otp),
    );

    return {message: "OTP sent successfully to your email."};
}

export async function verifyMfaLogin(
    data: MfaLoginSchemaType,
    requestInfo: any,
): Promise<{
    accessToken: string;
    refreshToken: string;
    user: typeof User.prototype;
    expiresAt: Date;
}> {
    const {mfaToken, code, method} = data;

    let decoded;
    try {
        decoded = verifyJWT(mfaToken, env.JWT.ACCESS_TOKEN_SECRET);
        if ((decoded as any).purpose !== "mfa_verification") {
            throw new Error("Invalid token purpose");
        }
    } catch (err) {
        throw new BadRequestError("Invalid or expired MFA token", "INVALID_MFA_TOKEN");
    }

    const user = await User.findById(decoded.sub);
    if (!user || !user.twoFactorEnabled) {
        throw new BadRequestError("User not found or 2FA not enabled", "BAD_REQUEST");
    }

    if (method === "totp") {
        if (!user.twoFactorTotpEnabled || !user.twoFactorSecret) {
            throw new BadRequestError("TOTP is not enabled for this user", "BAD_REQUEST");
        }
        const isValid = speakeasy.totp.verify({
            secret: user.twoFactorSecret,
            encoding: "base32",
            token: code,
            window: 2,
        });
        if (!isValid) {
            throw new BadRequestError("Invalid verification code", "TWO_FA_INVALID_CODE");
        }
    } else if (method === "email") {
        if (!user.twoFactorEmailEnabled || !user.twoFactorEmailOtp) {
            throw new BadRequestError("Email OTP is not enabled or not requested", "BAD_REQUEST");
        }
        if (!user.twoFactorEmailOtpExpiry || user.twoFactorEmailOtpExpiry < new Date()) {
            throw new BadRequestError("OTP has expired", "TWO_FA_CODE_EXPIRED");
        }
        if (user.twoFactorEmailOtp !== code) {
            throw new BadRequestError("Invalid OTP", "TWO_FA_INVALID_CODE");
        }
        user.twoFactorEmailOtp = undefined;
        user.twoFactorEmailOtpExpiry = undefined;
    } else {
        throw new BadRequestError("Invalid MFA method", "BAD_REQUEST");
    }

    if (user.sessions.length >= 5) {
        user.sessions.shift();
    }

    const expiresAt = parseDate(env.JWT.REFRESH_TOKEN_EXPIRES_IN);

    const sessionCount = user.sessions.push({
        ...requestInfo,
        expiresAt,
    });

    const session: SessionSubDocument = user.sessions[sessionCount - 1];
    const sessionId = session._id.toHexString();

    const accessToken = generateAccessToken(user._id.toHexString(), sessionId);
    const refreshToken = generateRefreshToken(user._id.toHexString(), sessionId);

    session.token = refreshToken;
    await user.save();

    return {accessToken, refreshToken, user, expiresAt};
}
