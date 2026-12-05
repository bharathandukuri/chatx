import "dotenv/config";
import mongoose from "mongoose";
import { Message } from "@/models/message.model";

export interface RawReactionRecord {
  _id?: unknown;
  userId?: unknown;
  emoji?: string;
}

export interface DedupeReactionsResult {
  scannedMultiReactionMessages: number;
  matchedMessages: number;
  duplicateEntriesRemoved: number;
  modifiedMessages: number;
  applied: boolean;
}

/**
 * Deduplicates an existing reactions array in-memory keeping only the most
 * recent (last) reaction per distinct `userId`, preserving user order cleanly.
 */
export function dedupeReactionsKeepingLatest<T extends RawReactionRecord>(
  reactions: T[],
): T[] {
  if (reactions.length <= 1) return reactions;

  const seenUsers = new Set<string>();
  const deduped: T[] = [];

  for (let i = reactions.length - 1; i >= 0; i -= 1) {
    const entry = reactions[i];
    const userKey =
      entry?.userId != null ? String(entry.userId) : "";

    if (userKey) {
      if (seenUsers.has(userKey)) continue;
      seenUsers.add(userKey);
    }

    deduped.unshift(entry);
  }

  return deduped;
}

/**
 * Scans messages with 2+ reactions and optionally updates any message where a
 * user appears more than once so each user retains only their latest reaction.
 */
export async function executeDedupeReactionsMigration(options?: {
  apply?: boolean;
}): Promise<DedupeReactionsResult> {
  const apply = options?.apply === true;
  const cursor = Message.collection
    .find(
      { "reactions.1": { $exists: true } },
      { projection: { _id: 1, reactions: 1 } },
    );

  let scannedMultiReactionMessages = 0;
  let matchedMessages = 0;
  let duplicateEntriesRemoved = 0;
  let modifiedMessages = 0;

  const bulkOps: Array<{
    updateOne: {
      filter: { _id: mongoose.Types.ObjectId };
      update: { $set: { reactions: RawReactionRecord[] } };
    };
  }> = [];

  for await (const doc of cursor) {
    const rawReactions = Array.isArray(doc.reactions)
      ? (doc.reactions as RawReactionRecord[])
      : [];
    scannedMultiReactionMessages += 1;

    const deduped = dedupeReactionsKeepingLatest(rawReactions);
    const removedCount = rawReactions.length - deduped.length;
    if (removedCount <= 0) continue;

    matchedMessages += 1;
    duplicateEntriesRemoved += removedCount;

    if (apply) {
      bulkOps.push({
        updateOne: {
          filter: { _id: doc._id as mongoose.Types.ObjectId },
          update: { $set: { reactions: deduped } },
        },
      });

      if (bulkOps.length >= 200) {
        const res = await Message.collection.bulkWrite(bulkOps);
        modifiedMessages += res.modifiedCount ?? 0;
        bulkOps.length = 0;
      }
    }
  }

  if (apply && bulkOps.length > 0) {
    const res = await Message.collection.bulkWrite(bulkOps);
    modifiedMessages += res.modifiedCount ?? 0;
  }

  return {
    scannedMultiReactionMessages,
    matchedMessages,
    duplicateEntriesRemoved,
    modifiedMessages,
    applied: apply,
  };
}

async function runCli(): Promise<void> {
  const hasApply = process.argv.includes("--apply");
  const hasDryRun = process.argv.includes("--dry-run");

  if (hasApply && hasDryRun) {
    console.error("Error: Cannot pass both --apply and --dry-run.");
    process.exit(1);
  }

  const isDryRun = !hasApply;
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    console.error("Error: MONGO_URI environment variable is required.");
    process.exit(1);
  }

  await mongoose.connect(mongoUri);

  try {
    const result = await executeDedupeReactionsMigration({ apply: !isDryRun });
    console.log("=== Dedupe Message Reactions Migration Report ===");
    console.log(`Mode: ${isDryRun ? "DRY RUN (read-only)" : "APPLY"}`);
    console.log(
      `Messages with >= 2 reactions scanned: ${result.scannedMultiReactionMessages}`,
    );
    console.log(
      `Messages with duplicate user reactions: ${result.matchedMessages}`,
    );
    console.log(
      `Duplicate reaction entries to remove: ${result.duplicateEntriesRemoved}`,
    );

    if (isDryRun) {
      console.log("Dry run complete. No database documents were modified.");
      return;
    }

    console.log(`Messages updated: ${result.modifiedMessages}`);
    console.log("Migration applied successfully.");
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  runCli().catch((err) => {
    console.error("Migration failed:", err);
    process.exit(1);
  });
}
