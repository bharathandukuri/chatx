import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import app from "@/app";
import { env } from "@/config/env.config";
import { User } from "@/models/user.model";
import * as emailUtils from "@/utils/email";
import { compareHashedToken, compareValue, hashToken, hashValue } from "@/utils/hash";

interface InMemoryUserRecord {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  password: string;
  isEmailVerified: boolean;
  lastEmailVerificationToken?: string;
  twoFactorEnabled: boolean;
  twoFactorTotpEnabled: boolean;
  twoFactorEmailEnabled: boolean;
  sessions: Array<{
    _id: mongoose.Types.ObjectId;
    token: string;
    expiresAt: Date;
    isRevoked: boolean;
  }>;
  comparePassword(candidate: string): Promise<boolean>;
  compareEmailVerificationToken(token: string): Promise<boolean>;
  save(): Promise<InMemoryUserRecord>;
  toJSON(): Record<string, unknown>;
}

function setupInMemoryAuthMocks() {
  const users: InMemoryUserRecord[] = [];
  const { emails: sentEmails } = emailUtils.captureTestEmails();

  function wrapRecord(raw: {
    _id: mongoose.Types.ObjectId;
    name: string;
    email: string;
    password: string;
    isEmailVerified: boolean;
    lastEmailVerificationToken?: string;
  }): InMemoryUserRecord {
    let previousToken = raw.lastEmailVerificationToken;
    const record: InMemoryUserRecord = {
      ...raw,
      twoFactorEnabled: false,
      twoFactorTotpEnabled: false,
      twoFactorEmailEnabled: false,
      sessions: [] as unknown as InMemoryUserRecord["sessions"],
      async comparePassword(candidate: string) {
        return compareValue(candidate, record.password);
      },
      async compareEmailVerificationToken(token: string) {
        return compareHashedToken(token, record.lastEmailVerificationToken || "");
      },
      async save() {
        if (
          record.lastEmailVerificationToken &&
          record.lastEmailVerificationToken !== previousToken
        ) {
          record.lastEmailVerificationToken = hashToken(
            record.lastEmailVerificationToken,
          );
          previousToken = record.lastEmailVerificationToken;
        }
        return record;
      },
      toJSON() {
        return {
          _id: record._id.toHexString(),
          name: record.name,
          email: record.email,
          isEmailVerified: record.isEmailVerified,
        };
      },
    };

    const sessionsArray = record.sessions as InMemoryUserRecord["sessions"] & {
      push: (...items: Array<Record<string, unknown>>) => number;
    };
    const origPush = Array.prototype.push;
    sessionsArray.push = function (...items: Array<Record<string, unknown>>) {
      const wrappedItems = items.map((item) => ({
        ...item,
        _id: new mongoose.Types.ObjectId(),
        isRevoked: false,
      }));
      return origPush.apply(this, wrappedItems as never);
    };

    return record;
  }

  vi.spyOn(User, "findOne").mockImplementation((query: Record<string, unknown>) => {
    const found =
      users.find((u) => (query.email ? u.email === query.email : false)) ?? null;
    return Promise.resolve(found) as never;
  });

  vi.spyOn(User, "create").mockImplementation((async (doc: {
    name: string;
    email: string;
    password: string;
    lastEmailVerificationToken?: string;
  }) => {
    const hashedPassword = await hashValue(doc.password);
    const hashedToken = doc.lastEmailVerificationToken
      ? hashToken(doc.lastEmailVerificationToken)
      : undefined;

    const record = wrapRecord({
      _id: new mongoose.Types.ObjectId(),
      name: doc.name,
      email: doc.email,
      password: hashedPassword,
      isEmailVerified: false,
      lastEmailVerificationToken: hashedToken,
    });
    users.push(record);
    return record;
  }) as never);

  return { users, sentEmails };
}

function extractVerificationUrl(html: string): string {
  const match = html.match(/href="([^"]*verify-email[^"]*)"/);
  expect(match).not.toBeNull();
  return match![1];
}

describe("Email verification flow", () => {
  afterEach(() => {
    emailUtils.clearTestEmailObservers();
    emailUtils.resetEmailTransporterForTests();
    vi.restoreAllMocks();
  });

  it("registers, emails /auth/verify-email link, verifies without session, handles reuse, and allows login", async () => {
    const { users, sentEmails } = setupInMemoryAuthMocks();

    const registerRes = await request(app).post("/api/auth/register").send({
      name: "Alice Example",
      email: "alice@example.com",
      password: "Password123!",
    });

    expect(registerRes.status).toBe(201);
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toEqual(["alice@example.com"]);
    expect(sentEmails[0].from).toBe(env.EMAIL.EMAIL_FROM);

    const verificationUrl = extractVerificationUrl(sentEmails[0].html);
    expect(sentEmails[0].text).toContain(verificationUrl);
    const parsedUrl = new URL(verificationUrl);
    expect(parsedUrl.origin).toBe(env.FRONTEND_URL);
    expect(parsedUrl.pathname).toBe("/auth/verify-email");

    const token = parsedUrl.searchParams.get("token");
    expect(token).toBeTruthy();

    // Unverified login fails clearly
    const blockedLogin = await request(app).post("/api/auth/login").send({
      email: "alice@example.com",
      password: "Password123!",
    });
    expect(blockedLogin.status).toBe(401);
    expect(blockedLogin.body.code).toBe("EMAIL_NOT_VERIFIED");

    // Verify without any session / Authorization header
    const verifyRes = await request(app)
      .get("/api/auth/verify-email")
      .query({ token });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data).toEqual({ alreadyVerified: false });
    expect(users[0].isEmailVerified).toBe(true);
    expect(users[0].lastEmailVerificationToken).toBeUndefined();

    // Already-used token returns friendly success
    const repeatVerifyRes = await request(app)
      .get("/api/auth/verify-email")
      .query({ token });
    expect(repeatVerifyRes.status).toBe(200);
    expect(repeatVerifyRes.body.message).toBe("Email is already verified");
    expect(repeatVerifyRes.body.data).toEqual({ alreadyVerified: true });

    // Login succeeds after verification
    const loginRes = await request(app).post("/api/auth/login").send({
      email: "alice@example.com",
      password: "Password123!",
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.accessToken).toBeTruthy();
    expect(loginRes.headers["set-cookie"]?.[0]).toContain("refreshToken=");
  });

  it("returns VERIFICATION_TOKEN_EXPIRED for expired verification links", async () => {
    setupInMemoryAuthMocks();

    const expiredToken = jwt.sign(
      { sub: "alice@example.com", type: "EMAIL_VERIFICATION" },
      env.VERIFICATION_TOKEN_SECRET,
      { expiresIn: "-5s" },
    );

    const res = await request(app)
      .get("/api/auth/verify-email")
      .query({ token: expiredToken });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("VERIFICATION_TOKEN_EXPIRED");
  });

  it("returns INVALID_VERIFICATION_TOKEN for forged, malformed, or wrong-purpose tokens", async () => {
    setupInMemoryAuthMocks();

    const malformedRes = await request(app)
      .get("/api/auth/verify-email")
      .query({ token: "not-a-jwt" });
    expect(malformedRes.status).toBe(400);
    expect(malformedRes.body.code).toBe("INVALID_VERIFICATION_TOKEN");

    const wrongSecretToken = jwt.sign(
      { sub: "alice@example.com", type: "EMAIL_VERIFICATION" },
      "wrong-secret",
      { expiresIn: "1h" },
    );
    const forgedRes = await request(app)
      .get("/api/auth/verify-email")
      .query({ token: wrongSecretToken });
    expect(forgedRes.status).toBe(400);
    expect(forgedRes.body.code).toBe("INVALID_VERIFICATION_TOKEN");

    const resetToken = jwt.sign(
      { sub: "alice@example.com", type: "PASSWORD_RESET" },
      env.VERIFICATION_TOKEN_SECRET,
      { expiresIn: "1h" },
    );
    const wrongTypeRes = await request(app)
      .get("/api/auth/verify-email")
      .query({ token: resetToken });
    expect(wrongTypeRes.status).toBe(400);
    expect(wrongTypeRes.body.code).toBe("INVALID_VERIFICATION_TOKEN");
  });

  it("resend flow builds identical /auth/verify-email URL and invalidates earlier token even for long emails", async () => {
    const longEmail = "very.long.email.address.exceeding.bcrypt.limit@example.com";
    const { sentEmails } = setupInMemoryAuthMocks();

    await request(app).post("/api/auth/register").send({
      name: "Bob Longemail",
      email: longEmail,
      password: "Password123!",
    });

    const firstToken = new URL(
      extractVerificationUrl(sentEmails[0].html),
    ).searchParams.get("token")!;

    await new Promise((r) => setTimeout(r, 1100));

    const resendRes = await request(app).get(
      `/api/auth/resend-verification/${encodeURIComponent(longEmail)}`,
    );
    expect(resendRes.status).toBe(200);
    expect(sentEmails).toHaveLength(2);

    const secondUrl = new URL(extractVerificationUrl(sentEmails[1].html));
    expect(secondUrl.pathname).toBe("/auth/verify-email");
    const secondToken = secondUrl.searchParams.get("token")!;
    expect(secondToken).not.toBe(firstToken);

    // Old token must fail full-length hash comparison
    const oldAttempt = await request(app)
      .get("/api/auth/verify-email")
      .query({ token: firstToken });
    expect(oldAttempt.status).toBe(400);
    expect(oldAttempt.body.code).toBe("INVALID_VERIFICATION_TOKEN");

    // New token succeeds
    const newAttempt = await request(app)
      .get("/api/auth/verify-email")
      .query({ token: secondToken });
    expect(newAttempt.status).toBe(200);
    expect(newAttempt.body.data).toEqual({ alreadyVerified: false });
  });
});
