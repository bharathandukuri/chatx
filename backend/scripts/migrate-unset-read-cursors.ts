import "dotenv/config";
import mongoose from "mongoose";
import { Conversation } from "@/models/conversation.model";

export interface ReadCursorsMigrationResult {
  matchedCount: number;
  modifiedCount: number;
  applied: boolean;
}

export async function executeUnsetReadCursorsMigration(options?: {
  apply?: boolean;
}): Promise<ReadCursorsMigrationResult> {
  const apply = options?.apply === true;
  const matchedCount = await Conversation.collection.countDocuments({
    readCursors: { $exists: true },
  });

  if (!apply || matchedCount === 0) {
    return {
      matchedCount,
      modifiedCount: 0,
      applied: false,
    };
  }

  const updateResult = await Conversation.collection.updateMany(
    { readCursors: { $exists: true } },
    { $unset: { readCursors: "" } },
  );

  return {
    matchedCount,
    modifiedCount: updateResult.modifiedCount ?? 0,
    applied: true,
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
    const result = await executeUnsetReadCursorsMigration({ apply: !isDryRun });
    console.log("=== Unset Conversation readCursors Migration Report ===");
    console.log(`Mode: ${isDryRun ? "DRY RUN (read-only)" : "APPLY"}`);
    console.log(
      `Conversations with legacy readCursors field: ${result.matchedCount}`,
    );

    if (isDryRun) {
      console.log("Dry run complete. No database documents were modified.");
      return;
    }

    console.log(`Conversations updated ($unset readCursors): ${result.modifiedCount}`);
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
