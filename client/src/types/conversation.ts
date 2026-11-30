import type { FileDetails } from '@/types/file-details';
import type { PublicUser } from '@/types/user';
import type { PopulatedMessage } from '@/types/message';

/** Raw conversation shape (IDs not populated) */
export interface Conversation {
  _id: string;
  participants: string[];
  isGroup: boolean;
  name?: string;
  description?: string;
  groupAvatar?: FileDetails;
  admin?: string[];
  lastMessage?: string;
  archivedBy?: string[];
  unreadCount?: number;
  createdAt: Date;
  updatedAt: Date;
}

/** Populated conversation with user objects resolved */
export interface PopulatedConversation extends Omit<Conversation, 'participants' | 'admin' | 'lastMessage'> {
  participants: PublicUser[];
  admin?: PublicUser[];
  lastMessage?: PopulatedMessage;
}
