import React, { useEffect, useRef, useState } from 'react';
import { Headset, Phone, Send, User, X } from 'lucide-react';
import { CustomerProfile, Language } from '../types/app';
import {
  markOnlineSupportReadByUser,
  type OnlineSupportChat,
  type OnlineSupportMessage,
  sendUserOnlineSupportMessage,
  subscribeOnlineSupportMessages,
} from '../lib/onlineSupportService';

interface OnlineSupportModalProps {
  open: boolean;
  lang: Language;
  customer: CustomerProfile;
  chat: OnlineSupportChat | null;
  onClose: () => void;
}

export const OnlineSupportModal: React.FC<OnlineSupportModalProps> = ({
  open,
  lang,
  customer,
  chat,
  onClose,
}) => {
  const isUr = lang === 'ur';
  const [userName, setUserName] = useState(customer.fullName || '');
  const [phoneNumber, setPhoneNumber] = useState(
    customer.whatsappNumber || customer.mobileNumber || '',
  );
  const [messageText, setMessageText] = useState('');
  const [messages, setMessages] = useState<OnlineSupportMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [showContactFields, setShowContactFields] = useState(false);
  const [demoMessages, setDemoMessages] = useState<OnlineSupportMessage[]>([]);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setUserName((prev) => prev || chat?.userName || customer.fullName || '');
    setPhoneNumber(
      (prev) =>
        prev ||
        chat?.phoneNumber ||
        customer.whatsappNumber ||
        customer.mobileNumber ||
        '',
    );
    setError('');
  }, [open, chat?.userName, chat?.phoneNumber, customer.fullName, customer.whatsappNumber, customer.mobileNumber]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    if (!open || customer.isDemo || !chat) {
      if (!chat) setMessages([]);
      return;
    }
    const unsub = subscribeOnlineSupportMessages(chat.id, setMessages);
    if (chat.unreadByUser > 0) {
      void markOnlineSupportReadByUser(customer.uid);
    }
    return () => unsub();
  }, [open, customer.isDemo, customer.uid, chat?.id, chat?.unreadByUser]);

  const activeMessages = customer.isDemo ? demoMessages : messages;
  const hasConversation = activeMessages.length > 0;

  useEffect(() => {
    if (!open) return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [open, activeMessages.length]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanName = userName.trim();
    const cleanPhone = phoneNumber.trim();
    const cleanBody = messageText.trim();

    if (cleanName.length < 2) {
      setError(isUr ? 'براہِ کرم اپنا نام درج کریں۔' : 'Please enter your name.');
      return;
    }
    if (cleanPhone.replace(/\D/g, '').length < 6) {
      setError(
        isUr ? 'براہِ کرم درست فون نمبر درج کریں۔' : 'Please enter a valid phone number.',
      );
      return;
    }
    if (!cleanBody) {
      setError(isUr ? 'براہِ کرم اپنا پیغام لکھیں۔' : 'Please enter your message.');
      return;
    }

    if (customer.isDemo) {
      const now = Date.now();
      setDemoMessages((prev) => [
        ...prev,
        {
          id: `demo_${now}`,
          senderRole: 'user',
          senderId: customer.uid,
          senderName: cleanName,
          body: cleanBody,
          createdAtMs: now,
          timeLabel: new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      setMessageText('');
      setShowContactFields(false);
      return;
    }

    setSending(true);
    try {
      await sendUserOnlineSupportMessage({
        uid: customer.uid,
        userName: cleanName,
        phoneNumber: cleanPhone,
        email: customer.email || undefined,
        body: cleanBody,
      });
      setMessageText('');
      setShowContactFields(false);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : isUr
            ? 'پیغام ارسال نہیں ہو سکا۔ دوبارہ کوشش کریں۔'
            : 'Could not send your message. Please try again.',
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-online-support-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[88dvh] h-[82dvh] sm:h-auto sm:min-h-[480px] flex flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-[#E6DFD1] bg-[#F7F5EF] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between bg-[#183F32] px-4 py-3.5 text-[#F7F5EF]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D8C7A2]/20 text-[#D8C7A2]">
              <Headset className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2
                id="mobile-online-support-title"
                className="text-sm font-bold leading-tight truncate"
              >
                {isUr ? 'آن لائن سپورٹ' : 'Online Support'}
              </h2>
              <p className="text-[11px] text-[#EFE8D8]/80 truncate">
                {isUr
                  ? 'ہماری ایڈمن سپورٹ ٹیم سے براہِ راست بات کریں'
                  : 'Chat directly with our Customer Support team'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isUr ? 'بند کریں' : 'Close'}
            className="rounded-lg p-1.5 text-[#EFE8D8]/80 hover:bg-white/10 hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live Conversation Area */}
        {hasConversation ? (
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5 bg-[#F7F5EF]">
            <div className="flex items-center justify-between rounded-xl border border-[#E6DFD1] bg-white px-3 py-2 text-[11px] text-[#414B47]">
              <div className="min-w-0 truncate">
                <span className="font-semibold text-[#183F32]">{userName}</span>
                {phoneNumber ? <span dir="ltr"> · {phoneNumber}</span> : null}
              </div>
              <button
                type="button"
                onClick={() => setShowContactFields((prev) => !prev)}
                className="shrink-0 font-semibold text-[#183F32] hover:underline ms-2"
              >
                {showContactFields
                  ? isUr
                    ? 'چھپائیں'
                    : 'Hide'
                  : isUr
                    ? 'تفصیل بدلیں'
                    : 'Edit Info'}
              </button>
            </div>

            {activeMessages.map((msg) => {
              const isUser = msg.senderRole === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-sm ${
                      isUser
                        ? 'bg-[#183F32] text-[#F7F5EF] rounded-br-sm'
                        : 'bg-white border border-[#E6DFD1] text-[#1F2623] rounded-bl-sm'
                    }`}
                  >
                    <p
                      className={`text-[10px] font-semibold mb-0.5 ${
                        isUser ? 'text-[#D8C7A2]' : 'text-[#183F32]'
                      }`}
                    >
                      {isUser
                        ? msg.senderName
                        : isUr
                          ? 'ایڈمن سپورٹ'
                          : msg.senderName || 'Admin Support'}
                    </p>
                    <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                    <p
                      className={`mt-1 text-[10px] text-end ${
                        isUser ? 'text-[#EFE8D8]/70' : 'text-[#65716B]'
                      }`}
                    >
                      {msg.timeLabel}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>
        ) : null}

        {/* Form / Composer */}
        <form
          onSubmit={handleSubmit}
          className={`flex flex-col ${hasConversation ? 'shrink-0 border-t border-[#E6DFD1] bg-white p-3.5' : 'flex-1 overflow-y-auto p-4 bg-white'}`}
          noValidate
        >
          <div className="space-y-3 flex-1">
            {(!hasConversation || showContactFields) && (
              <>
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#183F32]">
                    <User className="h-3.5 w-3.5" />
                    <span>{isUr ? 'صارف کا نام *' : 'User Name *'}</span>
                  </label>
                  <input
                    type="text"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    placeholder={isUr ? 'اپنا پورا نام درج کریں' : 'Enter your full name'}
                    maxLength={80}
                    className="h-10 w-full rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/60 px-3 text-xs text-[#1F2623] placeholder:text-[#65716B]/70 focus:border-[#183F32] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#183F32]">
                    <Phone className="h-3.5 w-3.5" />
                    <span>{isUr ? 'فون نمبر *' : 'Phone No *'}</span>
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+92 300 0000000"
                    maxLength={32}
                    className="h-10 w-full rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/60 px-3 text-xs text-[#1F2623] placeholder:text-[#65716B]/70 focus:border-[#183F32] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
              </>
            )}

            <div>
              {!hasConversation && (
                <label className="mb-1 block text-xs font-semibold text-[#183F32]">
                  {isUr ? 'پیغام *' : 'Message *'}
                </label>
              )}
              {hasConversation ? (
                <div className="flex items-end gap-2">
                  <textarea
                    rows={2}
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSubmit(e as unknown as React.FormEvent);
                      }
                    }}
                    placeholder={
                      isUr ? 'اپنا پیغام لکھیں...' : 'Type your message to Support...'
                    }
                    maxLength={1000}
                    className="flex-1 resize-none rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/60 px-3 py-2 text-xs text-[#1F2623] placeholder:text-[#65716B]/70 focus:border-[#183F32] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !messageText.trim()}
                    aria-label={isUr ? 'بھیجیں' : 'Send'}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#183F32] text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50 transition-colors"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <textarea
                  rows={4}
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder={
                    isUr
                      ? 'اپنا سوال یا مدد کی درخواست یہاں لکھیں...'
                      : 'Write your message for our Online Support team...'
                  }
                  maxLength={1000}
                  className="w-full resize-none rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/60 px-3 py-2.5 text-xs text-[#1F2623] placeholder:text-[#65716B]/70 focus:border-[#183F32] focus:bg-white focus:outline-none"
                  required
                />
              )}
            </div>

            {error && (
              <p className="rounded-lg border border-[#9E2A2B]/20 bg-[#9E2A2B]/5 px-3 py-2 text-xs text-[#9E2A2B]">
                {error}
              </p>
            )}
          </div>

          {!hasConversation && (
            <div className="pt-4 mt-auto flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={sending}
                className="h-10 rounded-xl border border-[#E6DFD1] bg-white px-4 text-xs font-semibold text-[#414B47] hover:bg-[#EFE8D8]/60 disabled:opacity-50"
              >
                {isUr ? 'منسوخ کریں' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={sending}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#183F32] px-5 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                <span>
                  {sending
                    ? isUr
                      ? 'بھیجا جا رہا ہے...'
                      : 'Sending...'
                    : isUr
                      ? 'پیغام بھیجیں'
                      : 'Send Message'}
                </span>
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
