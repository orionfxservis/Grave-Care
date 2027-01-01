import {
  addDoc,
  collection,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  type Unsubscribe,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface OnlineSupportChat {
  id: string;
  ownerId: string;
  userName: string;
  phoneNumber: string;
  email?: string;
  status: 'open' | 'closed';
  lastMessage: string;
  lastSender: 'user' | 'admin';
  unreadByAdmin: number;
  unreadByUser: number;
  createdAtMs: number;
  updatedAtMs: number;
  updatedAtLabel: string;
}

export interface OnlineSupportMessage {
  id: string;
  senderRole: 'user' | 'admin';
  senderId: string;
  senderName: string;
  body: string;
  createdAtMs: number;
  timeLabel: string;
}

function clampText(value: string | undefined, max: number): string {
  return (value || '').trim().slice(0, max);
}

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return Date.now();
}

function formatTimeShort(ms: number): string {
  try {
    return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function formatDateShort(ms: number): string {
  try {
    return new Date(ms).toLocaleString([], {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function mapChat(id: string, data: Record<string, unknown>): OnlineSupportChat {
  const createdAtMs = toMs(data.createdAt);
  const updatedAtMs = toMs(data.updatedAt || data.createdAt);
  return {
    id,
    ownerId: String(data.ownerId || id),
    userName: String(data.userName || 'User'),
    phoneNumber: String(data.phoneNumber || ''),
    email: data.email ? String(data.email) : undefined,
    status: data.status === 'closed' ? 'closed' : 'open',
    lastMessage: String(data.lastMessage || ''),
    lastSender: data.lastSender === 'admin' ? 'admin' : 'user',
    unreadByAdmin: Math.max(0, Number(data.unreadByAdmin) || 0),
    unreadByUser: Math.max(0, Number(data.unreadByUser) || 0),
    createdAtMs,
    updatedAtMs,
    updatedAtLabel: formatDateShort(updatedAtMs),
  };
}

function mapMessage(id: string, data: Record<string, unknown>): OnlineSupportMessage {
  const createdAtMs = toMs(data.createdAt);
  return {
    id,
    senderRole: data.senderRole === 'admin' ? 'admin' : 'user',
    senderId: String(data.senderId || ''),
    senderName: String(data.senderName || (data.senderRole === 'admin' ? 'Support Team' : 'User')),
    body: String(data.body || ''),
    createdAtMs,
    timeLabel: formatTimeShort(createdAtMs),
  };
}

export function subscribeUserOnlineSupportChat(
  uid: string,
  onUpdate: (chat: OnlineSupportChat | null) => void,
): Unsubscribe {
  const ref = doc(db, 'onlineSupportChats', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(mapChat(snap.id, snap.data() as Record<string, unknown>));
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `onlineSupportChats/${uid}`);
      onUpdate(null);
    },
  );
}

export function subscribeAllOnlineSupportChats(
  onUpdate: (chats: OnlineSupportChat[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'onlineSupportChats'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const chats = snap.docs
        .map((d) => mapChat(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onUpdate(chats);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'onlineSupportChats');
      onUpdate([]);
    },
  );
}

export function subscribeOnlineSupportMessages(
  chatId: string,
  onUpdate: (messages: OnlineSupportMessage[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'onlineSupportChats', chatId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(150),
  );
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((d) => mapMessage(d.id, d.data() as Record<string, unknown>)));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `onlineSupportChats/${chatId}/messages`);
      onUpdate([]);
    },
  );
}

export async function sendUserOnlineSupportMessage(params: {
  uid: string;
  userName: string;
  phoneNumber: string;
  email?: string;
  body: string;
}): Promise<void> {
  const userName = clampText(params.userName, 80);
  const phoneNumber = clampText(params.phoneNumber, 32);
  const email = clampText(params.email, 120);
  const body = clampText(params.body, 1000);

  if (userName.length < 2) {
    throw new Error('Please enter your name.');
  }
  if (phoneNumber.replace(/\D/g, '').length < 6) {
    throw new Error('Please enter a valid phone number.');
  }
  if (!body) {
    throw new Error('Please enter a message.');
  }

  const chatRef = doc(db, 'onlineSupportChats', params.uid);
  const existing = await getDoc(chatRef);
  const lastPreview = clampText(body, 600);

  try {
    if (!existing.exists()) {
      const createPayload: Record<string, unknown> = {
        ownerId: params.uid,
        userName,
        phoneNumber,
        status: 'open',
        lastMessage: lastPreview,
        lastSender: 'user',
        unreadByAdmin: 1,
        unreadByUser: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (email) {
        createPayload.email = email;
      }
      await setDoc(chatRef, createPayload);
    } else {
      const updatePayload: Record<string, unknown> = {
        userName,
        phoneNumber,
        status: 'open',
        lastMessage: lastPreview,
        lastSender: 'user',
        unreadByAdmin: increment(1),
        updatedAt: serverTimestamp(),
      };
      if (email) {
        updatePayload.email = email;
      }
      await updateDoc(chatRef, updatePayload);
    }

    await addDoc(collection(db, 'onlineSupportChats', params.uid, 'messages'), {
      senderRole: 'user',
      senderId: params.uid,
      senderName: userName,
      body,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `onlineSupportChats/${params.uid}`);
  }
}

export async function sendAdminOnlineSupportMessage(params: {
  chatId: string;
  adminUid: string;
  adminName: string;
  body: string;
}): Promise<void> {
  const body = clampText(params.body, 1000);
  const adminName = clampText(params.adminName || 'Support Team', 80);
  if (!body) {
    throw new Error('Please enter a reply message.');
  }

  const chatRef = doc(db, 'onlineSupportChats', params.chatId);
  try {
    await addDoc(collection(db, 'onlineSupportChats', params.chatId, 'messages'), {
      senderRole: 'admin',
      senderId: params.adminUid,
      senderName: adminName,
      body,
      createdAt: serverTimestamp(),
    });
    await updateDoc(chatRef, {
      status: 'open',
      lastMessage: clampText(body, 600),
      lastSender: 'admin',
      unreadByAdmin: 0,
      unreadByUser: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `onlineSupportChats/${params.chatId}`);
  }
}

export async function markOnlineSupportReadByUser(uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'onlineSupportChats', uid), {
      unreadByUser: 0,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking read receipt
  }
}

export async function markOnlineSupportReadByAdmin(chatId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'onlineSupportChats', chatId), {
      unreadByAdmin: 0,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking read receipt
  }
}

export async function setOnlineSupportChatStatus(
  chatId: string,
  status: 'open' | 'closed',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'onlineSupportChats', chatId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `onlineSupportChats/${chatId}`);
  }
}
