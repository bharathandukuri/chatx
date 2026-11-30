import { User } from "@/models/user.model";

const CASE_INSENSITIVE_COLLATION = { locale: "en", strength: 2 } as const;

/** Finds a user by trimmed username under case-insensitive collation, optionally excluding a user ID. */
export async function findUserByUsernameInsensitive(
  username: string,
  excludeUserId?: string,
) {
  const filter: Record<string, unknown> = { username: username.trim() };
  if (excludeUserId) {
    filter._id = { $ne: excludeUserId };
  }
  return await User.findOne(filter).collation(CASE_INSENSITIVE_COLLATION);
}
