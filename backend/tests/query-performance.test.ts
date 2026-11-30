import mongoose from "mongoose";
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

const { PERF_MONGO_URI } = vi.hoisted(() => {
  const mongoUri = "mongodb://127.0.0.1:27017/chatx-perf-test";
  process.env.MONGO_URI = mongoUri;
  return { PERF_MONGO_URI: mongoUri };
});

import { Conversation } from "@/models/conversation.model";
import { Message } from "@/models/message.model";
import { User } from "@/models/user.model";
import { createOrGetDm, getMyConversations } from "@/services/conversation.service";
import { getUsers } from "@/services/user.service";
import {
  getSharedConversationUserIds,
  hasSharedConversation,
} from "@/utils/shared-conversation";
import { planAndSyncIndexes } from "../scripts/sync-indexes";

async function createTestUser(name: string, email: string, username: string) {
  return User.create({
    name,
    email,
    username,
    password: "Password123!",
    dob: new Date("1995-03-20"),
    isEmailVerified: true,
  });
}

describe("Query performance and unread aggregation", () => {
  beforeAll(async () => {
    assertTestDatabaseUri(PERF_MONGO_URI);
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(PERF_MONGO_URI);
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
    ]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await Promise.all([
      User.deleteMany({}),
      Conversation.deleteMany({}),
      Message.deleteMany({}),
    ]);
    await mongoose.disconnect();
  });

  it("computes unread counts across many conversations via a single aggregation excluding deleted/own/read and including null-sender messages", async () => {
    const me = await createTestUser("Me", "me-perf@example.com", "meperf");
    const alice = await createTestUser(
      "Alice",
      "alice-perf@example.com",
      "aliceperf",
    );
    const bob = await createTestUser("Bob", "bob-perf@example.com", "bobperf");
    const outsider = await createTestUser(
      "Outsider",
      "outsider-perf@example.com",
      "outsiderperf",
    );

    // Build 6 conversations with varied combinations of unread, read, deleted, own, and null-sender messages
    const conversations = await Promise.all([
      Conversation.create({ isGroup: false, participants: [me._id, alice._id] }),
      Conversation.create({ isGroup: false, participants: [me._id, bob._id] }),
      Conversation.create({
        isGroup: true,
        name: "Group A",
        participants: [me._id, alice._id, bob._id],
        admin: [me._id],
      }),
      Conversation.create({
        isGroup: true,
        name: "Group B (all read)",
        participants: [me._id, alice._id],
        admin: [alice._id],
      }),
      Conversation.create({
        isGroup: true,
        name: "Group C (empty)",
        participants: [me._id, bob._id],
        admin: [bob._id],
      }),
      Conversation.create({
        isGroup: true,
        name: "Group D (null sender)",
        participants: [me._id, alice._id],
        admin: [alice._id],
      }),
    ]);

    // Unrelated conversation I am NOT part of (must never affect my counts)
    const outsiderConv = await Conversation.create({
      isGroup: false,
      participants: [alice._id, outsider._id],
    });

    const [conv0, conv1, conv2, conv3, _conv4, conv5] = conversations;

    // Conv 0: 2 unread from Alice + 1 own message + 1 deleted message + 1 already read
    await Message.create([
      { conversationId: conv0._id, senderId: alice._id, text: "Unread 1" },
      { conversationId: conv0._id, senderId: alice._id, text: "Unread 2" },
      { conversationId: conv0._id, senderId: me._id, text: "My own message" },
      {
        conversationId: conv0._id,
        senderId: alice._id,
        text: "",
        isDeleted: true,
      },
      {
        conversationId: conv0._id,
        senderId: alice._id,
        text: "Already read",
        readBy: [me._id],
      },
    ]);

    // Conv 1: 1 unread from Bob + 1 null sender unread
    await Message.collection.insertOne({
      conversationId: conv1._id,
      senderId: null,
      text: "From deleted author",
      readBy: [],
      isDeleted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await Message.create({
      conversationId: conv1._id,
      senderId: bob._id,
      text: "Bob unread",
    });

    // Conv 2: 3 unread from Alice & Bob + 2 read + 1 deleted
    await Message.create([
      { conversationId: conv2._id, senderId: alice._id, text: "G2 u1" },
      { conversationId: conv2._id, senderId: bob._id, text: "G2 u2" },
      { conversationId: conv2._id, senderId: alice._id, text: "G2 u3" },
      {
        conversationId: conv2._id,
        senderId: bob._id,
        text: "G2 read",
        readBy: [me._id],
      },
      { conversationId: conv2._id, senderId: alice._id, text: "", isDeleted: true },
    ]);

    // Conv 3: 0 unread (only own, read, and deleted messages)
    await Message.create([
      { conversationId: conv3._id, senderId: me._id, text: "Own" },
      {
        conversationId: conv3._id,
        senderId: alice._id,
        text: "Read",
        readBy: [me._id],
      },
      {
        conversationId: conv3._id,
        senderId: alice._id,
        text: "",
        isDeleted: true,
      },
    ]);

    // Conv 4: 0 messages (empty -> defaults to unreadCount: 0)

    // Conv 5: null-sender messages: 2 unread + 1 already read + 1 deleted
    await Message.collection.insertMany([
      {
        conversationId: conv5._id,
        senderId: null,
        text: "Null unread 1",
        readBy: [],
        isDeleted: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        conversationId: conv5._id,
        senderId: null,
        text: "Null unread 2",
        readBy: [alice._id],
        isDeleted: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        conversationId: conv5._id,
        senderId: null,
        text: "Null already read",
        readBy: [me._id],
        isDeleted: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        conversationId: conv5._id,
        senderId: null,
        text: "",
        readBy: [],
        isDeleted: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    // Unrelated outsider unread messages
    await Message.create({
      conversationId: outsiderConv._id,
      senderId: outsider._id,
      text: "Should not count",
    });

    const countSpy = vi.spyOn(Message, "countDocuments");
    const aggregateSpy = vi.spyOn(Message, "aggregate");

    const { conversations: result } = await getMyConversations(me._id.toString());

    expect(countSpy).not.toHaveBeenCalled();
    expect(aggregateSpy).toHaveBeenCalledTimes(1);
    expect(result).toHaveLength(6);

    const byId = new Map(
      result.map((c) => [c._id.toString(), c.unreadCount]),
    );
    expect(byId.get(conv0._id.toString())).toBe(2);
    expect(byId.get(conv1._id.toString())).toBe(2);
    expect(byId.get(conv2._id.toString())).toBe(3);
    expect(byId.get(conv3._id.toString())).toBe(0);
    expect(byId.get(conversations[4]._id.toString())).toBe(0);
    expect(byId.get(conv5._id.toString())).toBe(2);
  });

  it("declares expected schema indexes and syncs/drops legacy indexes safely via dry-run and apply", async () => {
    const convIndexes = Conversation.schema.indexes().map(([spec]) => spec);
    expect(convIndexes).toEqual(
      expect.arrayContaining([
        { participants: 1, updatedAt: -1 },
        { isGroup: 1, participants: 1 },
      ]),
    );

    const msgIndexes = Message.schema.indexes().map(([spec]) => spec);
    expect(msgIndexes).toEqual(
      expect.arrayContaining([
        { conversationId: 1, isDeleted: 1, createdAt: -1 },
      ]),
    );
    expect(msgIndexes).not.toContainEqual({ conversationId: 1, createdAt: -1 });

    const userIndexes = User.schema.indexes().map(([spec]) => spec);
    expect(userIndexes).toEqual(
      expect.arrayContaining([
        { blockedUsers: 1 },
        { isOnline: 1 },
      ]),
    );

    // Reset Message indexes to legacy state to verify dry-run reports both toDrop and toCreate
    await User.syncIndexes();
    await Conversation.syncIndexes();
    await Message.collection.dropIndexes();
    await Message.collection.createIndex({ conversationId: 1, createdAt: -1 });

    const dryRun = await planAndSyncIndexes({ apply: false });
    expect(dryRun.applied).toBe(false);
    const msgDryPlan = dryRun.models.find((m) => m.modelName === "Message");
    expect(msgDryPlan?.toDrop).toContain("conversationId_1_createdAt_-1");
    expect(msgDryPlan?.toCreate).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ conversationId: 1, isDeleted: 1, createdAt: -1 }),
      ]),
    );

    // Dry run must NOT have dropped legacy index
    const rawBefore = await Message.collection.indexes();
    expect(rawBefore.some((i) => i.name === "conversationId_1_createdAt_-1")).toBe(
      true,
    );

    const applyRun = await planAndSyncIndexes({ apply: true });
    expect(applyRun.applied).toBe(true);
    const rawAfter = await Message.collection.indexes();
    expect(rawAfter.some((i) => i.name === "conversationId_1_createdAt_-1")).toBe(
      false,
    );
    expect(
      rawAfter.some((i) => i.name === "conversationId_1_isDeleted_1_createdAt_-1"),
    ).toBe(true);
  });

  it("deduplicates shared conversation privacy lookups and enforces unknown-contact privacy consistently", async () => {
    const me = await createTestUser("Me", "me-priv@example.com", "mepriv");
    const friend = await createTestUser(
      "Private Friend",
      "friend-priv@example.com",
      "friendpriv",
    );
    const stranger = await createTestUser(
      "Private Stranger",
      "stranger-priv@example.com",
      "strangerpriv",
    );

    await User.updateMany(
      { _id: { $in: [friend._id, stranger._id] } },
      { $set: { privacyAllowUnknown: false } },
    );

    await Conversation.create({
      isGroup: true,
      name: "Shared Group",
      participants: [me._id, friend._id],
      admin: [friend._id],
    });

    const sharedIds = await getSharedConversationUserIds(me._id.toString());
    expect(sharedIds).toEqual([friend._id.toString()]);
    expect(await hasSharedConversation(me._id.toString(), friend._id)).toBe(
      true,
    );
    expect(await hasSharedConversation(me._id.toString(), stranger._id)).toBe(
      false,
    );

    // Search respects shared conversation helper: finds private friend, excludes private stranger
    const searchRes = await getUsers({ search: "Private" }, me._id.toString());
    expect(searchRes.users.map((u) => u._id.toString())).toEqual([
      friend._id.toString(),
    ]);

    // DM creation allows shared contact and rejects unknown private stranger
    await expect(
      createOrGetDm(me._id.toString(), stranger._id.toString()),
    ).rejects.toMatchObject({ errorCode: "USER_PRIVACY_RESTRICTED" });
    await expect(
      createOrGetDm(me._id.toString(), friend._id.toString()),
    ).resolves.toMatchObject({
      conversation: expect.objectContaining({ isGroup: false }),
    });
  });
});
