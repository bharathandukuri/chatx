import "dotenv/config";
import mongoose from "mongoose";
import { Conversation } from "@/models/conversation.model";
import { Message } from "@/models/message.model";
import { Report } from "@/models/report.model";
import { User } from "@/models/user.model";

export interface ModelIndexPlan {
  modelName: string;
  collectionName: string;
  toCreate: unknown[];
  toDrop: string[];
  dropped?: string[];
}

export interface IndexSyncReport {
  applied: boolean;
  models: ModelIndexPlan[];
}

const TRACKED_MODELS = [
  User,
  Conversation,
  Message,
  Report,
] as const;

export async function planAndSyncIndexes(options?: {
  apply?: boolean;
}): Promise<IndexSyncReport> {
  const apply = options?.apply === true;
  const models: ModelIndexPlan[] = [];

  for (const model of TRACKED_MODELS) {
    const diff = await model.diffIndexes();
    const entry: ModelIndexPlan = {
      modelName: model.modelName,
      collectionName: model.collection.name,
      toCreate: diff.toCreate,
      toDrop: diff.toDrop,
    };

    if (apply && (diff.toCreate.length > 0 || diff.toDrop.length > 0)) {
      entry.dropped = await model.syncIndexes();
    }

    models.push(entry);
  }

  return { applied: apply, models };
}

async function runCli(): Promise<void> {
  const hasApply = process.argv.includes("--apply");
  const hasDryRun = process.argv.includes("--dry-run");

  if (hasApply && hasDryRun) {
    console.error("Error: Cannot pass both --apply and --dry-run.");
    process.exit(1);
  }

  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    console.error("Error: MONGO_URI environment variable is required.");
    process.exit(1);
  }

  const isDryRun = !hasApply;
  await mongoose.connect(mongoUri, { autoIndex: false });

  try {
    const report = await planAndSyncIndexes({ apply: !isDryRun });
    console.log("=== MongoDB Index Sync Report ===");
    console.log(`Mode: ${isDryRun ? "DRY RUN (read-only)" : "APPLY"}`);

    for (const item of report.models) {
      console.log(
        `\n[${item.modelName}] (collection: ${item.collectionName})`,
      );
      console.log(`  toCreate (${item.toCreate.length}): ${JSON.stringify(item.toCreate)}`);
      console.log(`  toDrop   (${item.toDrop.length}): ${JSON.stringify(item.toDrop)}`);
      if (!isDryRun && item.dropped) {
        console.log(`  synced / dropped: ${JSON.stringify(item.dropped)}`);
      }
    }

    if (isDryRun) {
      console.log("\nDry run complete. No indexes were modified.");
    } else {
      console.log("\nIndex sync applied successfully.");
    }
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  runCli().catch((err) => {
    console.error("Index sync failed:", err);
    process.exit(1);
  });
}
