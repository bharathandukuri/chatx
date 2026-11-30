import {env} from "@/config/env.config";
import {HTTP_STATUS} from "@/config/http.config";
import {asyncHandler} from "@/middlewares/asyncHandler";
import {
    emailSchema,
    loginSchema, mfaLoginSchema, mfaOtpSchema,
    regitserSchema,
    resetPasswordSchema,
    verifyEmailChangeSchema, verifyEmailSchema,
} from "@/schema/auth.schema";
import {successResponse} from "@/utils/api-response";
import {
    forgotPassword,
    loginUser,
    logoutUser,
    refreshTokens,
    registerUser,
    resendVerification,
    resetPassword,
    sendMfaOtp,
    verifyEmail,
    verifyEmailChange,
    verifyMfaLogin,
} from "@/services/auth.service";
import {BadRequestError} from "@/utils/app-error";

export const registerHandler = asyncHandler(async (req, res) => {
    const {name, email, password} = regitserSchema.parse(req.body);
    const newUser = await registerUser({name, email, password});
    successResponse(
        res,
        HTTP_STATUS.CREATED,
        "User registered successfully. Please check your email to verify your account.",
        newUser,
    );
});

export const verifyEmailHandler = asyncHandler(async (req, res) => {
    const {token} = verifyEmailSchema.parse(req.query);
    const result = await verifyEmail(token);
    successResponse(
        res,
        HTTP_STATUS.OK,
        result.alreadyVerified
            ? "Email is already verified"
            : "Email verified successfully",
        result,
    );
});

export const resendVerificationHandler = asyncHandler(async (req, res) => {
    const email = emailSchema.parse(req.params.email);
    await resendVerification(email);
    return successResponse(
        res,
        HTTP_STATUS.OK,
        "Verification email resent successfully.",
    );
});

export const loginHandler = asyncHandler(async (req, res) => {
    const {email, password} = loginSchema.parse(req.body);
    const result = await loginUser(
        {email, password},
        req.requestInfo,
    );

    if (result.mfaRequired) {
        return successResponse(res, HTTP_STATUS.OK, "MFA code required", {
            mfaRequired: true,
            mfaToken: result.mfaToken,
            allowedMethods: result.allowedMethods,
        });
    }

    res.cookie("refreshToken", result.refreshToken!, {
        httpOnly: true,
        path: "/",
        sameSite: env.NODE_ENV === "production" ? "strict" : "lax",
        secure: env.NODE_ENV === "production",
    });

    return successResponse(res, HTTP_STATUS.OK, "Login successful", {
        accessToken: result.accessToken,
        user: result.user,
    });
});

export const logoutHandler = asyncHandler(async (req, res) => {
    const refreshToken = req.cookies.refreshToken;
    await logoutUser(refreshToken);

    res.clearCookie("refreshToken", {
        httpOnly: true,
        path: "/",
        sameSite: env.NODE_ENV === "production" ? "strict" : "lax",
        secure: env.NODE_ENV === "production",
    });

    return successResponse(res, HTTP_STATUS.OK, "Logged out successfully");
});

export const forgotPasswordHandler = asyncHandler(async (req, res) => {
    const email = emailSchema.parse(req.params.email);
    await forgotPassword(email);
    return successResponse(
        res,
        HTTP_STATUS.OK,
        "Password reset link sent to your email.",
    );
});

export const resetPasswordHandler = asyncHandler(async (req, res) => {
    const {token, password} = resetPasswordSchema.parse(req.body);
    await resetPassword({token, password});
    return successResponse(
        res,
        HTTP_STATUS.OK,
        "Password reset successful. Please login again.",
    );
});

export const refreshHandler = asyncHandler(async (req, res) => {
    const refreshToken = req.cookies.refreshToken;

    const result = await refreshTokens(refreshToken);

    res.cookie("refreshToken", result.newRefreshToken, {
        httpOnly: true,
        path: "/",
        sameSite: env.NODE_ENV === "production" ? "strict" : "lax",
        secure: env.NODE_ENV === "production",
    });

    return successResponse(res, HTTP_STATUS.OK, "Tokens refreshed successfully", {
        accessToken: result.newAccessToken,
    });
});

export const verifyEmailChangeHandler = asyncHandler(async (req, res) => {
    const {token} = verifyEmailChangeSchema.parse(req.query);

    await verifyEmailChange(token);
    return successResponse(res, HTTP_STATUS.OK, "New email verified successfully");
});

export const sendMfaOtpHandler = asyncHandler(async (req, res) => {
    const {mfaToken} = mfaOtpSchema.parse(req.body);
    const result = await sendMfaOtp(mfaToken);
    return successResponse(res, HTTP_STATUS.OK, result.message);
});

export const verifyMfaLoginHandler = asyncHandler(async (req, res) => {
    const {mfaToken, code, method} = mfaLoginSchema.parse(req.body);
    const result = await verifyMfaLogin({mfaToken, code, method}, req.requestInfo);

    res.cookie("refreshToken", result.refreshToken, {
        httpOnly: true,
        path: "/",
        sameSite: env.NODE_ENV === "production" ? "strict" : "lax",
        secure: env.NODE_ENV === "production",
    });

    return successResponse(res, HTTP_STATUS.OK, "Login successful", {
        accessToken: result.accessToken,
        user: result.user,
    });
});
