import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import speakeasy from "speakeasy";
import request from "supertest";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import app from "@/app";
import { env } from "@/config/env.config";
import { User } from "@/models/user.model";
import * as socketModule from "@/socket";
import * as emailUtils from "@/utils/email";
import { hashToken } from "@/utils/hash";
import {
  analyzeIdentityMigration,
  executeIdentityMigration,
} from "../scripts/migrate-case-insensitive-identity";
import { assertTestDatabaseUri } from "./setup";

const TEST_MONGO_URI = process.env.MONGO_URI ?? "mongodb://127.0.0.1:27017/chatx-test";

function extractCookieValue(setCookieHeaders: string[] | string | undefined, name: string): string | null {
  if (!setCookieHeaders) return null;
  const list = Array.isArray(setCookieHeaders) ? setCookieHeaders : [setCookieHeaders];
  for (const raw of list) {
    const match = raw.match(new RegExp(`(?:^|;)\\s*${name}=([^;]+)`));
    if (match) return match[1];
  }
  return null;
}

function extractTokenFromEmailHtml(html: string, pathSegment: string): string {
  const escaped = pathSegment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = html.match(new RegExp(`href="([^"]*${escaped}[^"]*)"`));
  expect(match).not.toBeNull();
  const token = new URL(match![1]).searchParams.get("token");
  expect(token).toBeTruthy();
  return token!;
}

async function createVerifiedUser(params: {
  name?: string;
  email: string;
  password?: string;
  username?: string;
  dob?: Date;
}) {
  return await User.create({
    name: params.name ?? "Test User",
    email: params.email,
    password: params.password ?? "Password123!",
    username: params.username,
    dob: params.dob ?? new Date("1995-01-01"),
    isEmailVerified: true,
  });
}

describe("Auth & session security integration", () => {
  beforeAll(async () => {
    assertTestDatabaseUri(TEST_MONGO_URI);
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_MONGO_URI);
    }
    if (!mongoose.connection.name.endsWith("-test")) {
      throw new Error(
        `Refusing to run destructive test cleanup on non-test DB "${mongoose.connection.name}"`,
      );
    }
    await User.syncIndexes();
  });

  beforeEach(async () => {
    await User.deleteMany({});
  });

  afterEach(() => {
    delete process.env.RATE_LIMIT_ENABLED;
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await User.deleteMany({});
    await mongoose.disconnect();
  });

  it("mounts API strictly under /api, scopes refreshToken cookie to /api/auth, and supports supertest agent refresh on the same path", async () => {
    await createVerifiedUser({ email: "cookie-test@example.com" });

    // Unprefixed root API path is no longer mounted
    const legacyRootLogin = await request(app).post("/auth/login").send({
      email: "cookie-test@example.com",
      password: "Password123!",
    });
    expect(legacyRootLogin.status).toBe(404);

    // Supertest agent persists cookies strictly matching Path=/api/auth
    const agent = request.agent(app);
    const apiLogin = await agent.post("/api/auth/login").send({
      email: "cookie-test@example.com",
      password: "Password123!",
    });
    expect(apiLogin.status).toBe(200);
    expect(apiLogin.headers["x-content-type-options"]).toBe("nosniff");
    expect(apiLogin.headers["cross-origin-resource-policy"]).toBe("cross-origin");

    const apiCookie = apiLogin.headers["set-cookie"]?.[0] ?? "";
    expect(apiCookie).toContain("refreshToken=");
    expect(apiCookie).toContain("HttpOnly");
    expect(apiCookie).toContain("SameSite=Lax");
    expect(apiCookie).toContain("Max-Age=");
    expect(apiCookie).toContain("Path=/api/auth");

    // Cookie automatically applies on /api/auth/refresh
    const refreshRes = await agent.post("/api/auth/refresh");
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();
  });

  it("handles parallel refresh requests via atomic rotation + 30s grace window, then revokes on reuse outside grace", async () => {
    await createVerifiedUser({ email: "race@example.com" });
    const emitSpy = vi.spyOn(socketModule, "emitToUser").mockImplementation(() => {});

    const loginRes = await request(app).post("/api/auth/login").send({
      email: "race@example.com",
      password: "Password123!",
    });
    const cookie1 = extractCookieValue(loginRes.headers["set-cookie"], "refreshToken")!;
    expect(cookie1).toBeTruthy();

    // Parallel multi-tab refresh with the same initial token
    const [r1, r2] = await Promise.all([
      request(app)
        .post("/api/auth/refresh")
        .set("Cookie", `refreshToken=${cookie1}`),
      request(app)
        .post("/api/auth/refresh")
        .set("Cookie", `refreshToken=${cookie1}`),
    ]);

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r1.body.data.accessToken).toBeTruthy();
    expect(r2.body.data.accessToken).toBeTruthy();

    const rotatedCookies = [
      extractCookieValue(r1.headers["set-cookie"], "refreshToken"),
      extractCookieValue(r2.headers["set-cookie"], "refreshToken"),
    ].filter((c): c is string => Boolean(c));

    // Exactly one tab performed rotation and returned the new cookie
    expect(rotatedCookies).toHaveLength(1);
    const cookie2 = rotatedCookies[0];
    expect(cookie2).not.toBe(cookie1);

    const userAfterRace = await User.findOne({ email: "race@example.com" });
    expect(userAfterRace?.sessions[0].isRevoked).toBe(false);
    expect(userAfterRace?.sessions[0].token).toBe(hashToken(cookie2));
    expect(userAfterRace?.sessions[0].previousToken).toBe(hashToken(cookie1));

    // Rotate forward with cookie2 -> invalidates cookie1 grace slot and rotates to cookie3
    const r3 = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", `refreshToken=${cookie2}`);
    expect(r3.status).toBe(200);
    const cookie3 = extractCookieValue(r3.headers["set-cookie"], "refreshToken")!;
    expect(cookie3).not.toBe(cookie2);

    // Reusing stolen/old cookie1 now triggers breach revocation
    const reuseRes = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", `refreshToken=${cookie1}`);
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.code).toBe("SECURITY_BREACH");
    expect(emitSpy).toHaveBeenCalledWith(
      userAfterRace!._id.toHexString(),
      "session:revoked",
      { sessionId: userAfterRace!.sessions[0]._id.toHexString() },
    );

    const userAfterBreach = await User.findOne({ email: "race@example.com" });
    expect(userAfterBreach?.sessions[0].isRevoked).toBe(true);

    // Even cookie3 is now rejected because the session is revoked
    const revokedRes = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", `refreshToken=${cookie3}`);
    expect(revokedRes.status).toBe(401);
    expect(revokedRes.body.code).toBe("SESSION_EXPIRED");
  });

  it("verifies login password before revealing unverified status and normalizes case-insensitive identity", async () => {
    const sentEmails: Array<{ to: string; html: string }> = [];
    vi.spyOn(emailUtils, "sendEmail").mockImplementation(async (to, _sub, html) => {
      sentEmails.push({ to, html });
    });

    const regRes = await request(app).post("/api/auth/register").send({
      name: "Alice Smith",
      email: "  Alice.Case@Example.COM ",
      password: "Password123!",
    });
    expect(regRes.status).toBe(201);

    const storedUser = await User.findOne({ email: "alice.case@example.com" });
    expect(storedUser).not.toBeNull();
    expect(storedUser!.email).toBe("alice.case@example.com");

    // Wrong password for unverified user -> generic INVALID_CREDENTIALS
    const badPwd = await request(app).post("/api/auth/login").send({
      email: "ALICE.CASE@example.com",
      password: "WrongPassword!",
    });
    expect(badPwd.status).toBe(401);
    expect(badPwd.body.code).toBe("INVALID_CREDENTIALS");

    // Correct password for unverified user -> EMAIL_NOT_VERIFIED
    const unverifiedGoodPwd = await request(app).post("/api/auth/login").send({
      email: "ALICE.CASE@example.com",
      password: "Password123!",
    });
    expect(unverifiedGoodPwd.status).toBe(401);
    expect(unverifiedGoodPwd.body.code).toBe("EMAIL_NOT_VERIFIED");

    // Verify & complete profile with CoolAlice
    const token = extractTokenFromEmailHtml(sentEmails[0].html, "/auth/verify-email");
    const verifyRes = await request(app).get("/api/auth/verify-email").query({ token });
    expect(verifyRes.status).toBe(200);

    const loginRes = await request(app).post("/api/auth/login").send({
      email: "ALICE.CASE@example.com",
      password: "Password123!",
    });
    expect(loginRes.status).toBe(200);
    const aliceToken = loginRes.body.data.accessToken as string;

    const completeRes = await request(app)
      .patch("/api/user/complete-profile")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({
        name: "Alice Smith",
        username: "CoolAlice",
        dob: "1996-05-10",
      });
    expect(completeRes.status).toBe(200);

    // Case-insensitive availability check reports taken
    const availRes = await request(app)
      .get("/api/user/check-username")
      .set("Authorization", `Bearer ${aliceToken}`)
      .query({ username: "coolalice" });
    expect(availRes.status).toBe(200);
    expect(availRes.body.data.available).toBe(false);

    // Second user cannot claim "COOLALICE"
    const bob = await createVerifiedUser({ email: "bob@example.com" });
    const bobLogin = await request(app).post("/api/auth/login").send({
      email: bob.email,
      password: "Password123!",
    });
    const bobComplete = await request(app)
      .patch("/api/user/complete-profile")
      .set("Authorization", `Bearer ${bobLogin.body.data.accessToken}`)
      .send({
        name: "Bob",
        username: "COOLALICE",
        dob: "1994-03-01",
      });
    expect(bobComplete.status).toBe(409);
    expect(bobComplete.body.code).toBe("USERNAME_TAKEN");

    // Migration planner reports case-variant duplicates without scheduling auto-merge
    const plan = await analyzeIdentityMigration(
      [
        { _id: new mongoose.Types.ObjectId(), email: "Dup@Example.com", username: "SameName" },
        { _id: new mongoose.Types.ObjectId(), email: "dup@example.com", username: "samename" },
        { _id: new mongoose.Types.ObjectId(), email: "  CleanUpper@Example.com ", username: " CleanUser " },
      ],
      [],
    );
    expect(plan.duplicateEmails).toHaveLength(1);
    expect(plan.duplicateUsernames).toHaveLength(1);
    expect(plan.safeEmailNormalizations).toHaveLength(1);
    expect(plan.safeUsernameTrims).toHaveLength(1);
  });

  it("refuses identity migration --apply on conflicts and rebuilds legacy username index when clean", async () => {
    // Drop collation index and create legacy non-collation username_1 index
    const indexes = await User.collection.indexes();
    const existingUsernameIdx = indexes.find((idx) => idx.key?.username === 1);
    if (existingUsernameIdx?.name) {
      await User.collection.dropIndex(existingUsernameIdx.name);
    }
    await User.collection.createIndex(
      { username: 1 },
      { name: "username_1", unique: true, sparse: true },
    );

    // Insert case-variant conflicting usernames directly via native driver
    const id1 = new mongoose.Types.ObjectId();
    const id2 = new mongoose.Types.ObjectId();
    await User.collection.insertMany([
      {
        _id: id1,
        name: "One",
        email: "Upper@Example.com",
        password: "hash",
        username: "ConflictUser",
      },
      {
        _id: id2,
        name: "Two",
        email: "second@example.com",
        password: "hash",
        username: "conflictuser",
      },
    ]);

    const aborted = await executeIdentityMigration({ apply: true });
    expect(aborted.abortedDueToConflicts).toBe(true);
    expect(aborted.applied).toBe(false);
    // Refusal prevented even safe email normalization on conflicting batch
    const untouched = await User.collection.findOne({ _id: id1 });
    expect(untouched?.email).toBe("Upper@Example.com");

    // Resolve conflict, verify dry run leaves legacy index, then --apply rebuilds collation index
    await User.collection.deleteOne({ _id: id2 });
    const dryRun = await executeIdentityMigration({ apply: false });
    expect(dryRun.applied).toBe(false);
    expect(dryRun.plan.legacyUsernameIndexNeedsRebuild).toBe(true);

    const applied = await executeIdentityMigration({ apply: true });
    expect(applied.abortedDueToConflicts).toBe(false);
    expect(applied.applied).toBe(true);

    const normalizedDoc = await User.collection.findOne({ _id: id1 });
    expect(normalizedDoc?.email).toBe("upper@example.com");

    const updatedIndexes = await User.collection.indexes();
    const rebuiltIdx = updatedIndexes.find((idx) => idx.key?.username === 1);
    expect(rebuiltIdx?.collation).toMatchObject({ locale: "en", strength: 2 });
  });

  it("rolls back created user if verification email delivery fails during registration", async () => {
    vi.spyOn(emailUtils, "sendEmail").mockRejectedValue(new Error("SMTP down"));

    const res = await request(app).post("/api/auth/register").send({
      name: "Rollback User",
      email: "rollback@example.com",
      password: "Password123!",
    });

    expect(res.status).toBe(500);
    expect(res.body.code).toBe("EMAIL_SENDING_FAILED");
    const exists = await User.findOne({ email: "rollback@example.com" });
    expect(exists).toBeNull();
  });

  it("returns generic responses on forgot-password and resend-verification and hashes reset tokens", async () => {
    const sentEmails: Array<{ to: string; html: string }> = [];
    vi.spyOn(emailUtils, "sendEmail").mockImplementation(async (to, _sub, html) => {
      sentEmails.push({ to, html });
    });

    // Unknown addresses still return 200 without leaking existence
    const ghostResend = await request(app).get("/api/auth/resend-verification/nobody@example.com");
    expect(ghostResend.status).toBe(200);
    const ghostForgot = await request(app).post("/api/auth/forgot-password/nobody@example.com");
    expect(ghostForgot.status).toBe(200);
    expect(sentEmails).toHaveLength(0);

    const user = await createVerifiedUser({ email: "reset@example.com" });
    await request(app).post("/api/auth/login").send({
      email: user.email,
      password: "Password123!",
    });

    const emitSpy = vi.spyOn(socketModule, "emitToUser").mockImplementation(() => {});
    const forgotRes = await request(app).post(`/api/auth/forgot-password/${user.email}`);
    expect(forgotRes.status).toBe(200);
    expect(sentEmails).toHaveLength(1);

    const resetToken = extractTokenFromEmailHtml(sentEmails[0].html, "/auth/reset-password");
    const dbUserBefore = await User.findById(user._id);
    expect(dbUserBefore?.passwordResetToken).toBe(hashToken(resetToken));
    expect(dbUserBefore?.passwordResetToken).not.toBe(resetToken);

    const resetRes = await request(app).post("/api/auth/reset-password").send({
      token: resetToken,
      password: "NewPassword123!",
    });
    expect(resetRes.status).toBe(200);
    expect(emitSpy).toHaveBeenCalledWith(
      user._id.toHexString(),
      "session:revoked",
      expect.objectContaining({ sessionId: expect.any(String) }),
    );

    const dbUserAfter = await User.findById(user._id);
    expect(dbUserAfter?.sessions).toHaveLength(0);

    // Expired reset token returns VERIFICATION_TOKEN_EXPIRED
    const expiredReset = jwt.sign(
      { sub: user.email, type: "PASSWORD_RESET" },
      env.VERIFICATION_TOKEN_SECRET,
      { expiresIn: "-5s" },
    );
    const expiredResetRes = await request(app).post("/api/auth/reset-password").send({
      token: expiredReset,
      password: "AnotherPassword123!",
    });
    expect(expiredResetRes.status).toBe(400);
    expect(expiredResetRes.body.code).toBe("VERIFICATION_TOKEN_EXPIRED");
  });

  it("enforces MFA email OTP 10m expiry, 5-attempt lockout, and TOTP time-step replay rejection", async () => {
    const sentOtps: string[] = [];
    vi.spyOn(emailUtils, "sendEmail").mockImplementation(async (_to, _sub, html) => {
      const match = html.match(/class="otp-box">(\d{6})</);
      if (match) sentOtps.push(match[1]);
    });

    const user = await createVerifiedUser({ email: "mfa@example.com" });
    const secret = speakeasy.generateSecret({ length: 20 });
    user.twoFactorEnabled = true;
    user.twoFactorEmailEnabled = true;
    user.twoFactorTotpEnabled = true;
    user.twoFactorSecret = secret.base32;
    await user.save();

    const loginRes = await request(app).post("/api/auth/login").send({
      email: user.email,
      password: "Password123!",
    });
    const mfaToken = loginRes.body.data.mfaToken as string;
    expect(mfaToken).toBeTruthy();

    // Send OTP -> stored hashed with ~10m TTL
    const otpRes = await request(app).post("/api/auth/2fa/send-otp").send({ mfaToken });
    expect(otpRes.status).toBe(200);
    expect(sentOtps).toHaveLength(1);

    const userWithOtp = await User.findById(user._id);
    const realOtp = sentOtps[0];
    expect(userWithOtp?.twoFactorEmailOtp).toBe(hashToken(realOtp));
    expect(userWithOtp?.twoFactorEmailOtpExpiry).toBeDefined();
    const ttlMs = userWithOtp!.twoFactorEmailOtpExpiry!.getTime() - Date.now();
    expect(ttlMs).toBeGreaterThan(9 * 60 * 1000);
    expect(ttlMs).toBeLessThanOrEqual(10 * 60 * 1000 + 2000);

    // 4 wrong attempts return TWO_FA_INVALID_CODE; 5th clears OTP and forces new request
    for (let i = 1; i <= 4; i++) {
      const wrong = await request(app)
        .post("/api/auth/2fa/verify-login")
        .send({ mfaToken, code: "000000", method: "email" });
      expect(wrong.status).toBe(400);
      expect(wrong.body.code).toBe("TWO_FA_INVALID_CODE");
    }

    const fifth = await request(app)
      .post("/api/auth/2fa/verify-login")
      .send({ mfaToken, code: "000000", method: "email" });
    expect(fifth.status).toBe(400);
    expect(fifth.body.code).toBe("TWO_FA_CODE_EXPIRED");

    // Even valid OTP no longer works after lockout
    const lockedAttempt = await request(app)
      .post("/api/auth/2fa/verify-login")
      .send({ mfaToken, code: realOtp, method: "email" });
    expect(lockedAttempt.status).toBe(400);

    // TOTP succeeds once, then immediate replay of same code is rejected
    const totpCode = speakeasy.totp({
      secret: secret.base32,
      encoding: "base32",
    });
    const firstTotp = await request(app)
      .post("/api/auth/2fa/verify-login")
      .send({ mfaToken, code: totpCode, method: "totp" });
    expect(firstTotp.status).toBe(200);

    const replayTotp = await request(app)
      .post("/api/auth/2fa/verify-login")
      .send({ mfaToken, code: totpCode, method: "totp" });
    expect(replayTotp.status).toBe(400);
    expect(replayTotp.body.code).toBe("TWO_FA_INVALID_CODE");
  });

  it("enforces email-change expiry, HTML escaping, and conflict re-check", async () => {
    const sentEmails: Array<{ to: string; html: string }> = [];
    vi.spyOn(emailUtils, "sendEmail").mockImplementation(async (to, _sub, html) => {
      sentEmails.push({ to, html });
    });

    const user = await createVerifiedUser({
      name: "<script>alert(1)</script>",
      email: "owner@example.com",
    });
    const loginRes = await request(app).post("/api/auth/login").send({
      email: user.email,
      password: "Password123!",
    });
    const accessToken = loginRes.body.data.accessToken as string;

    const changeRes = await request(app)
      .patch("/api/user/change-email")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        newEmail: "claimed@example.com",
        currentPassword: "Password123!",
      });
    expect(changeRes.status).toBe(200);
    expect(sentEmails[0].html).not.toContain("<script>");
    expect(sentEmails[0].html).toContain("&lt;script&gt;");

    const changeToken = extractTokenFromEmailHtml(sentEmails[0].html, "/auth/verify-email-change");

    // Another user takes claimed@example.com before link is clicked
    await createVerifiedUser({ email: "claimed@example.com" });
    const conflictVerify = await request(app)
      .get("/api/auth/verify-email-change")
      .query({ token: changeToken });
    expect(conflictVerify.status).toBe(409);
    expect(conflictVerify.body.code).toBe("EMAIL_ALREADY_EXISTS");

    // Expired pendingEmailVerificationExpiry rejects
    await User.deleteOne({ email: "claimed@example.com" });
    await User.updateOne(
      { _id: user._id },
      { $set: { pendingEmailVerificationExpiry: new Date(Date.now() - 1000) } },
    );
    const expiredVerify = await request(app)
      .get("/api/auth/verify-email-change")
      .query({ token: changeToken });
    expect(expiredVerify.status).toBe(400);
    expect(expiredVerify.body.code).toBe("VERIFICATION_TOKEN_EXPIRED");
  });

  it("prunes stale sessions, evicts oldest active over cap, revokes others, and handles logout-all", async () => {
    const user = await createVerifiedUser({ email: "sessions@example.com" });
    const expiredId = new mongoose.Types.ObjectId();
    const revokedId = new mongoose.Types.ObjectId();

    user.sessions.push({
      _id: expiredId,
      token: hashToken("expired-tok"),
      expiresAt: new Date(Date.now() - 10_000),
      isRevoked: false,
    } as never);
    user.sessions.push({
      _id: revokedId,
      token: hashToken("revoked-tok"),
      expiresAt: new Date(Date.now() + 60_000),
      isRevoked: true,
    } as never);
    await user.save();

    const emitSpy = vi.spyOn(socketModule, "emitToUser").mockImplementation(() => {});

    // Create 5 active sessions -> 6th login evicts the oldest active
    const tokens: string[] = [];
    for (let i = 0; i < 6; i++) {
      const login = await request(app).post("/api/auth/login").send({
        email: user.email,
        password: "Password123!",
      });
      expect(login.status).toBe(200);
      tokens.push(login.body.data.accessToken);
    }

    const updatedAfter6 = await User.findById(user._id);
    expect(updatedAfter6?.sessions).toHaveLength(5);
    expect(updatedAfter6?.sessions.id(expiredId)).toBeNull();
    expect(updatedAfter6?.sessions.id(revokedId)).toBeNull();
    expect(emitSpy).toHaveBeenCalledTimes(1);

    // Revoke other sessions while preserving the newest one
    const newestToken = tokens[tokens.length - 1];
    const revokeOthers = await request(app)
      .post("/api/session/revoke-others")
      .set("Authorization", `Bearer ${newestToken}`);
    expect(revokeOthers.status).toBe(200);
    expect(revokeOthers.body.data.revokedCount).toBe(4);

    // Password change still works with current session and revokes any others
    const sixthLogin = await request(app).post("/api/auth/login").send({
      email: user.email,
      password: "Password123!",
    });
    const extraToken = sixthLogin.body.data.accessToken as string;
    const changePwdRes = await request(app)
      .patch("/api/user/change-password")
      .set("Authorization", `Bearer ${extraToken}`)
      .send({
        currentPassword: "Password123!",
        newPassword: "ChangedPwd123!",
      });
    expect(changePwdRes.status).toBe(200);

    // Current session stays active while older session was revoked by changePassword
    const meWithCurrentToken = await request(app)
      .get("/api/user/me")
      .set("Authorization", `Bearer ${extraToken}`);
    expect(meWithCurrentToken.status).toBe(200);

    // Reject wrong currentPassword when supplied to delete-account without deleting user
    const wrongDeleteRes = await request(app)
      .delete("/api/user/delete-account")
      .set("Authorization", `Bearer ${extraToken}`)
      .send({ currentPassword: "WrongPassword123!" });
    expect(wrongDeleteRes.status).toBe(400);
    expect(wrongDeleteRes.body.code).toBe("INVALID_CREDENTIALS");
    expect(await User.findById(user._id)).not.toBeNull();

    // Oldest surviving session from newestToken was revoked by changePassword
    const meWithOldToken = await request(app)
      .get("/api/user/me")
      .set("Authorization", `Bearer ${newestToken}`);
    expect(meWithOldToken.status).toBe(401);

    // Logout-all revokes the remaining active session & clears cookie
    const logoutAllRes = await request(app)
      .post("/api/auth/logout-all")
      .set("Authorization", `Bearer ${extraToken}`);
    expect(logoutAllRes.status).toBe(200);
    const clearedCookie = logoutAllRes.headers["set-cookie"]?.[0] ?? "";
    expect(clearedCookie).toContain("refreshToken=;");

    const meAfterLogoutAll = await request(app)
      .get("/api/user/me")
      .set("Authorization", `Bearer ${extraToken}`);
    expect(meAfterLogoutAll.status).toBe(401);
  });

  it("keeps rate limiters disabled by default and enforces 429 when RATE_LIMIT_ENABLED=true", async () => {
    // Default (RATE_LIMIT_ENABLED unset / false): limiters are no-ops
    for (let i = 0; i < 12; i++) {
      const res = await request(app).post("/api/auth/login").send({
        email: "missing@example.com",
        password: "Password123!",
      });
      expect(res.status).toBe(401);
    }

    process.env.RATE_LIMIT_ENABLED = "true";

    let got429 = false;
    for (let i = 0; i < 12; i++) {
      const res = await request(app).post("/api/auth/login").send({
        email: "missing@example.com",
        password: "Password123!",
      });
      if (res.status === 429) {
        got429 = true;
        expect(res.body.code).toBe("TOO_MANY_REQUESTS");
        break;
      }
    }
    expect(got429).toBe(true);
  });

  it("rejects oversized JSON payloads over 1mb", async () => {
    const oversized = "x".repeat(1.1 * 1024 * 1024);
    const res = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ email: "a@b.com", password: oversized }));
    expect(res.status).toBe(413);
  });

  it("refuses test execution when database name does not end with -test", () => {
    expect(() =>
      assertTestDatabaseUri("mongodb://127.0.0.1:27017/chatx"),
    ).toThrow(/-test/);
    expect(() =>
      assertTestDatabaseUri("mongodb://127.0.0.1:27017/production"),
    ).toThrow(/-test/);
    expect(assertTestDatabaseUri("mongodb://127.0.0.1:27017/chatx-test")).toBe(
      "chatx-test",
    );
  });

  it("enforces server-side password checks across sensitive actions without leaking account existence", async () => {
    const emailSpy = vi
      .spyOn(emailUtils, "sendEmail")
      .mockResolvedValue(undefined);

    const alice = await createVerifiedUser({
      email: "alice-sec@example.com",
      username: "alicesec",
    });
    const bob = await createVerifiedUser({
      email: "bob-sec@example.com",
      username: "bobsec",
    });

    await User.updateOne(
      { _id: alice._id },
      { $set: { twoFactorEnabled: true, twoFactorEmailEnabled: true } },
    );

    const loginRes = await request(app).post("/api/auth/login").send({
      email: alice.email,
      password: "Password123!",
    });
    // Enable normal login session after temporarily setting 2FA false, or issue via verify setup:
    expect(loginRes.body.data.mfaRequired).toBe(true);

    await User.updateOne(
      { _id: alice._id },
      { $set: { twoFactorEnabled: false, twoFactorEmailEnabled: false } },
    );
    const freshLogin = await request(app).post("/api/auth/login").send({
      email: alice.email,
      password: "Password123!",
    });
    const token = freshLogin.body.data.accessToken as string;
    await User.updateOne(
      { _id: alice._id },
      { $set: { twoFactorEnabled: true, twoFactorEmailEnabled: true } },
    );

    // 1. delete-account requires currentPassword (rejects missing/empty/wrong without deleting)
    const missingDeletePwd = await request(app)
      .delete("/api/user/delete-account")
      .set("Authorization", `Bearer ${token}`);
    expect(missingDeletePwd.status).toBe(400);
    expect(missingDeletePwd.body.code).toBe("VALIDATION_ERROR");

    const wrongDeletePwd = await request(app)
      .delete("/api/user/delete-account")
      .set("Authorization", `Bearer ${token}`)
      .send({ currentPassword: "WrongPassword!" });
    expect(wrongDeletePwd.status).toBe(400);
    expect(wrongDeletePwd.body.code).toBe("INVALID_CREDENTIALS");
    expect(await User.findById(alice._id)).not.toBeNull();

    // 2. change-username rejects wrong password identically even for taken username
    const badUsernamePwd = await request(app)
      .patch("/api/user/change-username")
      .set("Authorization", `Bearer ${token}`)
      .send({ newUsername: bob.username, currentPassword: "WrongPassword!" });
    expect(badUsernamePwd.status).toBe(400);
    expect(badUsernamePwd.body.code).toBe("INVALID_CREDENTIALS");

    // 3. change-email checks password first, then returns identical generic 200 without leaking bob's email
    const badEmailPwd = await request(app)
      .patch("/api/user/change-email")
      .set("Authorization", `Bearer ${token}`)
      .send({ newEmail: bob.email, currentPassword: "WrongPassword!" });
    expect(badEmailPwd.status).toBe(400);
    expect(badEmailPwd.body.code).toBe("INVALID_CREDENTIALS");

    const takenEmailAttempt = await request(app)
      .patch("/api/user/change-email")
      .set("Authorization", `Bearer ${token}`)
      .send({ newEmail: bob.email, currentPassword: "Password123!" });
    const unusedEmailAttempt = await request(app)
      .patch("/api/user/change-email")
      .set("Authorization", `Bearer ${token}`)
      .send({ newEmail: "fresh-unused@example.com", currentPassword: "Password123!" });
    expect(takenEmailAttempt.status).toBe(200);
    expect(unusedEmailAttempt.status).toBe(200);
    expect(takenEmailAttempt.body.message).toBe(unusedEmailAttempt.body.message);
    // Only the unused address triggered an outbound email
    expect(emailSpy).toHaveBeenCalledTimes(1);
    expect(emailSpy).toHaveBeenCalledWith(
      "fresh-unused@example.com",
      expect.any(String),
      expect.any(String),
    );

    // 4. change-password rejects wrong current password
    const badChangePwd = await request(app)
      .patch("/api/user/change-password")
      .set("Authorization", `Bearer ${token}`)
      .send({ currentPassword: "WrongPassword!", newPassword: "NewStrongPassword1!" });
    expect(badChangePwd.status).toBe(400);
    expect(badChangePwd.body.code).toBe("INVALID_CREDENTIALS");

    // 5. disable 2FA rejects wrong password and stays enabled
    const badDisable2fa = await request(app)
      .post("/api/user/2fa/disable")
      .set("Authorization", `Bearer ${token}`)
      .send({ currentPassword: "WrongPassword!", method: "email" });
    expect(badDisable2fa.status).toBe(400);
    expect(badDisable2fa.body.code).toBe("INVALID_CREDENTIALS");
    const aliceAfter = await User.findById(alice._id);
    expect(aliceAfter?.twoFactorEnabled).toBe(true);

    // 6. Session revocation endpoints require valid authenticated session
    expect((await request(app).post("/api/auth/logout-all")).status).toBe(401);
    expect((await request(app).post("/api/session/revoke-others")).status).toBe(401);
    expect(
      (await request(app).delete(`/api/session/${new mongoose.Types.ObjectId().toHexString()}`)).status,
    ).toBe(401);
  });

  it("allows users with legacy or out-of-range stored DOBs to save unrelated profile updates while validating changed DOBs", async () => {
    const youngLegacyUser = await createVerifiedUser({
      email: "legacy-young@example.com",
      username: "legacyyoung",
      dob: new Date("2020-05-01T00:00:00.000Z"),
    });
    const oldLegacyUser = await createVerifiedUser({
      email: "legacy-old@example.com",
      username: "legacyold",
      dob: new Date("1890-01-01T00:00:00.000Z"),
    });

    const youngLogin = await request(app).post("/api/auth/login").send({
      email: youngLegacyUser.email,
      password: "Password123!",
    });
    const youngToken = youngLogin.body.data.accessToken as string;

    // 1. Saving name/bio without touching DOB succeeds
    const saveWithoutDob = await request(app)
      .patch("/api/user/profile")
      .set("Authorization", `Bearer ${youngToken}`)
      .send({ name: "Legacy Young Updated", bio: "Updated bio" });
    expect(saveWithoutDob.status).toBe(200);
    expect(saveWithoutDob.body.data.user.name).toBe("Legacy Young Updated");
    expect(new Date(saveWithoutDob.body.data.user.dob).toISOString()).toBe(
      "2020-05-01T00:00:00.000Z",
    );

    // 2. Resending unchanged DOB in a legacy format ("05/01/2020") also succeeds without mutating DOB
    const saveWithUnchangedLegacy = await request(app)
      .patch("/api/user/profile")
      .set("Authorization", `Bearer ${youngToken}`)
      .send({ name: "Legacy Young Format", dob: "05/01/2020" });
    expect(saveWithUnchangedLegacy.status).toBe(200);
    expect(saveWithUnchangedLegacy.body.data.user.name).toBe("Legacy Young Format");

    // 3. Over-120 legacy DOB user can also save unrelated updates
    const oldLogin = await request(app).post("/api/auth/login").send({
      email: oldLegacyUser.email,
      password: "Password123!",
    });
    const oldToken = oldLogin.body.data.accessToken as string;
    const oldSaveRes = await request(app)
      .patch("/api/user/profile")
      .set("Authorization", `Bearer ${oldToken}`)
      .send({ bio: "Centenarian" });
    expect(oldSaveRes.status).toBe(200);

    // 4. Changing DOB to another invalid/under-13 value is rejected cleanly
    const invalidChangeRes = await request(app)
      .patch("/api/user/profile")
      .set("Authorization", `Bearer ${youngToken}`)
      .send({ dob: "2021-06-15" });
    expect(invalidChangeRes.status).toBe(400);
    expect(invalidChangeRes.body.code).toBe("VALIDATION_ERROR");

    // 5. Changing DOB to a valid YYYY-MM-DD value succeeds
    const validChangeRes = await request(app)
      .patch("/api/user/profile")
      .set("Authorization", `Bearer ${youngToken}`)
      .send({ dob: "1996-04-14" });
    expect(validChangeRes.status).toBe(200);
    expect(new Date(validChangeRes.body.data.user.dob).toISOString()).toBe(
      "1996-04-14T00:00:00.000Z",
    );
  });
});
