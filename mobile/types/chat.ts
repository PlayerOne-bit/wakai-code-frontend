// types/chat.ts — shapes returned by /api/threads and /api/messages

export type ThreadStatus = 'pending' | 'accepted' | 'declined' | 'closed' | 'blocked';

export type InboxThread = {
  _id: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  status: ThreadStatus;
  lastMessage: string;
  lastMessageAt: string | null;
  createdAt: string;
  unreadCount?: number;
};

export type ChatMessage = {
  _id: string;
  senderId: string;
  receiverId: string;
  text: string;
  read: boolean;
  createdAt: string;
  // client-only flags for optimistic sends
  pending?: boolean;
  failed?: boolean;
  live?: boolean; // arrived/sent this session — gets the entry animation
};
