import {
    compareHashedToken,
    compareValue,
    hashToken,
    hashValue,
} from "@/utils/hash";
import mongoose, {Document, Schema} from "mongoose";
import {fileSchema, FileSubDocument} from "@/models/file.model";

interface Location {
    city?: string;
    country?: string;
    region?: string;
}

export interface SessionSubDocument extends mongoose.Types.Subdocument {
    token: string;
    ip?: string;
    userAgent?: string;
    device?: string;
    browser?: string;
    os?: string;
    location?: Location;
    isRevoked: boolean;
    revokedAt?: Date;
    createdAt: Date;
    expiresAt: Date;
}

const sessionSchema = new Schema<SessionSubDocument>(
    {
        token: {type: String},
        ip: String,
        userAgent: String,
        device: String,
        browser: String,
        os: String,
        location: {
            city: String,
            country: String,
            region: String,
        },
        isRevoked: {type: Boolean, default: false},
        revokedAt: Date,
        expiresAt: {type: Date, required: true},
    },
    {_id: true, timestamps: {createdAt: true, updatedAt: false}},
);

export interface UserDocument extends Document {
    name: string;
    email: string;
    password: string;
    username?: string;
    dob?: Date;
    isEmailVerified: boolean;
    lastEmailVerificationToken?: string;
    passwordResetToken?: string;

    avatar?: FileSubDocument;

    bio?: string;

    isOnline: boolean;
    lastSeenAt: Date | null;

    sessions: mongoose.Types.DocumentArray<SessionSubDocument>;

    blockedUsers: mongoose.Types.ObjectId[];

    twoFactorEnabled: boolean;
    twoFactorMethod?: "totp" | "email";
    twoFactorSecret?: string;
    twoFactorTempSecret?: string;
    twoFactorEmailOtp?: string;
    twoFactorEmailOtpExpiry?: Date;

    pendingEmail?: string;
    pendingEmailVerificationToken?: string;
    pendingEmailVerificationExpiry?: Date;

    twoFactorTotpEnabled: boolean;
    twoFactorEmailEnabled: boolean;

    privacyOnlineStatus: "everyone" | "conversations" | "nobody";
    privacyLastSeen: "everyone" | "conversations" | "nobody";
    privacyReadReceipts: boolean;
    privacyAllowUnknown: boolean;

    comparePassword(candidatePassword: string): Promise<boolean>;

    compareEmailVerificationToken(token: string): Promise<boolean>;

    comparePendingEmailVerificationToken(token: string): Promise<boolean>;
}

const userSchema = new Schema<UserDocument>(
    {
        name: {type: String, required: true},
        email: {type: String, required: true, unique: true},
        password: {type: String, required: true, minlength: 6},
        username: {type: String, unique: true, sparse: true, trim: true},
        dob: {type: Date},
        isEmailVerified: {type: Boolean, default: false},
        lastEmailVerificationToken: {type: String, default: null},
        passwordResetToken: {type: String, default: null},

        avatar: fileSchema,

        bio: {type: String, default: ""},

        isOnline: {type: Boolean, default: false},
        lastSeenAt: {type: Date, default: null},

        blockedUsers: [
            {
                type: Schema.Types.ObjectId,
                ref: "User",
            },
        ],

        twoFactorEnabled: {type: Boolean, default: false},
        twoFactorMethod: {type: String, enum: ["totp", "email"]},
        twoFactorSecret: {type: String},
        twoFactorTempSecret: {type: String},
        twoFactorEmailOtp: {type: String},
        twoFactorEmailOtpExpiry: {type: Date},

        pendingEmail: {type: String},
        pendingEmailVerificationToken: {type: String},
        pendingEmailVerificationExpiry: {type: Date},

        twoFactorTotpEnabled: {type: Boolean, default: false},
        twoFactorEmailEnabled: {type: Boolean, default: false},

        privacyOnlineStatus: {type: String, enum: ["everyone", "conversations", "nobody"], default: "everyone"},
        privacyLastSeen: {type: String, enum: ["everyone", "conversations", "nobody"], default: "everyone"},
        privacyReadReceipts: {type: Boolean, default: true},
        privacyAllowUnknown: {type: Boolean, default: true},

        sessions: [sessionSchema],
    },
    {timestamps: true},
);

userSchema.pre("save", async function (this: UserDocument) {
    if (this.isModified("password")) {
        this.password = await hashValue(this.password);
    }

    if (
        this.isModified("lastEmailVerificationToken") &&
        this.lastEmailVerificationToken
    ) {
        this.lastEmailVerificationToken = hashToken(
            this.lastEmailVerificationToken,
        );
    }

    if (
        this.isModified("pendingEmailVerificationToken") &&
        this.pendingEmailVerificationToken
    ) {
        this.pendingEmailVerificationToken = await hashValue(
            this.pendingEmailVerificationToken,
        );
    }

    if (this.isModified("sessions")) {
        for (const session of this.sessions) {
            if (session.token && !session.token.startsWith("$2")) {
                session.token = await hashValue(session.token);
            }
        }
    }
});

userSchema.set("toJSON", {
    transform: function (doc, ret) {
        delete (ret as Partial<UserDocument>).password;
        delete (ret as Partial<UserDocument>).lastEmailVerificationToken;
        delete (ret as Partial<UserDocument>).passwordResetToken;
        delete (ret as Partial<UserDocument>).twoFactorSecret;
        delete (ret as Partial<UserDocument>).twoFactorTempSecret;
        delete (ret as Partial<UserDocument>).twoFactorEmailOtp;
        delete (ret as Partial<UserDocument>).pendingEmailVerificationToken;
        if (ret.sessions) {
            ret.sessions.forEach((s: any) => delete s.token);
        }
        return ret;
    },
});

userSchema.methods.comparePassword = async function (
    candidatePassword: string,
) {
    return await compareValue(candidatePassword, this.password);
};

userSchema.methods.compareEmailVerificationToken = async function (
    token: string,
) {
    const stored = this.lastEmailVerificationToken || "";
    if (stored.startsWith("$2")) {
        return await compareValue(token, stored);
    }
    return compareHashedToken(token, stored);
};

userSchema.methods.comparePendingEmailVerificationToken = async function (
    token: string,
) {
    return await compareValue(token, this.pendingEmailVerificationToken || "");
};

export const User = mongoose.model<UserDocument>("User", userSchema);
