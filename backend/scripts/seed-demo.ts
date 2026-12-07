import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { Conversation } from "@/models/conversation.model";
import { Message } from "@/models/message.model";
import { Report } from "@/models/report.model";
import { User } from "@/models/user.model";
import { hashValue } from "@/utils/hash";
import {
  cleanupDemoFiles,
  createPdfBuffer,
  createPngBuffer,
  createVideoBuffer,
  createWavBuffer,
  createZipBuffer,
  writeDemoFile,
} from "./demo-fixtures";

export const DEMO_PASSWORD = "DemoPass123!";
export const DEMO_DELETED_USER_ID = new mongoose.Types.ObjectId(
  "66f000000000000000000999"
);
export const DEMO_MUTED_CONVERSATION_ID = new mongoose.Types.ObjectId(
  "66f000000000000000000105"
);

export const DEMO_USER_SPECS = [
  {
    key: "alice",
    name: "Alice Mercer",
    email: "alice@chatx.local",
    username: "alice",
    bio: "Staff Product Designer at ChatX.",
    dob: new Date("1996-04-14T00:00:00.000Z"),
    isOnline: true,
    lastSeenAt: null,
    colors: [
      [225, 29, 72],
      [251, 113, 133],
    ] as [[number, number, number], [number, number, number]],
  },
  {
    key: "bob",
    name: "Bob Rivera",
    email: "bob@chatx.local",
    username: "bob",
    bio: "Realtime systems engineer.",
    dob: new Date("1994-09-22T00:00:00.000Z"),
    isOnline: true,
    lastSeenAt: new Date(),
    colors: [
      [37, 99, 235],
      [96, 165, 250],
    ] as [[number, number, number], [number, number, number]],
  },
  {
    key: "carol",
    name: "Carol Chen",
    email: "carol@chatx.local",
    username: "carol",
    bio: "Frontend & design systems lead.",
    dob: new Date("1998-01-19T00:00:00.000Z"),
    isOnline: false,
    lastSeenAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    colors: [
      [5, 150, 105],
      [52, 211, 153],
    ] as [[number, number, number], [number, number, number]],
  },
  {
    key: "dave",
    name: "Dave Patel",
    email: "dave@chatx.local",
    username: "dave",
    bio: "QA & release automation.",
    dob: new Date("1992-11-05T00:00:00.000Z"),
    isOnline: false,
    lastSeenAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    colors: [
      [217, 119, 6],
      [251, 191, 36],
    ] as [[number, number, number], [number, number, number]],
  },
] as const;

export function assertSeedDatabaseUri(mongoUri: string): string {
  let dbName = "";
  try {
    dbName = new URL(mongoUri).pathname.replace(/^\/+/, "");
  } catch {
    throw new Error(`Invalid MONGO_URI for seed script: "${mongoUri}"`);
  }

  if (!dbName || !dbName.endsWith("-test")) {
    throw new Error(
      `Refusing to seed non-test MongoDB database "${dbName || "(empty)"}". Database name must end with "-test".`
    );
  }

  return dbName;
}

const SAMPLE_LONG_DIALOGUE = [
  "Morning! Did the storage migration script pass against staging-test?",
  "Yep, zero orphaned files left behind and retry latency looks steady.",
  "Nice. Can you check the dark-mode bubble contrast on mobile?",
  "Pulling it up at 390px now. Notice how timestamps tuck right inside the bubble.",
  "Also noticed our unread aggregation query dropped from 40ms to under 3ms.",
  "Wait until you test the scroll position preservation when loading older messages.",
  "Right, no more jump when hitting the top cursor!",
  "Let me send over the updated PNG wireframe and the Q4 architecture PDF.",
  "Sounds good, drop them in this thread so we have everything in one spot.",
  "Are we still syncing indexes cleanly with npm run db:sync-indexes?",
  "Yes — dry-run by default, then --apply in deployment checklists.",
  "Perfect. Let's make sure Carol reviews the release notes before 5pm.",
];

export async function runDemoSeed(): Promise<void> {
  const mongoUri = process.env.MONGO_URI ?? "";
  if (!mongoUri) {
    throw new Error(
      'MONGO_URI is required and must point to a database ending in "-test" (e.g. mongodb://127.0.0.1:27017/chatx-test).'
    );
  }

  const expectedDbName = assertSeedDatabaseUri(mongoUri);
  const uploadRoot = path.resolve(
    process.cwd(),
    process.env.UPLOAD_DIR ?? "./uploads"
  );

  await mongoose.connect(mongoUri, { autoIndex: false });

  try {
    const activeDb = mongoose.connection.name;
    if (!activeDb.endsWith("-test") || activeDb !== expectedDbName) {
      throw new Error(
        `Refusing to write into non-test DB "${activeDb}". Aborting.`
      );
    }

    await Promise.all([
      User.deleteMany({}),
      Conversation.deleteMany({}),
      Message.deleteMany({}),
      Report.deleteMany({}),
    ]);

    await fs.promises.mkdir(uploadRoot, { recursive: true });
    await cleanupDemoFiles(uploadRoot);

    const now = Date.now();
    const hour = 60 * 60 * 1000;
    const day = 24 * hour;

    const usersByKey: Record<string, InstanceType<typeof User>> = {};
    const realPasswordHash = await hashValue(DEMO_PASSWORD);
    for (const spec of DEMO_USER_SPECS) {
      const avatarPng = createPngBuffer(
        240,
        240,
        spec.colors[0],
        spec.colors[1]
      );
      const avatarFile = await writeDemoFile(
        uploadRoot,
        "avatars",
        `demo-${spec.key}.png`,
        "image/png",
        `${spec.key}-avatar.png`,
        avatarPng
      );

      const userDoc = new User({
        name: spec.name,
        email: spec.email,
        username: spec.username,
        bio: spec.bio,
        dob: spec.dob,
        password: realPasswordHash,
        isEmailVerified: true,
        isOnline: spec.isOnline,
        lastSeenAt: spec.lastSeenAt,
        avatar: avatarFile,
      });
      await User.collection.insertOne(userDoc.toObject());
      usersByKey[spec.key] = userDoc;
    }

    const alice = usersByKey.alice;
    const bob = usersByKey.bob;
    const carol = usersByKey.carol;
    const dave = usersByKey.dave;

    const groupAvatar = await writeDemoFile(
      uploadRoot,
      "avatars",
      "demo-group-design.png",
      "image/png",
      "design-eng-group.png",
      createPngBuffer(240, 240, [109, 40, 217], [167, 139, 250])
    );

    const demoPhoto1 = await writeDemoFile(
      uploadRoot,
      "images",
      "demo-ui-preview.png",
      "image/png",
      "chatx-ui-preview.png",
      createPngBuffer(640, 380, [15, 23, 42], [225, 29, 72])
    );
    const demoPhoto2 = await writeDemoFile(
      uploadRoot,
      "images",
      "demo-color-palette.png",
      "image/png",
      "color-palette.png",
      createPngBuffer(480, 360, [30, 41, 59], [16, 185, 129])
    );
    const demoVideo = await writeDemoFile(
      uploadRoot,
      "videos",
      "demo-walkthrough.mp4",
      "video/mp4",
      "scroll-preservation-demo.mp4",
      createVideoBuffer()
    );
    const demoAudio = await writeDemoFile(
      uploadRoot,
      "attachments",
      "demo-voice-note.wav",
      "audio/wav",
      "standup-voice-note.wav",
      createWavBuffer(440, 12)
    );
    const demoAudioSent = await writeDemoFile(
      uploadRoot,
      "attachments",
      "demo-checklist-memo.wav",
      "audio/wav",
      "checklist-voice-memo.wav",
      createWavBuffer(523.25, 10)
    );
    const demoGroupAudio = await writeDemoFile(
      uploadRoot,
      "attachments",
      "demo-group-recap.wav",
      "audio/wav",
      "design-review-recap.wav",
      createWavBuffer(392, 11)
    );
    const demoPdf = await writeDemoFile(
      uploadRoot,
      "attachments",
      "demo-q4-architecture.pdf",
      "application/pdf",
      "ChatX-Q4-Architecture.pdf",
      createPdfBuffer(
        "ChatX Q4 Architecture & Hardening Notes",
        "Demo PDF attachment for local ChatX messenger testing."
      )
    );
    const demoZip = await writeDemoFile(
      uploadRoot,
      "attachments",
      "demo-ui-assets.zip",
      "application/zip",
      "design-tokens-bundle.zip",
      createZipBuffer([
        { name: "tokens.css", content: ":root { --primary: #e11d48; }\n" },
        { name: "README.txt", content: "Demo ChatX ZIP asset bundle.\n" },
      ])
    );

    // 1. DM: Alice <-> Bob (64 messages across 6 days, replies, reactions, edit, deleted, all attachment kinds)
    const dmBob = new Conversation({
      participants: [alice._id, bob._id],
      isGroup: false,
      createdAt: new Date(now - 6 * day),
      updatedAt: new Date(now - 2 * 60 * 1000),
    });

    const dmBobMessages: Array<Record<string, unknown>> = [];
    for (let i = 0; i < 55; i++) {
      const daysAgo = Math.floor(((54 - i) / 55) * 5);
      const createdAt = new Date(now - daysAgo * day - (55 - i) * 18 * 60 * 1000);
      const fromAlice = i % 2 === 0;
      const msgId = new mongoose.Types.ObjectId();

      dmBobMessages.push({
        _id: msgId,
        conversationId: dmBob._id,
        senderId: fromAlice ? alice._id : bob._id,
        text: `${SAMPLE_LONG_DIALOGUE[i % SAMPLE_LONG_DIALOGUE.length]} (#${i + 1})`,
        readBy: [alice._id, bob._id],
        isDeleted: false,
        isEdited: i === 42,
        reactions:
          i === 40
            ? [{ userId: bob._id, emoji: "👍" }]
            : i === 49
              ? [
                  { userId: alice._id, emoji: "❤️" },
                  { userId: bob._id, emoji: "🔥" },
                ]
              : [],
        createdAt,
        updatedAt: createdAt,
      });
    }

    // Add media messages + deleted reply target + edited + recent reply + unread tail
    const deletedMsgId = new mongoose.Types.ObjectId();
    dmBobMessages.push({
      _id: deletedMsgId,
      conversationId: dmBob._id,
      senderId: bob._id,
      text: "",
      attachments: [],
      readBy: [alice._id, bob._id],
      isDeleted: true,
      createdAt: new Date(now - 90 * 60 * 1000),
      updatedAt: new Date(now - 90 * 60 * 1000),
    });

    const photoMsgId = new mongoose.Types.ObjectId();
    dmBobMessages.push({
      _id: photoMsgId,
      conversationId: dmBob._id,
      senderId: bob._id,
      text: "Here are the latest screen captures from the UI pass:",
      attachments: [demoPhoto1, demoPhoto2],
      readBy: [alice._id, bob._id],
      reactions: [{ userId: alice._id, emoji: "🎉" }],
      isDeleted: false,
      createdAt: new Date(now - 75 * 60 * 1000),
      updatedAt: new Date(now - 75 * 60 * 1000),
    });

    dmBobMessages.push({
      _id: new mongoose.Types.ObjectId(),
      conversationId: dmBob._id,
      senderId: alice._id,
      text: "Quick screen recording of scroll preservation when prepending older messages.",
      attachments: [demoVideo],
      replyTo: photoMsgId,
      readBy: [alice._id, bob._id],
      isDeleted: false,
      createdAt: new Date(now - 60 * 60 * 1000),
      updatedAt: new Date(now - 60 * 60 * 1000),
    });

    dmBobMessages.push({
      _id: new mongoose.Types.ObjectId(),
      conversationId: dmBob._id,
      senderId: bob._id,
      text: "Voice note with the API rollout timing:",
      attachments: [demoAudio],
      readBy: [alice._id, bob._id],
      isDeleted: false,
      createdAt: new Date(now - 45 * 60 * 1000),
      updatedAt: new Date(now - 45 * 60 * 1000),
    });

    dmBobMessages.push({
      _id: new mongoose.Types.ObjectId(),
      conversationId: dmBob._id,
      senderId: alice._id,
      text: "Sent back a quick voice memo with the final checklist:",
      attachments: [demoAudioSent],
      readBy: [alice._id, bob._id],
      isDeleted: false,
      createdAt: new Date(now - 40 * 60 * 1000),
      updatedAt: new Date(now - 40 * 60 * 1000),
    });

    dmBobMessages.push({
      _id: new mongoose.Types.ObjectId(),
      conversationId: dmBob._id,
      senderId: alice._id,
      text: "Spec PDF attached — updated section 4 for session revocation.",
      attachments: [demoPdf],
      isEdited: true,
      readBy: [alice._id, bob._id],
      isDeleted: false,
      createdAt: new Date(now - 30 * 60 * 1000),
      updatedAt: new Date(now - 28 * 60 * 1000),
    });

    dmBobMessages.push({
      _id: new mongoose.Types.ObjectId(),
      conversationId: dmBob._id,
      senderId: bob._id,
      text: "Replying to that removed snippet — bundled the token files cleanly here instead:",
      attachments: [demoZip],
      replyTo: deletedMsgId,
      readBy: [bob._id, alice._id],
      reactions: [{ userId: alice._id, emoji: "🚀" }],
      isDeleted: false,
      createdAt: new Date(now - 15 * 60 * 1000),
      updatedAt: new Date(now - 15 * 60 * 1000),
    });

    const dmBobLastId = new mongoose.Types.ObjectId();
    dmBobMessages.push({
      _id: dmBobLastId,
      conversationId: dmBob._id,
      senderId: alice._id,
      text: "Looks crisp! Ready to test on both desktop and mobile viewports.",
      replyTo: photoMsgId,
      reactions: [{ userId: bob._id, emoji: "👍" }],
      readBy: [alice._id, bob._id],
      isDeleted: false,
      createdAt: new Date(now - 2 * 60 * 1000),
      updatedAt: new Date(now - 2 * 60 * 1000),
    });

    dmBob.lastMessage = dmBobLastId;

    // 2. Group: Design & Engineering (Alice, Bob, Carol, Dave + deleted user message + unread messages)
    const designGroup = new Conversation({
      participants: [alice._id, bob._id, carol._id, dave._id],
      admin: [alice._id, bob._id],
      isGroup: true,
      name: "Design & Engineering",
      description: "Weekly UI polish, architecture specs, and release reviews.",
      groupAvatar,
      createdAt: new Date(now - 4 * day),
      updatedAt: new Date(now - 6 * 60 * 1000),
    });

    const deletedSenderMsgId = new mongoose.Types.ObjectId();
    const carolGroupMsgId = new mongoose.Types.ObjectId();
    const designGroupLastId = new mongoose.Types.ObjectId();

    const designGroupMessages = [
      {
        _id: deletedSenderMsgId,
        conversationId: designGroup._id,
        senderId: DEMO_DELETED_USER_ID,
        text: "Original onboarding checklist shared before leaving the workspace.",
        readBy: [alice._id, bob._id, carol._id],
        reactions: [{ userId: bob._id, emoji: "👀" }],
        isDeleted: false,
        createdAt: new Date(now - 2 * day),
        updatedAt: new Date(now - 2 * day),
      },
      {
        _id: new mongoose.Types.ObjectId(),
        conversationId: designGroup._id,
        senderId: alice._id,
        text: "Thanks! Moving this checklist forward for Phase 5.",
        replyTo: deletedSenderMsgId,
        readBy: [alice._id, bob._id, carol._id],
        reactions: [
          { userId: bob._id, emoji: "👍" },
          { userId: carol._id, emoji: "👍" },
          { userId: alice._id, emoji: "❤️" },
          { userId: DEMO_DELETED_USER_ID, emoji: "🎉" },
        ],
        isDeleted: false,
        createdAt: new Date(now - day),
        updatedAt: new Date(now - day),
      },
      {
        _id: new mongoose.Types.ObjectId(),
        conversationId: designGroup._id,
        senderId: carol._id,
        text: "",
        attachments: [demoPhoto1],
        readBy: [alice._id, bob._id, carol._id],
        reactions: [
          { userId: alice._id, emoji: "🔥" },
          { userId: bob._id, emoji: "❤️" },
        ],
        isDeleted: false,
        createdAt: new Date(now - 25 * 60 * 1000),
        updatedAt: new Date(now - 25 * 60 * 1000),
      },
      {
        _id: new mongoose.Types.ObjectId(),
        conversationId: designGroup._id,
        senderId: carol._id,
        text: "Recorded a quick mobile drawer walkthrough clip:",
        attachments: [demoVideo],
        readBy: [alice._id, bob._id, carol._id],
        isDeleted: false,
        createdAt: new Date(now - 20 * 60 * 1000),
        updatedAt: new Date(now - 20 * 60 * 1000),
      },
      {
        _id: new mongoose.Types.ObjectId(),
        conversationId: designGroup._id,
        senderId: bob._id,
        text: "Voice recap of the layout review items:",
        attachments: [demoGroupAudio],
        readBy: [alice._id, bob._id, carol._id],
        isDeleted: false,
        createdAt: new Date(now - 16 * 60 * 1000),
        updatedAt: new Date(now - 16 * 60 * 1000),
      },
      {
        _id: carolGroupMsgId,
        conversationId: designGroup._id,
        senderId: carol._id,
        text: "Pushed the color token draft and spacing guidelines for review.",
        readBy: [carol._id, bob._id], // Unread for Alice
        isDeleted: false,
        createdAt: new Date(now - 9 * 60 * 1000),
        updatedAt: new Date(now - 9 * 60 * 1000),
      },
      {
        _id: designGroupLastId,
        conversationId: designGroup._id,
        senderId: bob._id,
        text: "Nice work Carol! Let's review https://example.com/tokens at standup.",
        replyTo: carolGroupMsgId,
        readBy: [bob._id], // Unread for Alice
        reactions: [{ userId: dave._id, emoji: "🔥" }],
        isDeleted: false,
        createdAt: new Date(now - 6 * 60 * 1000),
        updatedAt: new Date(now - 6 * 60 * 1000),
      },
    ];
    designGroup.lastMessage = designGroupLastId;

    // 3. DM: Alice <-> Carol (unread messages from offline peer)
    const dmCarol = new Conversation({
      participants: [alice._id, carol._id],
      isGroup: false,
      createdAt: new Date(now - 2 * day),
      updatedAt: new Date(now - 18 * 60 * 1000),
    });

    const carolFirstId = new mongoose.Types.ObjectId();
    const dmCarolLastId = new mongoose.Types.ObjectId();
    const dmCarolMessages = [
      {
        _id: carolFirstId,
        conversationId: dmCarol._id,
        senderId: alice._id,
        text: "Hey Carol, did the mobile drawer breakpoint work cleanly on 390px?",
        readBy: [alice._id, carol._id],
        isDeleted: false,
        createdAt: new Date(now - 3 * hour),
        updatedAt: new Date(now - 3 * hour),
      },
      {
        _id: new mongoose.Types.ObjectId(),
        conversationId: dmCarol._id,
        senderId: carol._id,
        text: "Just checked on my phone — looks great!",
        replyTo: carolFirstId,
        readBy: [carol._id],
        isDeleted: false,
        createdAt: new Date(now - 22 * 60 * 1000),
        updatedAt: new Date(now - 22 * 60 * 1000),
      },
      {
        _id: dmCarolLastId,
        conversationId: dmCarol._id,
        senderId: carol._id,
        text: "Sent over an updated screenshot to compare spacing.",
        attachments: [demoPhoto2],
        readBy: [carol._id],
        isDeleted: false,
        createdAt: new Date(now - 18 * 60 * 1000),
        updatedAt: new Date(now - 18 * 60 * 1000),
      },
    ];
    dmCarol.lastMessage = dmCarolLastId;

    // 4. Muted Group: Release Updates
    const mutedGroup = new Conversation({
      _id: DEMO_MUTED_CONVERSATION_ID,
      participants: [alice._id, bob._id, carol._id],
      admin: [bob._id],
      isGroup: true,
      name: "Release Updates",
      description: "Automated CI and deployment notifications (muted in demo).",
      createdAt: new Date(now - 3 * day),
      updatedAt: new Date(now - 40 * 60 * 1000),
    });

    const mutedLastId = new mongoose.Types.ObjectId();
    const mutedGroupMessages = [
      {
        _id: new mongoose.Types.ObjectId(),
        conversationId: mutedGroup._id,
        senderId: bob._id,
        text: "Build #412 passed all 58 backend integration tests.",
        readBy: [bob._id],
        isDeleted: false,
        createdAt: new Date(now - 50 * 60 * 1000),
        updatedAt: new Date(now - 50 * 60 * 1000),
      },
      {
        _id: mutedLastId,
        conversationId: mutedGroup._id,
        senderId: bob._id,
        text: "Preview environment refreshed cleanly.",
        readBy: [bob._id],
        isDeleted: false,
        createdAt: new Date(now - 40 * 60 * 1000),
        updatedAt: new Date(now - 40 * 60 * 1000),
      },
    ];
    mutedGroup.lastMessage = mutedLastId;

    // 5. Archived DM: Alice <-> Dave (archived by Alice + deleted lastMessage)
    const dmDave = new Conversation({
      participants: [alice._id, dave._id],
      archivedBy: [alice._id],
      isGroup: false,
      createdAt: new Date(now - 5 * day),
      updatedAt: new Date(now - 2 * day),
    });

    const daveDeletedLastId = new mongoose.Types.ObjectId();
    const dmDaveMessages = [
      {
        _id: new mongoose.Types.ObjectId(),
        conversationId: dmDave._id,
        senderId: dave._id,
        text: "Archived sprint handoff notes.",
        readBy: [alice._id, dave._id],
        isDeleted: false,
        createdAt: new Date(now - 2 * day - 5 * 60 * 1000),
        updatedAt: new Date(now - 2 * day - 5 * 60 * 1000),
      },
      {
        _id: daveDeletedLastId,
        conversationId: dmDave._id,
        senderId: dave._id,
        text: "",
        attachments: [],
        readBy: [alice._id, dave._id],
        isDeleted: true,
        createdAt: new Date(now - 2 * day),
        updatedAt: new Date(now - 2 * day),
      },
    ];
    dmDave.lastMessage = daveDeletedLastId;

    await Conversation.collection.insertMany([
      dmBob.toObject(),
      designGroup.toObject(),
      dmCarol.toObject(),
      mutedGroup.toObject(),
      dmDave.toObject(),
    ]);

    await Message.collection.insertMany([
      ...dmBobMessages,
      ...designGroupMessages,
      ...dmCarolMessages,
      ...mutedGroupMessages,
      ...dmDaveMessages,
    ]);

    console.log(
      JSON.stringify(
        {
          database: activeDb,
          uploadRoot,
          password: DEMO_PASSWORD,
          users: DEMO_USER_SPECS.map((u) => ({
            username: u.username,
            email: u.email,
            isOnline: u.isOnline,
          })),
          conversations: {
            dmBobId: dmBob._id.toString(),
            dmBobMessages: dmBobMessages.length,
            designGroupId: designGroup._id.toString(),
            dmCarolId: dmCarol._id.toString(),
            mutedGroupId: mutedGroup._id.toString(),
            dmDaveArchivedId: dmDave._id.toString(),
          },
          mutedConversationIds: [DEMO_MUTED_CONVERSATION_ID.toString()],
        },
        null,
        2
      )
    );
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  runDemoSeed().catch((err) => {
    console.error("Demo seed failed:", err);
    process.exit(1);
  });
}
