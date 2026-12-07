import type { FileDetails } from '@/types/file-details';

export interface Session {
  _id: string;
  ip?: string;
  userAgent?: string;
  device?: string;
  browser?: string;
  os?: string;
  location?: {
    city?: string;
    country?: string;
    region?: string;
  };
  isRevoked: boolean;
  revokedAt?: Date;
  lastActive?: string | Date;
  createdAt: Date;
  expiresAt: Date;
}

/** Full user shape returned from /user/me */
export interface User {
  _id: string;
  name: string;
  email: string;
  username?: string;
  dob?: string;
  avatar?: FileDetails;
  bio?: string;
  isOnline?: boolean;
  lastSeenAt?: string;
  sessions: Session[];
  pendingEmail?: string;
  privacyOnlineStatus?: "everyone" | "conversations" | "nobody";
  privacyLastSeen?: "everyone" | "conversations" | "nobody";
  privacyReadReceipts?: boolean;
  privacyAllowUnknown?: boolean;
}

/** Public user shape returned in populated conversations and messages */
export type PublicUser = Pick<
  User,
  '_id' | 'name' | 'email' | 'username' | 'avatar' | 'isOnline' | 'lastSeenAt'
>;
