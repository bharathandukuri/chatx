import { env } from "@/config/env.config";
import { Resend } from "resend";
import { AppError, ERROR_CODES } from "./app-error";
import { HTTP_STATUS } from "@/config/http.config";

export const sendEmail = async (to: string, subject: string, html: string) => {
    const resend = new Resend(env.RESEND_API_KEY);

    const { error } = await resend.emails.send({
        from: "onboarding@resend.dev",
        to: to,
        subject: subject,
        html: html,
    });

    if (error) {
        throw new AppError(
            HTTP_STATUS.INTERNAL_SERVER_ERROR,
            "Failed to send email",
            ERROR_CODES.EMAIL_SENDING_FAILED,
            {
                details: error.message,
            },
        );
    }
};
