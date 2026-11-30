import "dotenv/config";
import mongoose from "mongoose";
import { User } from "@/models/user.model";

export interface IdentityMigrationDoc {
  _id: mongoose.Types.ObjectId;
  email?: string;
  pendingEmail?: string;
  username?: string | null;
}

export interface DuplicateGroup {
  normalized: string;
  records: Array<{ id: string; raw: string }>;
}

export interface MigrationPlan {
  totalUsersScanned: number;
  duplicateEmails: DuplicateGroup[];
  duplicateUsernames: DuplicateGroup[];
  safeEmailNormalizations: Array<{ id: string; from: string; to: string }>;
  safePendingEmailNormalizations: Array<{ id: string; from: string; to: string }>;
  safeUsernameTrims: Array<{ id: string; from: string; to: string }>;
  legacyUsernameIndexNeedsRebuild: boolean;
}

export async function analyzeIdentityMigration(
  docs: IdentityMigrationDoc[],
  existingIndexes: Array<{
    name?: string;
    key?: Record<string, unknown>;
    collation?: { locale?: string; strength?: number };
    unique?: boolean;
  }>,
): Promise<MigrationPlan> {
  const emailGroups = new Map<string, Array<{ id: string; raw: string }>>();
  const usernameGroups = new Map<string, Array<{ id: string; raw: string }>>();

  for (const doc of docs) {
    const id = doc._id.toString();

    if (typeof doc.email === "string") {
      const normalized = doc.email.trim().toLowerCase();
      const list = emailGroups.get(normalized) ?? [];
      list.push({ id, raw: doc.email });
      emailGroups.set(normalized, list);
    }

    if (typeof doc.username === "string" && doc.username.trim().length > 0) {
      const normalized = doc.username.trim().toLowerCase();
      const list = usernameGroups.get(normalized) ?? [];
      list.push({ id, raw: doc.username });
      usernameGroups.set(normalized, list);
    }
  }

  const duplicateEmails: DuplicateGroup[] = [];
  const conflictingEmailKeys = new Set<string>();
  for (const [normalized, records] of emailGroups.entries()) {
    if (records.length > 1) {
      conflictingEmailKeys.add(normalized);
      duplicateEmails.push({ normalized, records });
    }
  }

  const duplicateUsernames: DuplicateGroup[] = [];
  const conflictingUsernameKeys = new Set<string>();
  for (const [normalized, records] of usernameGroups.entries()) {
    if (records.length > 1) {
      conflictingUsernameKeys.add(normalized);
      duplicateUsernames.push({ normalized, records });
    }
  }

  const safeEmailNormalizations: MigrationPlan["safeEmailNormalizations"] = [];
  const safePendingEmailNormalizations: MigrationPlan["safePendingEmailNormalizations"] =
    [];
  const safeUsernameTrims: MigrationPlan["safeUsernameTrims"] = [];

  for (const doc of docs) {
    const id = doc._id.toString();

    if (typeof doc.email === "string") {
      const normalized = doc.email.trim().toLowerCase();
      if (!conflictingEmailKeys.has(normalized) && doc.email !== normalized) {
        safeEmailNormalizations.push({ id, from: doc.email, to: normalized });
      }
    }

    if (typeof doc.pendingEmail === "string") {
      const normalized = doc.pendingEmail.trim().toLowerCase();
      if (doc.pendingEmail !== normalized) {
        safePendingEmailNormalizations.push({
          id,
          from: doc.pendingEmail,
          to: normalized,
        });
      }
    }

    if (typeof doc.username === "string") {
      const trimmed = doc.username.trim();
      const normalized = trimmed.toLowerCase();
      if (
        trimmed.length > 0 &&
        !conflictingUsernameKeys.has(normalized) &&
        doc.username !== trimmed
      ) {
        safeUsernameTrims.push({ id, from: doc.username, to: trimmed });
      }
    }
  }

  const usernameIndex = existingIndexes.find(
    (idx) => idx.key && idx.key.username === 1,
  );
  const hasExpectedCollationIndex = Boolean(
    usernameIndex?.unique &&
      usernameIndex.collation?.locale === "en" &&
      usernameIndex.collation?.strength === 2,
  );

  return {
    totalUsersScanned: docs.length,
    duplicateEmails,
    duplicateUsernames,
    safeEmailNormalizations,
    safePendingEmailNormalizations,
    safeUsernameTrims,
    legacyUsernameIndexNeedsRebuild: !hasExpectedCollationIndex,
  };
}

export interface MigrationRunResult {
  plan: MigrationPlan;
  applied: boolean;
  abortedDueToConflicts: boolean;
}

export async function executeIdentityMigration(options: {
  apply: boolean;
}): Promise<MigrationRunResult> {
  const docs = (await User.collection
    .find({}, { projection: { _id: 1, email: 1, pendingEmail: 1, username: 1 } })
    .toArray()) as IdentityMigrationDoc[];

  const existingIndexes = await User.collection
    .indexes()
    .catch(() => [] as Array<Record<string, unknown>>);

  const plan = await analyzeIdentityMigration(docs, existingIndexes as never);
  const hasConflicts =
    plan.duplicateEmails.length > 0 || plan.duplicateUsernames.length > 0;

  if (!options.apply) {
    return { plan, applied: false, abortedDueToConflicts: hasConflicts };
  }

  if (hasConflicts) {
    return { plan, applied: false, abortedDueToConflicts: true };
  }

  for (const op of plan.safeEmailNormalizations) {
    await User.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(op.id) },
      { $set: { email: op.to } },
    );
  }
  for (const op of plan.safePendingEmailNormalizations) {
    await User.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(op.id) },
      { $set: { pendingEmail: op.to } },
    );
  }
  for (const op of plan.safeUsernameTrims) {
    await User.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(op.id) },
      { $set: { username: op.to } },
    );
  }

  if (plan.legacyUsernameIndexNeedsRebuild) {
    const legacyIdx = (
      existingIndexes as Array<{ name?: string; key?: Record<string, unknown> }>
    ).find((idx) => idx.key && idx.key.username === 1);
    if (legacyIdx?.name) {
      await User.collection.dropIndex(legacyIdx.name);
    }
    await User.syncIndexes();
  }

  return { plan, applied: true, abortedDueToConflicts: false };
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
    const result = await executeIdentityMigration({ apply: !isDryRun });
    const { plan } = result;

    console.log("=== Case-Insensitive Identity Migration Report ===");
    console.log(`Mode: ${isDryRun ? "DRY RUN (read-only)" : "APPLY"}`);
    console.log(`Users scanned: ${plan.totalUsersScanned}`);
    console.log(
      `Safe email normalizations needed: ${plan.safeEmailNormalizations.length}`,
    );
    console.log(
      `Safe pendingEmail normalizations needed: ${plan.safePendingEmailNormalizations.length}`,
    );
    console.log(
      `Safe username trims needed: ${plan.safeUsernameTrims.length}`,
    );
    console.log(
      `Username collation index needs creation/rebuild: ${plan.legacyUsernameIndexNeedsRebuild}`,
    );
    console.log(
      `Case-variant duplicate emails (NOT auto-merged): ${plan.duplicateEmails.length}`,
    );
    for (const dup of plan.duplicateEmails) {
      console.warn(
        `  [CONFLICT email="${dup.normalized}"] records=${JSON.stringify(dup.records)}`,
      );
    }
    console.log(
      `Case-variant duplicate usernames (NOT auto-merged): ${plan.duplicateUsernames.length}`,
    );
    for (const dup of plan.duplicateUsernames) {
      console.warn(
        `  [CONFLICT username="${dup.normalized}"] records=${JSON.stringify(dup.records)}`,
      );
    }

    if (isDryRun) {
      console.log(
        "Dry run complete. No database documents or indexes were modified.",
      );
      return;
    }

    if (result.abortedDueToConflicts) {
      console.error(
        "Refusing to apply migration while case-variant duplicate records exist. Resolve conflicts manually first; no documents or indexes were modified.",
      );
      process.exitCode = 1;
      return;
    }

    if (plan.legacyUsernameIndexNeedsRebuild) {
      console.log("Synchronized case-insensitive username index cleanly.");
    }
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
