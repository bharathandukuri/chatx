import { HTTP_STATUS } from "@/config/http.config";
import { asyncHandler } from "@/middlewares/asyncHandler";
import { successResponse } from "@/utils/api-response";
import { clearRefreshCookie, setRefreshCookie } from "@/utils/cookies";
import {
    forgotPassword,
    loginUser,
    logoutAllUser,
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

export const registerHandler = asyncHandler(async (req, res) => {
    const {name, email, password} = req.validated?.body ?? req.body;
    const newUser = await registerUser({name, email, password});
    successResponse(
        res,
        HTTP_STATUS.CREATED,
        "User registered successfully. Please check your email to verify your account.",
        newUser,
    );
});

export const verifyEmailHandler = asyncHandler(async (req, res) => {
    const {token} = req.validated?.query ?? req.query;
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
    const {email} = req.validated?.params ?? req.params;
    await resendVerification(email);
    return successResponse(
        res,
        HTTP_STATUS.OK,
        "If an unverified account exists for that email, a verification link has been sent.",
    );
});

export const loginHandler = asyncHandler(async (req, res) => {
    const {email, password} = req.validated?.body ?? req.body;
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

    setRefreshCookie(req, res, result.refreshToken!);

    return successResponse(res, HTTP_STATUS.OK, "Login successful", {
        accessToken: result.accessToken,
        user: result.user,
    });
});

export const logoutHandler = asyncHandler(async (req, res) => {
    const refreshToken = req.cookies.refreshToken;
    await logoutUser(refreshToken);

    clearRefreshCookie(req, res);

    return successResponse(res, HTTP_STATUS.OK, "Logged out successfully");
});

export const logoutAllHandler = asyncHandler(async (req, res) => {
    await logoutAllUser(req.user!._id.toHexString());
    clearRefreshCookie(req, res);
    return successResponse(res, HTTP_STATUS.OK, "Logged out from all devices");
});

export const forgotPasswordHandler = asyncHandler(async (req, res) => {
    const {email} = req.validated?.params ?? req.params;
    await forgotPassword(email);
    return successResponse(
        res,
        HTTP_STATUS.OK,
        "If an account exists for that email, a password reset link has been sent.",
    );
});

export const resetPasswordHandler = asyncHandler(async (req, res) => {
    const {token, password} = req.validated?.body ?? req.body;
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

    if (result.newRefreshToken) {
        setRefreshCookie(req, res, result.newRefreshToken);
    }

    return successResponse(res, HTTP_STATUS.OK, "Tokens refreshed successfully", {
        accessToken: result.newAccessToken,
    });
});

export const verifyEmailChangeHandler = asyncHandler(async (req, res) => {
    const {token} = req.validated?.query ?? req.query;

    await verifyEmailChange(token);
    return successResponse(res, HTTP_STATUS.OK, "New email verified successfully");
});

export const sendMfaOtpHandler = asyncHandler(async (req, res) => {
    const {mfaToken} = req.validated?.body ?? req.body;
    const result = await sendMfaOtp(mfaToken);
    return successResponse(res, HTTP_STATUS.OK, result.message);
});

export const verifyMfaLoginHandler = asyncHandler(async (req, res) => {
    const {mfaToken, code, method} = req.validated?.body ?? req.body;
    const result = await verifyMfaLogin({mfaToken, code, method}, req.requestInfo);

    setRefreshCookie(req, res, result.refreshToken);

    return successResponse(res, HTTP_STATUS.OK, "Login successful", {
        accessToken: result.accessToken,
        user: result.user,
    });
});
