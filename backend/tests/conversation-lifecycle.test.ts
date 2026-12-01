import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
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
import { assertTestDatabaseUri } from "./setup";

const { LIFECYCLE_MONGO_URI, LIFECYCLE_UPLOAD_DIR } = vi.hoisted(() => {
  const mongoUri = "mongodb://127.0.0.1:27017/chatx-lifecycle-test";
  const tmpBase = process.env.TMPDIR || "/tmp";
  const uploadDir = `${tmpBase}/chatx-lifecycle-uploads-${process.pid}`;
  process.env.MONGO_URI = mongoUri;
  process.env.UPLOAD_DIR = uploadDir;
  return {
    LIFECYCLE_MONGO_URI: mongoUri,
    LIFECYCLE_UPLOAD_DIR: uploadDir,
  };
});

import app from "@/app";
import { Conversation } from "@/models/conversation.model";
import { FileSubDocument } from "@/models/file.model";
import { Message } from "@/models/message.model";
import { Report } from "@/models/report.model";
import { User } from "@/models/user.model";
import {
  addParticipant,
  createGroup,
  deleteConversation,
  deleteConversationCascade,
  getMyConversations,
  leaveConversation,
} from "@/services/conversation";
import {
  deleteMessage,
  editMessage,
  getMessages,
} from "@/services/message";
import { deleteAccount, getBlockedUsers } from "@/services/user";
import {
  clearUserPresence,
  isUserOnline,
  setUserOnline,
} from "@/services/presence.service";
import * as socketModule from "@/socket";
import { SocketEvent } from "@/socket";
import { getFileStorageKey, storage } from "@/storage";
import { executeUnsetReadCursorsMigration } from "../scripts/migrate-unset-read-cursors";

const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

function countFilesRecursive(dir: string): number {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) total += countFilesRecursive(full);
    else total += 1;
  }
  return total;
}

function fileExistsInStorage(file?: FileSubDocument | null): boolean {
  const key = getFileStorageKey(file ?? undefined);
  if (!key) return false;
  const [category, filename] = key.split("/");
  return fs.existsSync(storage.resolveFilePath(category, filename));
}

async function createTempStoredFile(
  category: "avatars" | "images",
  filename: string,
) {
  storage.ensureDirectories();
  const tempPath = path.join(storage.getTempDir(), `${Date.now()}-${filename}`);
  fs.writeFileSync(tempPath, PNG_BYTES);
  return storage.save(
    {
      path: tempPath,
      filename,
      originalname: filename,
      mimetype: "image/png",
      size: PNG_BYTES.length,
    } as Express.Multer.File,
    category,
  );
}

async function createVerifiedUser(params: {
  name: string;
  email: string;
  username: string;
  password?: string;
  avatar?: FileSubDocument;
}) {
  return User.create({
    name: params.name,
    email: params.email,
    username: params.username,
    password: params.password ?? "Password123!",
    dob: new Date("1996-05-15"),
    isEmailVerified: true,
    avatar: params.avatar,
  });
}

function extractSetCookieHeader(
  headers: string[] | string | undefined,
  name: string,
): string | null {
  if (!headers) return null;
  const list = Array.isArray(headers) ? headers : [headers];
  return list.find((item) => item.startsWith(`${name}=`)) ?? null;
}

describe("Conversation lifecycle, cascade delete, and account cleanup", () => {
  beforeAll(async () => {
    assertTestDatabaseUri(LIFECYCLE_MONGO_URI);
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(LIFECYCLE_MONGO_URI);
    }
    if (!mongoose.connection.name.endsWith("-test")) {
      throw new Error(
        `Refusing to run destructive test cleanup on non-test DB "${mongoose.connection.name}"`,
      );
    }
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Conversation.deleteMany({}),
      Message.deleteMany({}),
      Report.deleteMany({}),
    ]);
    if (fs.existsSync(LIFECYCLE_UPLOAD_DIR)) {
      fs.rmSync(LIFECYCLE_UPLOAD_DIR, { recursive: true, force: true });
    }
    storage.ensureDirectories();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await Promise.all([
      User.deleteMany({}),
      Conversation.deleteMany({}),
      Message.deleteMany({}),
      Report.deleteMany({}),
    ]);
    await mongoose.disconnect();
    if (fs.existsSync(LIFECYCLE_UPLOAD_DIR)) {
      fs.rmSync(LIFECYCLE_UPLOAD_DIR, { recursive: true, force: true });
    }
  });

  it("deleteConversationCascade removes all messages, attachments, and group avatar without touching other conversations", async () => {
    const alice = await createVerifiedUser({
      name: "Alice",
      email: "alice-cascade@example.com",
      username: "alicecascade",
    });
    const bob = await createVerifiedUser({
      name: "Bob",
      email: "bob-cascade@example.com",
      username: "bobcascade",
    });

    const targetAvatar = await createTempStoredFile("avatars", "target-group.png");
    const targetAttachment = await createTempStoredFile("images", "target-att.png");
    const keepAttachment = await createTempStoredFile("images", "keep-att.png");

    const targetGroup = await Conversation.create({
      isGroup: true,
      name: "Target Group",
      participants: [alice._id, bob._id],
      admin: [alice._id],
      groupAvatar: targetAvatar,
    });
    const keepDm = await Conversation.create({
      isGroup: false,
      participants: [alice._id, bob._id],
    });

    await Message.create({
      conversationId: targetGroup._id,
      senderId: alice._id,
      text: "Here is an image",
      attachments: [targetAttachment],
    });
    await Message.create({
      conversationId: targetGroup._id,
      senderId: bob._id,
      text: "Text only follow-up",
    });
    await Message.create({
      conversationId: keepDm._id,
      senderId: alice._id,
      text: "Keep me",
      attachments: [keepAttachment],
    });

    expect(fileExistsInStorage(targetAvatar as FileSubDocument)).toBe(true);
    expect(fileExistsInStorage(targetAttachment as FileSubDocument)).toBe(true);
    expect(fileExistsInStorage(keepAttachment as FileSubDocument)).toBe(true);

    await deleteConversation(alice._id.toString(), targetGroup._id.toString());

    expect(await Conversation.findById(targetGroup._id)).toBeNull();
    expect(
      await Message.countDocuments({ conversationId: targetGroup._id }),
    ).toBe(0);
    expect(fileExistsInStorage(targetAvatar as FileSubDocument)).toBe(false);
    expect(fileExistsInStorage(targetAttachment as FileSubDocument)).toBe(false);

    // Other conversation and its file remain untouched
    expect(await Conversation.findById(keepDm._id)).not.toBeNull();
    expect(await Message.countDocuments({ conversationId: keepDm._id })).toBe(1);
    expect(fileExistsInStorage(keepAttachment as FileSubDocument)).toBe(true);
    expect(countFilesRecursive(storage.getRootDir())).toBe(1);

    // Direct call to deleteConversationCascade also cleans up completely
    await deleteConversationCascade(keepDm._id.toString());
    expect(await Conversation.findById(keepDm._id)).toBeNull();
    expect(await Message.countDocuments({ conversationId: keepDm._id })).toBe(0);
    expect(countFilesRecursive(storage.getRootDir())).toBe(0);
  });

  it("promotes the longest-standing member when the last admin leaves a group and cascade-deletes when the last member leaves", async () => {
    const emitConversationSpy = vi
      .spyOn(socketModule, "emitToConversation")
      .mockImplementation(() => {});

    const alice = await createVerifiedUser({
      name: "Alice",
      email: "alice-group@example.com",
      username: "alicegroup",
    });
    const bob = await createVerifiedUser({
      name: "Bob",
      email: "bob-group@example.com",
      username: "bobgroup",
    });
    const carol = await createVerifiedUser({
      name: "Carol",
      email: "carol-group@example.com",
      username: "carolgroup",
    });

    const groupAvatar = await createTempStoredFile("avatars", "leave-group.png");
    const msgAttachment = await createTempStoredFile("images", "leave-att.png");

    // Alice creates group with Bob, then later adds Carol -> [alice, bob, carol]
    const group = await Conversation.create({
      isGroup: true,
      name: "Succession Group",
      participants: [alice._id, bob._id],
      admin: [alice._id],
      archivedBy: [alice._id],
      groupAvatar,
    });
    await addParticipant(
      group._id.toString(),
      alice._id.toString(),
      carol._id.toString(),
    );

    await Message.create({
      conversationId: group._id,
      senderId: alice._id,
      text: "Welcome everyone",
      attachments: [msgAttachment],
    });

    // Alice (sole admin) leaves -> Bob (longest-standing remaining member) is promoted
    const afterAliceLeaves = await leaveConversation(
      group._id.toString(),
      alice._id.toString(),
    );
    expect("deleted" in afterAliceLeaves).toBe(false);

    const updatedAfterAlice = await Conversation.findById(group._id);
    expect(updatedAfterAlice?.participants.map((p) => p.toString())).toEqual([
      bob._id.toString(),
      carol._id.toString(),
    ]);
    expect(updatedAfterAlice?.admin?.map((a) => a.toString())).toEqual([
      bob._id.toString(),
    ]);
    expect(updatedAfterAlice?.archivedBy).toEqual([]);
    expect(emitConversationSpy).toHaveBeenCalledWith(
      group._id.toString(),
      SocketEvent.CONVERSATION_UPDATED,
      expect.anything(),
    );

    // Bob (now sole admin) leaves -> Carol becomes admin
    await leaveConversation(group._id.toString(), bob._id.toString());
    const updatedAfterBob = await Conversation.findById(group._id);
    expect(updatedAfterBob?.participants.map((p) => p.toString())).toEqual([
      carol._id.toString(),
    ]);
    expect(updatedAfterBob?.admin?.map((a) => a.toString())).toEqual([
      carol._id.toString(),
    ]);

    // Carol (last member) leaves -> cascade deleted
    const afterCarolLeaves = await leaveConversation(
      group._id.toString(),
      carol._id.toString(),
    );
    expect(afterCarolLeaves).toEqual({ deleted: true });
    expect(await Conversation.findById(group._id)).toBeNull();
    expect(await Message.countDocuments({ conversationId: group._id })).toBe(0);
    expect(fileExistsInStorage(groupAvatar as FileSubDocument)).toBe(false);
    expect(fileExistsInStorage(msgAttachment as FileSubDocument)).toBe(false);
  });

  it("deleteAccount revokes sessions, clears cookie/presence/blocks/reports, cascade-deletes DMs and solo groups, updates shared groups, and preserves readable messages", async () => {
    const emitUserSpy = vi
      .spyOn(socketModule, "emitToUser")
      .mockImplementation(() => {});
    const emitConversationSpy = vi
      .spyOn(socketModule, "emitToConversation")
      .mockImplementation(() => {});

    const aliceAvatar = await createTempStoredFile("avatars", "alice-avatar.png");
    const alice = await createVerifiedUser({
      name: "Alice Deleted",
      email: "alice-del@example.com",
      username: "alicedeleted",
      avatar: aliceAvatar as FileSubDocument,
    });
    const bob = await createVerifiedUser({
      name: "Bob Survivor",
      email: "bob-del@example.com",
      username: "bobsurvivor",
    });
    const carol = await createVerifiedUser({
      name: "Carol Survivor",
      email: "carol-del@example.com",
      username: "carolsurvivor",
    });

    // Log Alice in via Supertest agent (gives refresh cookie + access token)
    const aliceAgent = request.agent(app);
    const aliceLogin = await aliceAgent.post("/api/auth/login").send({
      email: "alice-del@example.com",
      password: "Password123!",
    });
    expect(aliceLogin.status).toBe(200);
    const aliceAccessToken = aliceLogin.body.data.accessToken as string;

    // Add a second active session on Alice and verify active sessionIds
    await User.updateOne(
      { _id: alice._id },
      {
        $push: {
          sessions: {
            tokenHash: "second-session-hash",
            userAgent: "Another Device",
            expiresAt: new Date(Date.now() + 86_400_000),
          },
        },
      },
    );
    const aliceWithSessions = await User.findById(alice._id);
    const expectedSessionIds = (aliceWithSessions?.sessions ?? []).map((s) =>
      s._id.toString(),
    );
    expect(expectedSessionIds.length).toBe(2);

    // Log Bob in so we can query surviving endpoints after Alice is deleted
    const bobLogin = await request(app).post("/api/auth/login").send({
      email: "bob-del@example.com",
      password: "Password123!",
    });
    expect(bobLogin.status).toBe(200);
    const bobAccessToken = bobLogin.body.data.accessToken as string;

    // Presence tracking for Alice
    await setUserOnline(alice._id.toString());
    expect(isUserOnline(alice._id.toString())).toBe(true);

    // Blocked reference and Reports referencing Alice (+ one unrelated Report)
    await User.updateOne(
      { _id: bob._id },
      { $push: { blockedUsers: alice._id } },
    );
    await Report.create([
      {
        reporterId: alice._id,
        reportedUserId: bob._id,
        reason: "spam",
      },
      {
        reporterId: carol._id,
        reportedUserId: alice._id,
        reason: "harassment",
      },
      {
        reporterId: bob._id,
        reportedUserId: carol._id,
        reason: "unrelated",
      },
    ]);

    // 1. Alice <-> Bob DM with attachment
    const dmAttachment = await createTempStoredFile("images", "dm-secret.png");
    const dmConv = await Conversation.create({
      isGroup: false,
      participants: [alice._id, bob._id],
    });
    await Message.create({
      conversationId: dmConv._id,
      senderId: alice._id,
      text: "DM secret",
      attachments: [dmAttachment],
    });

    // 2. Solo group owned solely by Alice (groupAvatar + attachment)
    const soloAvatar = await createTempStoredFile("avatars", "solo-group.png");
    const soloAttachment = await createTempStoredFile("images", "solo-att.png");
    const soloGroup = await Conversation.create({
      isGroup: true,
      name: "Alice Solo",
      participants: [alice._id],
      admin: [alice._id],
      groupAvatar: soloAvatar,
    });
    await Message.create({
      conversationId: soloGroup._id,
      senderId: alice._id,
      text: "Note to self",
      attachments: [soloAttachment],
    });

    // 3. Shared group [alice, bob, carol] where Alice is sole admin & sent messages/reactions
    const sharedGroupAvatar = await createTempStoredFile(
      "avatars",
      "shared-group.png",
    );
    const sharedGroup = await Conversation.create({
      isGroup: true,
      name: "Shared Team",
      participants: [alice._id, bob._id, carol._id],
      admin: [alice._id],
      archivedBy: [alice._id, bob._id],
      groupAvatar: sharedGroupAvatar,
    });

    const aliceGroupMsg = await Message.create({
      conversationId: sharedGroup._id,
      senderId: alice._id,
      text: "Original announcement from Alice",
      reactions: [{ userId: bob._id, emoji: "👍" }],
    });
    const bobReplyMsg = await Message.create({
      conversationId: sharedGroup._id,
      senderId: bob._id,
      text: "Thanks Alice",
      replyTo: aliceGroupMsg._id,
    });
    const carolMsgWithAliceReaction = await Message.create({
      conversationId: sharedGroup._id,
      senderId: carol._id,
      text: "Agreed",
      reactions: [
        { userId: alice._id, emoji: "🎉" },
        { userId: bob._id, emoji: "❤️" },
      ],
    });
    await Conversation.updateOne(
      { _id: sharedGroup._id },
      { lastMessage: aliceGroupMsg._id },
    );

    // Execute account deletion via API
    const deleteRes = await aliceAgent
      .delete("/api/user/delete-account")
      .set("Authorization", `Bearer ${aliceAccessToken}`)
      .send({ currentPassword: "Password123!" });

    expect(deleteRes.status).toBe(200);
    const clearedCookie = extractSetCookieHeader(
      deleteRes.headers["set-cookie"],
      "refreshToken",
    );
    expect(clearedCookie).toBeTruthy();
    expect(clearedCookie).toContain("Path=/api/auth");
    expect(clearedCookie).toMatch(/Expires=Thu, 01 Jan 1970|Max-Age=0/i);

    // Refresh cookie no longer works after account deletion
    const refreshAfterDelete = await aliceAgent.post("/api/auth/refresh");
    expect(refreshAfterDelete.status).toBe(401);

    // Sessions revoked via socket for each active session
    for (const sid of expectedSessionIds) {
      expect(emitUserSpy).toHaveBeenCalledWith(
        alice._id.toString(),
        "session:revoked",
        { sessionId: sid },
      );
    }

    // User & avatar removed; presence cleared
    expect(await User.findById(alice._id)).toBeNull();
    expect(fileExistsInStorage(aliceAvatar as FileSubDocument)).toBe(false);
    expect(isUserOnline(alice._id.toString())).toBe(false);
    clearUserPresence(bob._id.toString());

    // blockedUsers & Report records cleaned up
    const freshBob = await User.findById(bob._id);
    expect(freshBob?.blockedUsers).toEqual([]);
    expect(await Report.countDocuments()).toBe(1);
    const remainingReport = await Report.findOne();
    expect(remainingReport?.reason).toBe("unrelated");

    // DM & solo group completely cascade-deleted including their files
    expect(await Conversation.findById(dmConv._id)).toBeNull();
    expect(await Message.countDocuments({ conversationId: dmConv._id })).toBe(0);
    expect(fileExistsInStorage(dmAttachment as FileSubDocument)).toBe(false);

    expect(await Conversation.findById(soloGroup._id)).toBeNull();
    expect(
      await Message.countDocuments({ conversationId: soloGroup._id }),
    ).toBe(0);
    expect(fileExistsInStorage(soloAvatar as FileSubDocument)).toBe(false);
    expect(fileExistsInStorage(soloAttachment as FileSubDocument)).toBe(false);

    // Shared group survived with Bob promoted to admin, Alice stripped, CONVERSATION_UPDATED emitted
    const updatedSharedGroup = await Conversation.findById(sharedGroup._id);
    expect(updatedSharedGroup?.participants.map((p) => p.toString())).toEqual([
      bob._id.toString(),
      carol._id.toString(),
    ]);
    expect(updatedSharedGroup?.admin?.map((a) => a.toString())).toEqual([
      bob._id.toString(),
    ]);
    expect(updatedSharedGroup?.archivedBy?.map((a) => a.toString())).toEqual([
      bob._id.toString(),
    ]);
    expect(fileExistsInStorage(sharedGroupAvatar as FileSubDocument)).toBe(true);
    expect(emitConversationSpy).toHaveBeenCalledWith(
      sharedGroup._id.toString(),
      SocketEvent.CONVERSATION_UPDATED,
      expect.anything(),
    );

    // Query GET /api/conversation and GET /api/messages/:id as Bob cleanly without crashing
    const convsRes = await request(app)
      .get("/api/conversation")
      .set("Authorization", `Bearer ${bobAccessToken}`);
    expect(convsRes.status).toBe(200);
    expect(convsRes.body.data.conversations).toHaveLength(1);
    expect(convsRes.body.data.conversations[0].lastMessage.senderId).toBeNull();

    const msgsRes = await request(app)
      .get(`/api/messages/${sharedGroup._id.toString()}`)
      .set("Authorization", `Bearer ${bobAccessToken}`);
    expect(msgsRes.status).toBe(200);

    const returnedMsgs = msgsRes.body.data.messages as Array<
      Record<string, unknown>
    >;
    expect(returnedMsgs).toHaveLength(3);

    const msgFromAlice = returnedMsgs.find(
      (m) => m._id === aliceGroupMsg._id.toString(),
    );
    expect(msgFromAlice?.senderId).toBeNull();

    const msgReplyingToAlice = returnedMsgs.find(
      (m) => m._id === bobReplyMsg._id.toString(),
    ) as { replyTo?: { senderId: unknown } };
    expect(msgReplyingToAlice?.replyTo?.senderId).toBeNull();

    const msgReactedByAlice = returnedMsgs.find(
      (m) => m._id === carolMsgWithAliceReaction._id.toString(),
    ) as { reactions?: Array<{ userId: unknown; emoji: string }> };
    expect(msgReactedByAlice?.reactions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ userId: null, emoji: "🎉" }),
      ]),
    );

    // Direct service calls against deleted-sender message don't throw TypeError
    const serviceMessages = await getMessages(
      sharedGroup._id.toString(),
      bob._id.toString(),
    );
    expect(serviceMessages.messages).toHaveLength(3);

    await expect(
      editMessage(
        aliceGroupMsg._id.toString(),
        bob._id.toString(),
        "Attempt hijack",
      ),
    ).rejects.toMatchObject({ errorCode: "UNAUTHORIZED" });

    await expect(
      deleteMessage(aliceGroupMsg._id.toString(), bob._id.toString()),
    ).rejects.toMatchObject({ errorCode: "UNAUTHORIZED" });
  });

  it("removes readCursors from Conversation schema and cleanly unsets legacy fields in dry-run and apply modes", async () => {
    expect(Conversation.schema.path("readCursors")).toBeUndefined();

    const user = await createVerifiedUser({
      name: "Migration User",
      email: "mig-cursor@example.com",
      username: "migcursor",
    });
    const conv = await Conversation.create({
      isGroup: false,
      participants: [user._id],
    });

    // Inject legacy readCursors directly into raw Mongo collection
    await Conversation.collection.updateOne(
      { _id: conv._id },
      {
        $set: {
          readCursors: [
            {
              userId: user._id,
              lastReadMessageId: new mongoose.Types.ObjectId(),
              lastReadAt: new Date(),
            },
          ],
        },
      },
    );

    const dryRun = await executeUnsetReadCursorsMigration({ apply: false });
    expect(dryRun).toEqual({
      matchedCount: 1,
      modifiedCount: 0,
      applied: false,
    });

    const rawBeforeApply = await Conversation.collection.findOne({
      _id: conv._id,
    });
    expect(rawBeforeApply?.readCursors).toBeDefined();

    const applyRun = await executeUnsetReadCursorsMigration({ apply: true });
    expect(applyRun).toEqual({
      matchedCount: 1,
      modifiedCount: 1,
      applied: true,
    });

    const rawAfterApply = await Conversation.collection.findOne({
      _id: conv._id,
    });
    expect(rawAfterApply?.readCursors).toBeUndefined();

    // Idempotent second run
    const secondRun = await executeUnsetReadCursorsMigration({ apply: true });
    expect(secondRun).toEqual({
      matchedCount: 0,
      modifiedCount: 0,
      applied: false,
    });
  });

  it("deletes User document last and finishes idempotently if deleteAccount fails halfway", async () => {
    const aliceAvatar = await createTempStoredFile("avatars", "retry-alice.png");
    const alice = await createVerifiedUser({
      name: "Alice Retry",
      email: "alice-retry@example.com",
      username: "aliceretry",
      avatar: aliceAvatar as FileSubDocument,
    });
    const bob = await createVerifiedUser({
      name: "Bob Retry",
      email: "bob-retry@example.com",
      username: "bobretry",
    });

    await User.updateOne(
      { _id: alice._id },
      {
        $push: {
          sessions: {
            tokenHash: "retry-hash",
            userAgent: "Test Browser",
            expiresAt: new Date(Date.now() + 86_400_000),
          },
        },
      },
    );
    await User.updateOne(
      { _id: bob._id },
      { $push: { blockedUsers: alice._id } },
    );
    await Report.create({
      reporterId: bob._id,
      reportedUserId: alice._id,
      reason: "test",
    });
    await setUserOnline(alice._id.toString());

    const dmAtt = await createTempStoredFile("images", "retry-dm.png");
    const dm = await Conversation.create({
      isGroup: false,
      participants: [alice._id, bob._id],
    });
    await Message.create({
      conversationId: dm._id,
      senderId: alice._id,
      text: "DM message",
      attachments: [dmAtt],
    });

    const sharedGroup = await Conversation.create({
      isGroup: true,
      name: "Retry Group",
      participants: [alice._id, bob._id],
      admin: [alice._id],
    });

    // Fail halfway during avatar file deletion (after DM & group cleanup)
    const aliceAvatarKey = getFileStorageKey(aliceAvatar as FileSubDocument)!;
    const origDelete = storage.delete.bind(storage);
    let simulatedFailure = true;
    vi.spyOn(storage, "delete").mockImplementation(async (key: string) => {
      if (key === aliceAvatarKey && simulatedFailure) {
        simulatedFailure = false;
        throw new Error("Transient disk failure");
      }
      return origDelete(key);
    });

    await expect(deleteAccount(alice._id.toString())).rejects.toThrow(
      "Transient disk failure",
    );

    // User document MUST still exist so retries can read avatar metadata cleanly
    const aliceStillPresent = await User.findById(alice._id);
    expect(aliceStillPresent).not.toBeNull();
    expect(aliceStillPresent?.sessions.every((s) => s.isRevoked)).toBe(true);
    expect(fileExistsInStorage(aliceAvatar as FileSubDocument)).toBe(true);

    // Dependent cleanup already ran cleanly without leaving orphans
    expect(await Conversation.findById(dm._id)).toBeNull();
    expect(fileExistsInStorage(dmAtt as FileSubDocument)).toBe(false);
    const updatedGroup = await Conversation.findById(sharedGroup._id);
    expect(updatedGroup?.participants.map((p) => p.toString())).toEqual([
      bob._id.toString(),
    ]);
    expect(updatedGroup?.admin?.map((a) => a.toString())).toEqual([
      bob._id.toString(),
    ]);
    expect((await User.findById(bob._id))?.blockedUsers).toEqual([]);
    expect(await Report.countDocuments()).toBe(0);
    expect(isUserOnline(alice._id.toString())).toBe(false);

    // Re-run deleteAccount: succeeds cleanly and deletes User + avatar last
    await expect(deleteAccount(alice._id.toString())).resolves.toBeUndefined();
    expect(await User.findById(alice._id)).toBeNull();
    expect(fileExistsInStorage(aliceAvatar as FileSubDocument)).toBe(false);

    // Re-running a third time on an already-deleted user is also safe & idempotent
    await expect(deleteAccount(alice._id.toString())).resolves.toBeUndefined();
  });

  it("handles orphaned/null populated user references safely in blockedUsers, readBy, participants, and admins", async () => {
    const missingUserId = new mongoose.Types.ObjectId();
    const bob = await createVerifiedUser({
      name: "Bob NullSafe",
      email: "bob-nullsafe@example.com",
      username: "bobnullsafe",
    });

    await User.collection.updateOne(
      { _id: bob._id },
      { $set: { blockedUsers: [missingUserId] } },
    );

    const { blockedUsers } = await getBlockedUsers(bob._id.toString());
    expect(blockedUsers).toEqual([]);

    const group = await Conversation.create({
      isGroup: true,
      name: "NullRef Group",
      participants: [bob._id, missingUserId],
      admin: [missingUserId, bob._id],
    });
    const parentMsg = await Message.create({
      conversationId: group._id,
      senderId: missingUserId,
      text: "From missing user",
      readBy: [missingUserId, bob._id],
      reactions: [{ userId: missingUserId, emoji: "🔥" }],
    });
    const replyMsg = await Message.create({
      conversationId: group._id,
      senderId: bob._id,
      text: "Reply to missing",
      replyTo: parentMsg._id,
      readBy: [missingUserId],
    });
    await Conversation.updateOne(
      { _id: group._id },
      { lastMessage: parentMsg._id },
    );

    const { conversations } = await getMyConversations(bob._id.toString());
    expect(conversations).toHaveLength(1);
    expect(
      conversations[0].participants.map((p: any) => p._id.toString()),
    ).toEqual([bob._id.toString()]);
    expect(conversations[0].admin.map((a: any) => a._id.toString())).toEqual([
      bob._id.toString(),
    ]);
    expect(conversations[0].lastMessage.senderId).toBeNull();

    const { messages } = await getMessages(
      group._id.toString(),
      bob._id.toString(),
    );
    expect(messages).toHaveLength(2);
    expect(messages[0].senderId).toBeNull();
    expect(messages[0].reactions[0].userId).toBeNull();
    expect(messages[0].readBy.map((id: any) => id.toString())).toEqual([
      missingUserId.toString(),
      bob._id.toString(),
    ]);
    expect(messages[1]._id.toString()).toBe(replyMsg._id.toString());
    expect(messages[1].replyTo.senderId).toBeNull();
  });

  it("preserves deterministic join order across createGroup, addParticipant, and admin promotion", async () => {
    // Create Carol in DB before Bob so raw Mongo scan order would reverse [bob, carol]
    const carol = await createVerifiedUser({
      name: "Carol FirstInDb",
      email: "carol-order@example.com",
      username: "carolorder",
    });
    const bob = await createVerifiedUser({
      name: "Bob SecondInDb",
      email: "bob-order@example.com",
      username: "boborder",
    });
    const alice = await createVerifiedUser({
      name: "Alice Creator",
      email: "alice-order@example.com",
      username: "aliceorder",
    });
    const dave = await createVerifiedUser({
      name: "Dave Later",
      email: "dave-order@example.com",
      username: "daveorder",
    });

    const { conversation: created } = await createGroup(alice._id.toString(), {
      name: "Order Check",
      participants: [bob._id.toString(), carol._id.toString()],
    });
    expect(created).not.toBeNull();

    await addParticipant(
      created!._id.toString(),
      alice._id.toString(),
      dave._id.toString(),
    );

    const rawBeforeLeave = await Conversation.findById(created!._id);
    expect(rawBeforeLeave?.participants.map((p) => p.toString())).toEqual([
      alice._id.toString(),
      bob._id.toString(),
      carol._id.toString(),
      dave._id.toString(),
    ]);

    // Creator/admin Alice leaves -> Bob (first in participant join order) is promoted
    await leaveConversation(created!._id.toString(), alice._id.toString());
    const afterAlice = await Conversation.findById(created!._id);
    expect(afterAlice?.participants.map((p) => p.toString())).toEqual([
      bob._id.toString(),
      carol._id.toString(),
      dave._id.toString(),
    ]);
    expect(afterAlice?.admin?.map((a) => a.toString())).toEqual([
      bob._id.toString(),
    ]);

    // Bob leaves -> Carol promoted before Dave
    await leaveConversation(created!._id.toString(), bob._id.toString());
    const afterBob = await Conversation.findById(created!._id);
    expect(afterBob?.admin?.map((a) => a.toString())).toEqual([
      carol._id.toString(),
    ]);
  });

  it("pages deterministically across messages with identical createdAt using composite cursor without gaps or duplicates", async () => {
    const alice = await createVerifiedUser({
      name: "Alice Cursor",
      email: "alice-cursor@example.com",
      username: "alicecursor",
    });
    const bob = await createVerifiedUser({
      name: "Bob Cursor",
      email: "bob-cursor@example.com",
      username: "bobcursor",
    });

    const conv = await Conversation.create({
      isGroup: false,
      participants: [alice._id, bob._id],
    });

    const sharedTimestamp = new Date("2026-06-01T12:00:00.000Z");
    const olderTimestamp = new Date("2026-06-01T11:59:00.000Z");

    // Create 1 older baseline message plus 7 messages with identical timestamps and monotonic ObjectIds
    const createdIds: string[] = [];
    const olderDoc = await Message.create({
      conversationId: conv._id,
      senderId: alice._id,
      text: "Older anchor",
      createdAt: olderTimestamp,
      updatedAt: olderTimestamp,
    });
    createdIds.push(olderDoc._id.toString());

    for (let i = 1; i <= 7; i++) {
      const msg = await Message.create({
        conversationId: conv._id,
        senderId: i % 2 === 0 ? bob._id : alice._id,
        text: `Same-ms #${i}`,
        createdAt: sharedTimestamp,
        updatedAt: sharedTimestamp,
      });
      createdIds.push(msg._id.toString());
    }

    // Page backwards with limit=3 -> expect [5,6,7], then [2,3,4], then [anchor,1]
    const collectedPages: string[][] = [];
    let cursor: string | undefined = undefined;
    for (let page = 0; page < 5; page++) {
      const res = await getMessages(
        conv._id.toString(),
        alice._id.toString(),
        cursor,
        3,
      );
      collectedPages.push(res.messages.map((m: any) => m._id.toString()));
      if (!res.nextCursor) {
        cursor = undefined;
        break;
      }
      cursor = res.nextCursor;
    }

    expect(cursor).toBeUndefined();
    expect(collectedPages).toHaveLength(3);
    expect(collectedPages[0]).toEqual(createdIds.slice(5, 8));
    expect(collectedPages[1]).toEqual(createdIds.slice(2, 5));
    expect(collectedPages[2]).toEqual(createdIds.slice(0, 2));

    // Client prepends older pages onto newer pages cleanly
    const reassembled = [
      ...collectedPages[2],
      ...collectedPages[1],
      ...collectedPages[0],
    ];
    expect(reassembled).toEqual(createdIds);
    expect(new Set(reassembled).size).toBe(8);
  });
});
