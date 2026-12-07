import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Conversation } from "@/models/conversation.model";
import { Message } from "@/models/message.model";
import { Report } from "@/models/report.model";
import { User } from "@/models/user.model";
import { deleteConversation } from "@/services/conversation";
import { deleteMessage, sendMessage } from "@/services/message";
import { deleteAccount } from "@/services/user";
import { storage } from "@/storage";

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

describe("Service storage integration & cleanup", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    const root = storage.getRootDir();
    if (fs.existsSync(root)) {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it("sendMessage validates replyTo with MESSAGE_NOT_FOUND before saving attachments and rolls back on DB failure", async () => {
    storage.ensureDirectories();
    const tempFile1 = path.join(storage.getTempDir(), "att-1.png");
    const tempFile2 = path.join(storage.getTempDir(), "att-2.png");
    fs.writeFileSync(tempFile1, PNG_BYTES);
    fs.writeFileSync(tempFile2, PNG_BYTES);

    vi.spyOn(Conversation, "findById").mockResolvedValue({
      _id: "conv-1",
      isGroup: true,
      participants: ["user-1", "user-2"],
      blockedUsers: [],
    } as never);
    vi.spyOn(Message, "findOne").mockResolvedValue(null as never);

    await expect(
      sendMessage({
        conversationId: "conv-1",
        userId: "user-1",
        replyTo: "missing-parent",
        files: [
          {
            path: tempFile1,
            filename: "att-1.png",
            originalname: "photo.png",
            mimetype: "image/png",
            size: PNG_BYTES.length,
          } as Express.Multer.File,
        ],
      }),
    ).rejects.toMatchObject({
      message: "Reply message not found",
      errorCode: "MESSAGE_NOT_FOUND",
    });

    expect(
      countFilesRecursive(path.join(storage.getRootDir(), "images")),
    ).toBe(0);

    vi.spyOn(Message, "create").mockRejectedValue(new Error("DB write failed"));
    const saveSpy = vi.spyOn(storage, "save");

    await expect(
      sendMessage({
        conversationId: "conv-1",
        userId: "user-1",
        files: [
          {
            path: tempFile2,
            filename: "att-2.png",
            originalname: "photo2.png",
            mimetype: "image/png",
            size: PNG_BYTES.length,
          } as Express.Multer.File,
        ],
      }),
    ).rejects.toThrow("DB write failed");

    expect(saveSpy).toHaveBeenCalledTimes(1);
    expect(
      countFilesRecursive(path.join(storage.getRootDir(), "images")),
    ).toBe(0);
  });

  it("deleteAccount removes the user's local avatar file", async () => {
    storage.ensureDirectories();
    const tempFile = path.join(storage.getTempDir(), "avatar.png");
    fs.writeFileSync(tempFile, PNG_BYTES);

    const saved = await storage.save(
      {
        path: tempFile,
        filename: "avatar.png",
        originalname: "avatar.png",
        mimetype: "image/png",
        size: PNG_BYTES.length,
      } as Express.Multer.File,
      "avatars",
    );

    const avatarPath = storage.resolveFilePath(
      "avatars",
      saved.key.split("/")[1],
    );
    expect(fs.existsSync(avatarPath)).toBe(true);

    vi.spyOn(User, "findById").mockResolvedValue({
      _id: "user-1",
      avatar: saved,
    } as never);
    vi.spyOn(User, "deleteOne").mockResolvedValue({ deletedCount: 1 } as never);
    vi.spyOn(User, "updateMany").mockResolvedValue({ modifiedCount: 0 } as never);
    vi.spyOn(Report, "deleteMany").mockResolvedValue({ deletedCount: 0 } as never);
    vi.spyOn(Conversation, "find").mockResolvedValue([] as never);

    await deleteAccount("user-1");

    expect(fs.existsSync(avatarPath)).toBe(false);
  });

  it("deleteMessage deletes stored local attachments and ignores legacy Cloudinary IDs", async () => {
    storage.ensureDirectories();
    const tempFile = path.join(storage.getTempDir(), "msg.png");
    fs.writeFileSync(tempFile, PNG_BYTES);

    const saved = await storage.save(
      {
        path: tempFile,
        filename: "msg.png",
        originalname: "msg.png",
        mimetype: "image/png",
        size: PNG_BYTES.length,
      } as Express.Multer.File,
      "images",
    );

    const imgPath = storage.resolveFilePath("images", saved.key.split("/")[1]);
    expect(fs.existsSync(imgPath)).toBe(true);

    const mockMsg = {
      _id: "msg-1",
      senderId: "user-1",
      conversationId: "conv-1",
      attachments: [
        saved,
        { url: "https://res.cloudinary.com/demo/old.png", publicId: "chatx/uploads/old" },
      ],
      isDeleted: false,
      text: "hi",
      save: vi.fn().mockResolvedValue(undefined),
    };

    vi.spyOn(Conversation, "findById").mockResolvedValue({
      _id: "conv-1",
      isGroup: true,
      participants: ["user-1", "user-2"],
    } as never);
    vi.spyOn(Message, "findById")
      .mockResolvedValueOnce(mockMsg as never)
      .mockReturnValueOnce({
        populate: vi.fn().mockReturnValue({
          populate: vi.fn().mockReturnValue({
            populate: vi.fn().mockResolvedValue(mockMsg),
          }),
        }),
      } as never);

    await deleteMessage("msg-1", "user-1");
    await new Promise((r) => setTimeout(r, 20));

    expect(fs.existsSync(imgPath)).toBe(false);
  });

  it("sendMessage persists full StoredFile metadata (url, key, type, name, size)", async () => {
    storage.ensureDirectories();
    const tempFile = path.join(storage.getTempDir(), "att-meta.png");
    fs.writeFileSync(tempFile, PNG_BYTES);

    vi.spyOn(Conversation, "findById").mockResolvedValue({
      _id: "conv-1",
      isGroup: true,
      participants: ["user-1"],
      lastMessage: undefined,
      save: vi.fn().mockResolvedValue(undefined),
    } as never);

    let capturedCreateArg: any = null;
    const fakeCreated = {
      _id: "msg-new",
      toObject: () => ({ _id: "msg-new", attachments: capturedCreateArg.attachments }),
    };

    vi.spyOn(Message, "create").mockImplementation(async (doc: any) => {
      capturedCreateArg = doc;
      return fakeCreated as never;
    });

    vi.spyOn(Message, "findById").mockReturnValue({
      populate: vi.fn().mockReturnValue({
        populate: vi.fn().mockReturnValue({
          populate: vi.fn().mockResolvedValue(fakeCreated),
        }),
      }),
    } as never);

    const result = await sendMessage({
      conversationId: "conv-1",
      userId: "user-1",
      files: [
        {
          path: tempFile,
          filename: "att-meta.png",
          originalname: "holiday photo.png",
          mimetype: "image/png",
          size: PNG_BYTES.length,
        } as Express.Multer.File,
      ],
    });

    expect(capturedCreateArg.attachments).toHaveLength(1);
    expect(capturedCreateArg.attachments[0]).toMatchObject({
      key: expect.stringMatching(/^images\/[0-9a-f]{64}\.png$/),
      hash: expect.stringMatching(/^[0-9a-f]{64}$/),
      type: "image/png",
      name: "holiday photo.png",
      size: PNG_BYTES.length,
    });
    expect(result.attachments[0].url).toMatch(/^\/uploads\/images\/.+\.png$/);
  });

  it("deleteConversation removes group avatar and message attachments", async () => {
    storage.ensureDirectories();
    const avatarTmp = path.join(storage.getTempDir(), "g.png");
    const attTmp = path.join(storage.getTempDir(), "m.png");
    fs.writeFileSync(avatarTmp, PNG_BYTES);
    fs.writeFileSync(attTmp, PNG_BYTES);

    const savedGroupAvatar = await storage.save(
      {
        path: avatarTmp,
        filename: "g.png",
        originalname: "g.png",
        mimetype: "image/png",
        size: PNG_BYTES.length,
      } as Express.Multer.File,
      "avatars",
    );
    const savedAtt = await storage.save(
      {
        path: attTmp,
        filename: "m.png",
        originalname: "m.png",
        mimetype: "image/png",
        size: PNG_BYTES.length,
      } as Express.Multer.File,
      "images",
    );

    const mockConversation = {
      _id: "conv-1",
      isGroup: true,
      participants: ["user-1"],
      admin: ["user-1"],
      groupAvatar: savedGroupAvatar,
    };

    vi.spyOn(Conversation, "findById").mockResolvedValue(mockConversation as never);
    vi.spyOn(Conversation, "deleteOne").mockResolvedValue({ deletedCount: 1 } as never);
    vi.spyOn(Message, "find").mockReturnValue({
      select: vi.fn().mockResolvedValue([{ attachments: [savedAtt] }]),
    } as never);
    vi.spyOn(Message, "deleteMany").mockResolvedValue({ deletedCount: 1 } as never);

    await deleteConversation("user-1", "conv-1");

    expect(countFilesRecursive(storage.getRootDir())).toBe(0);
  });
});
