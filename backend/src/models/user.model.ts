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
    _id: mongoose.Types.ObjectId;
    token: string;
    previousToken?: string;
    previousTokenExpiresAt?: Date;
    ip?: string;
    userAgent?: string;
    device?: string;
    browser?: string;
    os?: string;
    location?: Location;
    isRevoked: boolean;
    revokedAt?: Date;
    lastActive?: Date;
    createdAt: Date;
    expiresAt: Date;
}

const sessionSchema = new Schema<SessionSubDocument>(
    {
        token: {type: String},
        previousToken: {type: String},
        previousTokenExpiresAt: {type: Date},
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
        lastActive: Date,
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
    twoFactorEmailOtpAttempts: number;
    twoFactorTotpLastStep?: number;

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

    comparePasswordResetToken(token: string): Promise<boolean>;

    compareTwoFactorEmailOtp(otp: string): Promise<boolean>;
}

const userSchema = new Schema<UserDocument>(
    {
        name: {type: String, required: true},
        email: {type: String, required: true, unique: true, lowercase: true, trim: true},
        password: {type: String, required: true, minlength: 6},
        username: {type: String, trim: true},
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
        twoFactorEmailOtpAttempts: {type: Number, default: 0},
        twoFactorTotpLastStep: {type: Number},

        pendingEmail: {type: String, lowercase: true, trim: true},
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

userSchema.index(
    {username: 1},
    {unique: true, sparse: true, collation: {locale: "en", strength: 2}},
);
userSchema.index({blockedUsers: 1});
userSchema.index({isOnline: 1});

function isHashedDigest(value: string): boolean {
    return value.startsWith("$2") || /^[a-f0-9]{64}$/i.test(value);
}

async function compareStoredSecret(
    candidate: string,
    stored?: string,
): Promise<boolean> {
    if (!stored) return false;
    if (stored.startsWith("$2")) {
        return await compareValue(candidate, stored);
    }
    return compareHashedToken(candidate, stored);
}

userSchema.pre("save", async function (this: UserDocument) {
    if (this.isModified("email") && this.email) {
        this.email = this.email.trim().toLowerCase();
    }

    if (this.isModified("pendingEmail") && this.pendingEmail) {
        this.pendingEmail = this.pendingEmail.trim().toLowerCase();
    }

    if (this.isModified("password")) {
        this.password = await hashValue(this.password);
    }

    if (
        this.isModified("lastEmailVerificationToken") &&
        this.lastEmailVerificationToken &&
        !isHashedDigest(this.lastEmailVerificationToken)
    ) {
        this.lastEmailVerificationToken = hashToken(
            this.lastEmailVerificationToken,
        );
    }

    if (
        this.isModified("passwordResetToken") &&
        this.passwordResetToken &&
        !isHashedDigest(this.passwordResetToken)
    ) {
        this.passwordResetToken = hashToken(this.passwordResetToken);
    }

    if (
        this.isModified("pendingEmailVerificationToken") &&
        this.pendingEmailVerificationToken &&
        !isHashedDigest(this.pendingEmailVerificationToken)
    ) {
        this.pendingEmailVerificationToken = hashToken(
            this.pendingEmailVerificationToken,
        );
    }

    if (
        this.isModified("twoFactorEmailOtp") &&
        this.twoFactorEmailOtp &&
        !isHashedDigest(this.twoFactorEmailOtp)
    ) {
        this.twoFactorEmailOtp = hashToken(this.twoFactorEmailOtp);
    }

    if (this.isModified("sessions")) {
        for (const session of this.sessions) {
            if (session.token && !isHashedDigest(session.token)) {
                session.token = hashToken(session.token);
            }
        }
    }
});

userSchema.set("toJSON", {
    transform: function (_doc, ret) {
        delete (ret as Partial<UserDocument>).password;
        delete (ret as Partial<UserDocument>).lastEmailVerificationToken;
        delete (ret as Partial<UserDocument>).passwordResetToken;
        delete (ret as Partial<UserDocument>).twoFactorSecret;
        delete (ret as Partial<UserDocument>).twoFactorTempSecret;
        delete (ret as Partial<UserDocument>).twoFactorEmailOtp;
        delete (ret as Partial<UserDocument>).twoFactorEmailOtpExpiry;
        delete (ret as Partial<UserDocument>).twoFactorEmailOtpAttempts;
        delete (ret as Partial<UserDocument>).twoFactorTotpLastStep;
        delete (ret as Partial<UserDocument>).pendingEmailVerificationToken;
        delete (ret as Partial<UserDocument>).pendingEmailVerificationExpiry;
        if (ret.sessions) {
            ret.sessions.forEach((s: any) => {
                delete s.token;
                delete s.previousToken;
                delete s.previousTokenExpiresAt;
            });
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
    return await compareStoredSecret(token, this.lastEmailVerificationToken);
};

userSchema.methods.comparePendingEmailVerificationToken = async function (
    token: string,
) {
    return await compareStoredSecret(token, this.pendingEmailVerificationToken);
};

userSchema.methods.comparePasswordResetToken = async function (token: string) {
    return await compareStoredSecret(token, this.passwordResetToken);
};

userSchema.methods.compareTwoFactorEmailOtp = async function (otp: string) {
    return await compareStoredSecret(otp, this.twoFactorEmailOtp);
};

export const User = mongoose.model<UserDocument>("User", userSchema);
