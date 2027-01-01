import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Headset,
  MessageSquare,
  Phone,
  RotateCcw,
  Send,
} from 'lucide-react';
import {
  markOnlineSupportReadByAdmin,
  type OnlineSupportChat,
  type OnlineSupportMessage,
  sendAdminOnlineSupportMessage,
  setOnlineSupportChatStatus,
  subscribeAllOnlineSupportChats,
  subscribeOnlineSupportMessages,
} from '../lib/onlineSupportService';

interface AdminOnlineSupportPanelProps {
  actor: { uid: string; email: string };
  onToast: (msg: string) => void;
}

export const AdminOnlineSupportPanel: React.FC<AdminOnlineSupportPanelProps> = ({
  actor,
  onToast,
}) => {
  const [chats, setChats] = useState<OnlineSupportChat[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<OnlineSupportMessage[]>([]);
  const [filter, setFilter] = useState<'all' | 'open'>('all');
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [toggling, setToggling] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsub = subscribeAllOnlineSupportChats((list) => {
      setChats(list);
      setSelectedId((prev) => {
        if (prev && list.some((c) => c.id === prev)) return prev;
        return list.length > 0 ? list[0].id : null;
      });
    });
    return () => unsub();
  }, []);

  const selectedChat = useMemo(
    () => chats.find((c) => c.id === selectedId) || null,
    [chats, selectedId],
  );

  const visibleChats = useMemo(() => {
    if (filter === 'open') return chats.filter((c) => c.status === 'open');
    return chats;
  }, [chats, filter]);

  const totalUnread = useMemo(
    () => chats.reduce((sum, c) => sum + c.unreadByAdmin, 0),
    [chats],
  );

  useEffect(() => {
    if (!selectedChat) {
      setMessages([]);
      return;
    }
    const unsub = subscribeOnlineSupportMessages(selectedChat.id, setMessages);
    if (selectedChat.unreadByAdmin > 0) {
      void markOnlineSupportReadByAdmin(selectedChat.id);
    }
    return () => unsub();
  }, [selectedChat?.id, selectedChat?.unreadByAdmin]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedChat?.id]);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChat || !reply.trim()) return;
    setSending(true);
    try {
      await sendAdminOnlineSupportMessage({
        chatId: selectedChat.id,
        adminUid: actor.uid,
        adminName: actor.email ? actor.email.split('@')[0] : 'Admin Support',
        body: reply.trim(),
      });
      setReply('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not send reply.');
    } finally {
      setSending(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!selectedChat) return;
    setToggling(true);
    try {
      const next = selectedChat.status === 'open' ? 'closed' : 'open';
      await setOnlineSupportChatStatus(selectedChat.id, next);
      onToast(
        next === 'closed'
          ? 'Online support chat marked closed.'
          : 'Online support chat reopened.',
      );
    } finally {
      setToggling(false);
    }
  };

  return (
    <aside className="rounded-2xl border border-[#E6DFD1] bg-white shadow-sm overflow-hidden flex flex-col lg:sticky lg:top-20 lg:h-[calc(100vh-140px)] min-h-[540px]">
      {/* Header */}
      <div className="shrink-0 bg-[#183F32] px-4 py-3 text-[#F7F5EF] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#D8C7A2]/20 text-[#D8C7A2]">
            <Headset className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h3 className="text-xs font-bold leading-tight truncate">Online Support</h3>
            <p className="text-[10px] text-[#EFE8D8]/75 truncate">
              Live mobile user chats ({chats.length})
            </p>
          </div>
        </div>
        {totalUnread > 0 ? (
          <span className="shrink-0 rounded-full bg-[#D8C7A2] px-2 py-0.5 text-[10px] font-bold text-[#183F32] tabular-nums">
            {totalUnread} new
          </span>
        ) : null}
      </div>

      {/* Filter Bar */}
      <div className="shrink-0 flex items-center gap-1.5 border-b border-[#EFE8D8] bg-[#F7F5EF] px-3 py-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
            filter === 'all'
              ? 'bg-[#183F32] text-[#F7F5EF]'
              : 'bg-white border border-[#E6DFD1] text-[#414B47] hover:bg-[#EFE8D8]/70'
          }`}
        >
          All ({chats.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('open')}
          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
            filter === 'open'
              ? 'bg-[#183F32] text-[#F7F5EF]'
              : 'bg-white border border-[#E6DFD1] text-[#414B47] hover:bg-[#EFE8D8]/70'
          }`}
        >
          Open ({chats.filter((c) => c.status === 'open').length})
        </button>
      </div>

      {/* User Threads Strip */}
      <div className="shrink-0 max-h-44 overflow-y-auto divide-y divide-[#EFE8D8] border-b border-[#E6DFD1] bg-white">
        {visibleChats.length === 0 ? (
          <div className="px-4 py-6 text-center text-xs text-[#65716B]">
            <MessageSquare className="mx-auto mb-1.5 h-5 w-5 text-[#183F32]/40" />
            <p className="font-semibold text-[#1F2623]">No online chats yet</p>
            <p className="mt-0.5 text-[11px]">
              Messages sent from the mobile Chat button appear here live.
            </p>
          </div>
        ) : (
          visibleChats.map((chat) => {
            const active = chat.id === selectedId;
            return (
              <button
                key={chat.id}
                type="button"
                onClick={() => setSelectedId(chat.id)}
                className={`w-full px-3.5 py-2.5 text-left transition-colors flex items-start justify-between gap-2 ${
                  active ? 'bg-[#EFE8D8]/65' : 'hover:bg-[#F7F5EF]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-[#1F2623] truncate">
                      {chat.userName}
                    </span>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.2 text-[9px] font-semibold uppercase ${
                        chat.status === 'open'
                          ? 'bg-emerald-50 text-[#183F32] border border-emerald-200'
                          : 'bg-stone-100 text-[#65716B] border border-stone-200'
                      }`}
                    >
                      {chat.status}
                    </span>
                  </div>
                  <p className="mt-0.5 flex items-center gap-1 text-[10px] text-[#65716B] truncate">
                    <Phone className="h-2.5 w-2.5 shrink-0" />
                    <span dir="ltr">{chat.phoneNumber}</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#414B47] truncate">
                    {chat.lastSender === 'admin' ? 'You: ' : ''}
                    {chat.lastMessage}
                  </p>
                </div>
                <div className="shrink-0 flex flex-col items-end gap-1">
                  <span className="text-[10px] text-[#65716B]">{chat.updatedAtLabel}</span>
                  {chat.unreadByAdmin > 0 ? (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#183F32] text-[#F7F5EF] text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {chat.unreadByAdmin}
                    </span>
                  ) : null}
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Active Conversation Window */}
      {selectedChat ? (
        <div className="flex flex-1 min-h-0 flex-col bg-[#F7F5EF]/70">
          <div className="shrink-0 flex items-center justify-between gap-2 border-b border-[#E6DFD1] bg-white px-3.5 py-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#183F32] truncate">
                {selectedChat.userName}
              </p>
              <p className="text-[10px] text-[#65716B] truncate" dir="ltr">
                {selectedChat.phoneNumber}
                {selectedChat.email ? ` · ${selectedChat.email}` : ''}
              </p>
            </div>
            <button
              type="button"
              disabled={toggling}
              onClick={handleToggleStatus}
              className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-[#E6DFD1] bg-[#F7F5EF] px-2.5 py-1 text-[10px] font-semibold text-[#183F32] hover:bg-[#EFE8D8] disabled:opacity-50"
            >
              {selectedChat.status === 'open' ? (
                <>
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Close</span>
                </>
              ) : (
                <>
                  <RotateCcw className="h-3 w-3" />
                  <span>Reopen</span>
                </>
              )}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-2.5">
            {messages.length === 0 ? (
              <p className="text-center text-[11px] text-[#65716B] py-6">
                No messages in this conversation yet.
              </p>
            ) : (
              messages.map((msg) => {
                const isAdminMsg = msg.senderRole === 'admin';
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isAdminMsg ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed shadow-sm ${
                        isAdminMsg
                          ? 'bg-[#183F32] text-[#F7F5EF] rounded-br-sm'
                          : 'bg-white border border-[#E6DFD1] text-[#1F2623] rounded-bl-sm'
                      }`}
                    >
                      <p
                        className={`text-[10px] font-semibold mb-0.5 ${
                          isAdminMsg ? 'text-[#D8C7A2]' : 'text-[#183F32]'
                        }`}
                      >
                        {isAdminMsg ? 'Support Team' : msg.senderName}
                      </p>
                      <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                      <p
                        className={`mt-1 text-[10px] text-right ${
                          isAdminMsg ? 'text-[#EFE8D8]/70' : 'text-[#65716B]'
                        }`}
                      >
                        {msg.timeLabel}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={handleSendReply}
            className="shrink-0 flex items-end gap-2 border-t border-[#E6DFD1] bg-white p-3"
          >
            <textarea
              rows={2}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSendReply(e as unknown as React.FormEvent);
                }
              }}
              placeholder={`Reply to ${selectedChat.userName}...`}
              maxLength={1000}
              className="flex-1 resize-none rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/60 px-3 py-2 text-xs text-[#1F2623] placeholder:text-[#65716B]/70 focus:border-[#183F32] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !reply.trim()}
              aria-label="Send reply"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#183F32] text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50 transition-colors"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center bg-[#F7F5EF]/50 px-6 text-center text-xs text-[#65716B]">
          Select a user chat above to respond live.
        </div>
      )}
    </aside>
  );
};
