import React, { useEffect, useRef, useState } from 'react';
import { FIELD_CLASS, LABEL_CLASS, TEXTAREA_CLASS } from '../lib/formStyles';
import {
  AlertTriangle,
  Bell,
  Camera,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Flag,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageSquare,
  Mic,
  Paperclip,
  Phone,
  Play,
  Send,
  Settings as SettingsIcon,
  ShieldCheck,
  Square,
  Trash2,
  User,
} from 'lucide-react';
import {
  AppNotification,
  BookingRecord,
  ConversationThread,
  CustomerProfile,
  GraveRecord,
  Language,
  ScreenRoute,
  SupportCategory,
  UserSettings,
} from '../types/app';
import { VERIFIED_CARETAKERS } from '../data/catalog';
import { t } from '../data/i18n';
import { SafeImage } from '../components/BrandEmblem';
import {
  requestAccountDeletion,
  requestWhatsAppDispatchStatus,
} from '../lib/apiClient';

interface CommunicationAndProfileProps {
  route: ScreenRoute;
  lang: Language;
  customer: CustomerProfile;
  graves: GraveRecord[];
  bookings: BookingRecord[];
  conversations: ConversationThread[];
  notifications: AppNotification[];
  settings: UserSettings;
  onNavigate: (route: ScreenRoute) => void;
  onSetLanguage: (lang: Language) => void;
  onSendMessage: (
    conversationId: string,
    payload: {
      messageType: 'text' | 'voice' | 'image';
      text: string;
      voiceDurationSec?: number;
      attachmentName?: string;
      attachmentPreviewUrl?: string;
    },
  ) => Promise<void>;
  onReportMessage: (conversationId: string, messageId: string, reason: string) => void;
  onMarkConversationRead?: (conversationId: string) => void;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  onUpdateProfile: (
    updates: Partial<
      Pick<
        CustomerProfile,
        'fullName' | 'mobileNumber' | 'whatsappNumber' | 'countryOfResidence' | 'photoURL'
      >
    >,
  ) => Promise<void>;
  onResetPassword: (email: string) => Promise<string>;
  onSubmitSupportTicket: (ticket: {
    subject: string;
    category: SupportCategory;
    bookingRef?: string;
    message: string;
  }) => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

const SUPPORT_FAQS = [
  {
    qEn: 'How long does grave verification take in Karachi?',
    qUr: 'کراچی میں قبر کی تصدیق میں کتنا وقت لگتا ہے؟',
    aEn: 'Most Karachi grave registrations with an allotment certificate or burial slip are verified within 24 to 48 hours after our cemetery desk confirms plot details.',
    aUr: 'سرٹیفکیٹ یا تدفین کی رسید کے ساتھ زیادہ تر قبروں کی تصدیق 24 سے 48 گھنٹوں میں مکمل ہو جاتی ہے۔',
  },
  {
    qEn: 'Who can view my grave certificates and before-and-after photos?',
    qUr: 'میری قبر کے سرٹیفکیٹ اور تصاویر کون دیکھ سکتا ہے؟',
    aEn: 'Only your authenticated customer account (and the assigned caretaker during the visit) can access private documents and media. No permanent public URLs are ever created.',
    aUr: 'صرف آپ کا ذاتی اکاؤنٹ (اور وزٹ کے دوران متعین نگہبان) ان دستاویزات اور تصاویر تک رسائی حاصل کر سکتا ہے۔ کوئی عوامی لنک نہیں بنایا جاتا۔',
  },
  {
    qEn: 'Can I cancel or reschedule a visiting session booking?',
    qUr: 'کیا میں وزٹنگ سیشن کی بکنگ منسوخ یا تبدیل کر سکتا ہوں؟',
    aEn: 'Yes. Bookings may be rescheduled or cancelled free of charge up to 24 hours before the visiting session from the Visit Tracking screen.',
    aUr: 'جی ہاں، وزٹنگ سیشن سے 24 گھنٹے قبل تک آپ وزٹ ٹریکنگ اسکرین سے وقت تبدیل یا بکنگ منسوخ کر سکتے ہیں۔',
  },
  {
    qEn: 'What happens to my invoices if I request account deletion?',
    qUr: 'اکاؤنٹ حذف کرنے کی درخواست پر میری انوائسز کا کیا ہوگا؟',
    aEn: 'Your personal contact profile is scheduled for removal, while completed payment transactions and tax invoices are legally retained in anonymized archival form to meet accounting regulations.',
    aUr: 'آپ کی ذاتی رابطہ معلومات حذف کر دی جائیں گی، جبکہ قانونی مالیاتی تقاضوں کے تحت مکمل ادائیگیوں اور انوائسز کا ریکارڈ محفوظ رکھا جاتا ہے۔',
  },
];

export function CommunicationAndProfileScreens({
  route,
  lang,
  customer,
  graves,
  bookings,
  conversations,
  notifications,
  settings,
  onNavigate,
  onSetLanguage,
  onSendMessage,
  onReportMessage,
  onMarkConversationRead,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onUpdateSettings,
  onUpdateProfile,
  onResetPassword,
  onSubmitSupportTicket,
  onGoogleSignIn,
  onSignOut,
}: CommunicationAndProfileProps) {
  const isRtl = lang === 'ur';
  const Chevron = isRtl ? ChevronLeft : ChevronRight;

  // Chat state (Prompt 11)
  const [activeConvId, setActiveConvId] = useState<string>(conversations[0]?.id || '');
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [visibleCount, setVisibleCount] = useState(3);
  const [recordingVoice, setRecordingVoice] = useState(false);
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const [chatAttachError, setChatAttachError] = useState<string | null>(null);
  const [reportingMsgId, setReportingMsgId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const chatFileInputRef = useRef<HTMLInputElement | null>(null);

  // Notifications filter (Prompt 12)
  const [notifFilter, setNotifFilter] = useState<'all' | 'push' | 'whatsapp'>('all');

  // Settings & Profile state (Prompt 14)
  const [editingProfile, setEditingProfile] = useState(false);
  const [editFullName, setEditFullName] = useState(customer.fullName);
  const [editMobile, setEditMobile] = useState(customer.mobileNumber);
  const [editWhatsapp, setEditWhatsapp] = useState(customer.whatsappNumber);
  const [editCountry, setEditCountry] = useState(customer.countryOfResidence);
  const [profileSaveMsg, setProfileSaveMsg] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [passwordResetMsg, setPasswordResetMsg] = useState<string | null>(null);
  const [whatsappTestMsg, setWhatsappTestMsg] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState('');
  const [deleteResult, setDeleteResult] = useState<string | null>(null);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  // Support state (Prompt 14)
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [supportSubject, setSupportSubject] = useState('');
  const [supportCategory, setSupportCategory] = useState<SupportCategory>('booking');
  const [supportBookingRef, setSupportBookingRef] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportSent, setSupportSent] = useState(false);
  const [supportError, setSupportError] = useState<string | null>(null);
  const [submittingSupport, setSubmittingSupport] = useState(false);

  // Legal tab
  const [legalTab, setLegalTab] = useState<'privacy' | 'terms'>(
    route.name === 'legal' ? route.tab : 'privacy',
  );

  // Sync profile form fields when customer changes
  useEffect(() => {
    setEditFullName(customer.fullName);
    setEditMobile(customer.mobileNumber);
    setEditWhatsapp(customer.whatsappNumber);
    setEditCountry(customer.countryOfResidence);
  }, [customer]);

  // Sync legal tab & active chat conversation when route changes, and clear unread badge
  useEffect(() => {
    if (route.name === 'legal') {
      setLegalTab(route.tab);
    }
    if (route.name === 'chat') {
      const targetId = route.conversationId || conversations[0]?.id || '';
      if (targetId) {
        setActiveConvId(targetId);
        onMarkConversationRead?.(targetId);
      }
    }
  }, [route, conversations, onMarkConversationRead]);

  // Sync voice recording timer
  useEffect(() => {
    if (!recordingVoice) return;
    const id = window.setInterval(() => setVoiceSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [recordingVoice]);

  // 25. CARETAKER DETAILS SCREEN
  if (route.name === 'caretaker_details') {
    const caretaker =
      VERIFIED_CARETAKERS.find((c) => c.id === route.caretakerId) ?? VERIFIED_CARETAKERS[0];

    return (
      <div className="max-w-2xl space-y-4 animate-gentle-reveal">
        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-3.5">
            <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#EFE8D8] border border-[#D8C7A2] shrink-0">
              <SafeImage
                src={caretaker.photoUrl}
                alt={caretaker.fullName}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-0.5 min-w-0">
              <p dir="ltr" className="text-[11px] font-mono text-[#65716B] text-start">
                {caretaker.caretakerCode} · {lang === 'en' ? 'CNIC Verified' : 'شناختی کارڈ تصدیق شدہ'}
              </p>
              <h2 className="text-[15px] font-semibold text-[#183F32] truncate">
                {lang === 'en' ? caretaker.fullName : caretaker.fullNameUr}
              </h2>
              <p className="text-xs text-[#65716B]">
                {caretaker.city}, Pakistan · {lang === 'en' ? 'Verified since' : 'تصدیق شدہ از'}{' '}
                {caretaker.verifiedSince}
              </p>
            </div>
          </div>

          <p className="text-xs text-[#414B47] leading-relaxed">
            {lang === 'en' ? caretaker.bioEn : caretaker.bioUr}
          </p>

          <div className="rounded-lg bg-[#F7F5EF] px-3 py-2 text-[11px] text-[#414B47] flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-[#183F32] shrink-0" />
            <span>
              {lang === 'en'
                ? 'Personal phone numbers are kept private. Use secure in-app Caretaker Chat for visit instructions.'
                : 'ذاتی فون نمبر خفیہ رکھے جاتے ہیں۔ ہدایات کے لیے ایپ میں محفوظ چیٹ استعمال کریں۔'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-[#EFE8D8] text-center">
            <div className="p-2.5 rounded-xl bg-[#F7F5EF]">
              <p className="text-[15px] font-semibold text-[#183F32] tabular-nums">
                {caretaker.completedVisits}
              </p>
              <p className="text-[11px] text-[#65716B]">
                {lang === 'en' ? 'Visits Completed' : 'مکمل وزٹس'}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#F7F5EF]">
              <p className="text-[15px] font-semibold text-[#183F32] tabular-nums">
                {caretaker.yearsExperience} yrs
              </p>
              <p className="text-[11px] text-[#65716B]">
                {lang === 'en' ? 'Experience' : 'تجربہ'}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#F7F5EF]">
              <p className="text-xs font-semibold text-[#183F32] mt-1">
                {caretaker.languages.join(', ')}
              </p>
              <p className="text-[11px] text-[#65716B] mt-0.5">
                {lang === 'en' ? 'Languages' : 'زبانیں'}
              </p>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#EFE8D8]">
            <h3 className="text-xs font-semibold text-[#183F32]">
              {lang === 'en' ? 'Assigned Karachi Cemeteries' : 'متعین کراچی قبرستان'}
            </h3>
            <ul className="space-y-1.5 text-xs text-[#414B47]">
              {caretaker.assignedCemeteries.map((c) => (
                <li key={c} className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[#183F32] shrink-0" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={() => onNavigate({ name: 'chat' })}
            className="w-full h-11 rounded-xl bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23]"
          >
            {t(lang, 'messageCaretaker')}
          </button>
        </div>
      </div>
    );
  }

  // 26. CUSTOMER-CARETAKER CHAT SCREEN (Prompt 11 — Text, Voice, Image, Delivered/Read, Report, Pagination)
  if (route.name === 'chat') {
    const activeConv =
      conversations.find((c) => c.id === activeConvId) ?? conversations[0];

    const handleSendText = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!activeConv || !chatInput.trim() || sendingChat) return;
      setSendingChat(true);
      try {
        await onSendMessage(activeConv.id, {
          messageType: 'text',
          text: chatInput.trim(),
        });
        setChatInput('');
      } finally {
        setSendingChat(false);
      }
    };

    const handleToggleVoice = async () => {
      if (!activeConv) return;
      if (!recordingVoice) {
        setVoiceSeconds(0);
        setRecordingVoice(true);
      } else {
        setRecordingVoice(false);
        const dur = Math.max(2, voiceSeconds);
        setSendingChat(true);
        try {
          await onSendMessage(activeConv.id, {
            messageType: 'voice',
            text:
              lang === 'en'
                ? `Voice message (0:${String(dur).padStart(2, '0')})`
                : `وائس پیغام (0:${String(dur).padStart(2, '0')})`,
            voiceDurationSec: dur,
          });
        } finally {
          setSendingChat(false);
          setVoiceSeconds(0);
        }
      }
    };

    const handleAttachImage = async (files: FileList | null) => {
      if (!files || !files[0] || !activeConv) return;
      const f = files[0];
      setChatAttachError(null);
      if (!['image/jpeg', 'image/png'].includes(f.type)) {
        setChatAttachError(
          lang === 'en'
            ? 'Only JPG or PNG images are permitted in caretaker chat.'
            : 'صرف JPG یا PNG تصاویر منسلک کی جا سکتی ہیں۔',
        );
        return;
      }
      if (f.size > 5 * 1024 * 1024) {
        setChatAttachError(
          lang === 'en' ? 'Image must be 5 MB or smaller.' : 'تصویر کا سائز 5 ایم بی سے کم ہونا چاہیے۔',
        );
        return;
      }
      const previewUrl = URL.createObjectURL(f);
      setSendingChat(true);
      try {
        await onSendMessage(activeConv.id, {
          messageType: 'image',
          text: lang === 'en' ? `Shared photo: ${f.name}` : `تصویر شیئر کی گئی: ${f.name}`,
          attachmentName: f.name,
          attachmentPreviewUrl: previewUrl,
        });
      } finally {
        setSendingChat(false);
      }
    };

    const totalMessages = activeConv?.messages.length || 0;
    const shownMessages = activeConv
      ? activeConv.messages.slice(Math.max(0, totalMessages - visibleCount))
      : [];
    const hasEarlier = totalMessages > visibleCount;

    return (
      <div className="max-w-3xl space-y-4 animate-gentle-reveal">
        {!activeConv ? (
          /* Graceful alternative when caretaker has not yet been assigned */
          <div className="bg-white rounded-xl border border-[#E6DFD1] p-6 text-center space-y-3">
            <MessageSquare className="w-7 h-7 text-[#183F32] mx-auto" />
            <h2 className="text-[15px] font-semibold text-[#183F32]">
              {lang === 'en'
                ? 'Awaiting Caretaker Assignment'
                : 'نگہبان کی تقرری کا انتظار ہے'}
            </h2>
            <p className="text-xs text-[#414B47] max-w-md mx-auto leading-relaxed">
              {lang === 'en'
                ? 'For your privacy and safety, direct caretaker messaging opens automatically once a verified local caretaker is assigned to your booking. Need immediate assistance? Reach our Karachi Support Desk anytime.'
                : 'آپ کی رازداری کے لیے، براہِ راست چیٹ اس وقت کھلتی ہے جب آپ کی بکنگ کے لیے مقامی نگہبان مقرر ہو جائے۔ فوری مدد کے لیے ہماری سپورٹ ٹیم سے رابطہ کریں۔'}
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate({ name: 'help_support' })}
                className="h-9 px-4 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold"
              >
                {t(lang, 'contactSupport')}
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'visiting_sessions' })}
                className="h-9 px-4 rounded-lg border border-[#D8C7A2] text-[#183F32] text-xs font-semibold"
              >
                {t(lang, 'bookAService')}
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-[#E6DFD1] overflow-hidden flex flex-col min-h-[540px]">
            {/* Conversation Header with Booking ID, Grave ID, Caretaker Profile & Contact Support */}
            <div className="px-4 py-3 border-b border-[#EFE8D8] bg-[#F7F5EF]/70 flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() =>
                  onNavigate({
                    name: 'caretaker_details',
                    caretakerId: activeConv.caretakerId,
                  })
                }
                className="flex items-center gap-2.5 text-start min-w-0"
              >
                <div className="w-9 h-9 rounded-full bg-[#183F32] text-[#F7F5EF] flex items-center justify-center text-xs font-semibold shrink-0">
                  {activeConv.caretakerName
                    .split(' ')
                    .map((p) => p[0])
                    .slice(0, 2)
                    .join('')}
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[#183F32] truncate hover:underline">
                    {activeConv.caretakerName}
                  </p>
                  <p className="text-[11px] text-[#65716B] truncate">
                    <span dir="ltr" className="font-mono">
                      {activeConv.bookingRef}
                    </span>
                    {activeConv.graveCode && (
                      <>
                        {' · '}
                        <span dir="ltr" className="font-mono">
                          {activeConv.graveCode}
                        </span>
                      </>
                    )}
                    {' · '}
                    {activeConv.graveLabel}
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({
                      name: 'caretaker_details',
                      caretakerId: activeConv.caretakerId,
                    })
                  }
                  className="h-8 px-2.5 rounded-lg border border-[#D8C7A2] bg-white text-[#183F32] text-[11px] font-semibold"
                >
                  {lang === 'en' ? 'Profile' : 'پروفائل'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'help_support' })}
                  className="h-8 px-2.5 rounded-lg border border-[#E6DFD1] bg-white text-[#414B47] text-[11px] font-semibold inline-flex items-center gap-1"
                >
                  <HelpCircle className="w-3 h-3" />
                  <span>{lang === 'en' ? 'Support' : 'سپورٹ'}</span>
                </button>
              </div>
            </div>

            {/* Access-Control Privacy Bar */}
            <div className="px-4 py-1.5 bg-[#EFE8D8]/60 border-b border-[#E6DFD1] text-[11px] text-[#414B47] flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 truncate">
                <Lock className="w-3 h-3 text-[#183F32] shrink-0" />
                {lang === 'en'
                  ? 'Scoped to your assigned caretaker only · Personal phone numbers protected'
                  : 'صرف آپ کے متعین نگہبان کے ساتھ محفوظ چیٹ · ذاتی نمبر خفیہ'}
              </span>
              {activeConv.caretakerCode && (
                <span dir="ltr" className="font-mono text-[#65716B] shrink-0">
                  {activeConv.caretakerCode}
                </span>
              )}
            </div>

            {/* Messages Thread with Pagination */}
            <div className="flex-1 p-4 space-y-3 overflow-y-auto bg-[#F7F5EF]/35">
              {hasEarlier && (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((c) => c + 10)}
                    className="px-3 py-1 rounded-lg bg-white border border-[#E6DFD1] text-[11px] font-semibold text-[#183F32] hover:bg-[#EFE8D8]/60"
                  >
                    {t(lang, 'loadEarlierMessages')} ({totalMessages - visibleCount})
                  </button>
                </div>
              )}

              {shownMessages.map((msg) => {
                const isCustomer = msg.senderRole === 'customer';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isCustomer ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed space-y-1.5 ${
                        isCustomer
                          ? 'bg-[#183F32] text-[#F7F5EF]'
                          : 'bg-white border border-[#E6DFD1] text-[#1F2623]'
                      }`}
                    >
                      {msg.messageType === 'voice' ? (
                        <div className="flex items-center gap-2.5 min-w-[180px]">
                          <button
                            type="button"
                            onClick={() =>
                              setPlayingVoiceId((cur) => (cur === msg.id ? null : msg.id))
                            }
                            aria-label="Play voice message"
                            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                              isCustomer
                                ? 'bg-[#D8C7A2] text-[#183F32]'
                                : 'bg-[#183F32] text-[#F7F5EF]'
                            }`}
                          >
                            {playingVoiceId === msg.id ? (
                              <Square className="w-3 h-3" />
                            ) : (
                              <Play className="w-3 h-3 ms-0.5" />
                            )}
                          </button>
                          <div className="flex-1 space-y-1">
                            <div className="h-1.5 rounded-full bg-current/25 overflow-hidden">
                              <div
                                className={`h-full bg-current transition-all ${
                                  playingVoiceId === msg.id ? 'w-3/4' : 'w-1/3'
                                }`}
                              />
                            </div>
                            <p className="text-[11px] opacity-85">{msg.text}</p>
                          </div>
                        </div>
                      ) : msg.messageType === 'image' ? (
                        <div className="space-y-1.5">
                          {msg.attachmentPreviewUrl && (
                            <img
                              src={msg.attachmentPreviewUrl}
                              alt={msg.attachmentName || 'Shared attachment'}
                              className="rounded-lg max-h-44 object-cover border border-white/20"
                            />
                          )}
                          <p className="inline-flex items-center gap-1.5 text-[11px]">
                            <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>{msg.text}</span>
                          </p>
                        </div>
                      ) : (
                        <p>{msg.text}</p>
                      )}

                      {msg.reported && (
                        <p className="text-[10px] text-[#9E2A2B] font-semibold">
                          {lang === 'en'
                            ? 'Reported to Karachi Support Desk'
                            : 'سپورٹ ٹیم کو رپورٹ کر دیا گیا'}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 mt-1 px-1 text-[10px] text-[#65716B]">
                      <span>{msg.createdAt}</span>
                      {isCustomer && (
                        <span
                          className={`inline-flex items-center gap-0.5 ${
                            msg.deliveryStatus === 'read' ? 'text-[#183F32]' : 'text-[#65716B]'
                          }`}
                          title={msg.deliveryStatus || 'delivered'}
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          <span>
                            {msg.deliveryStatus === 'read'
                              ? lang === 'en'
                                ? 'Read'
                                : 'پڑھا گیا'
                              : lang === 'en'
                                ? 'Delivered'
                                : 'پہنچ گیا'}
                          </span>
                        </span>
                      )}
                      {!isCustomer && !msg.reported && (
                        <button
                          type="button"
                          onClick={() => {
                            setReportingMsgId(msg.id);
                            setReportReason('');
                          }}
                          className="inline-flex items-center gap-0.5 text-[#65716B] hover:text-[#9E2A2B]"
                        >
                          <Flag className="w-2.5 h-2.5" />
                          <span>{lang === 'en' ? 'Report' : 'رپورٹ'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Inline Report Message Confirmation */}
              {reportingMsgId && (
                <div className="rounded-xl bg-white border border-[#9E2A2B]/30 p-3 space-y-2 text-xs">
                  <p className="font-semibold text-[#9E2A2B]">{t(lang, 'reportMessage')}</p>
                  <input
                    type="text"
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder={
                      lang === 'en'
                        ? 'Briefly describe the concern for Support review'
                        : 'سپورٹ ٹیم کے لیے مسئلہ بیان کریں'
                    }
                    className={FIELD_CLASS}
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onReportMessage(
                          activeConv.id,
                          reportingMsgId,
                          reportReason || 'Flagged by customer',
                        );
                        setReportingMsgId(null);
                      }}
                      className="h-8 px-3 rounded-lg bg-[#9E2A2B] text-white text-[11px] font-semibold"
                    >
                      {lang === 'en' ? 'Submit Report' : 'رپورٹ جمع کریں'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportingMsgId(null)}
                      className="h-8 px-3 rounded-lg border border-[#E6DFD1] text-[11px] font-semibold text-[#414B47]"
                    >
                      {lang === 'en' ? 'Cancel' : 'منسوخ'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {chatAttachError && (
              <div className="px-4 py-1.5 bg-[#FBF2F2] text-[11px] text-[#9E2A2B]">
                {chatAttachError}
              </div>
            )}

            {/* Composer: Attachment + Voice Note + Text Input + Send */}
            <form
              onSubmit={handleSendText}
              className="p-2.5 border-t border-[#EFE8D8] bg-white flex items-center gap-1.5"
            >
              <input
                ref={chatFileInputRef}
                type="file"
                accept="image/jpeg,image/png"
                onChange={(e) => {
                  handleAttachImage(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => chatFileInputRef.current?.click()}
                aria-label={t(lang, 'attachPhoto')}
                title={t(lang, 'attachPhoto')}
                className="w-9 h-9 rounded-lg border border-[#E6DFD1] text-[#183F32] flex items-center justify-center hover:bg-[#F7F5EF] shrink-0"
              >
                <Paperclip className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleToggleVoice}
                aria-label={t(lang, 'voiceNote')}
                title={t(lang, 'voiceNote')}
                className={`h-9 px-2.5 rounded-lg border flex items-center justify-center gap-1 text-xs font-semibold shrink-0 transition-colors ${
                  recordingVoice
                    ? 'bg-[#9E2A2B] border-[#9E2A2B] text-white'
                    : 'border-[#E6DFD1] text-[#183F32] hover:bg-[#F7F5EF]'
                }`}
              >
                {recordingVoice ? (
                  <>
                    <Square className="w-3.5 h-3.5" />
                    <span dir="ltr" className="tabular-nums text-[11px]">
                      0:{String(voiceSeconds).padStart(2, '0')}
                    </span>
                  </>
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={
                  lang === 'en'
                    ? 'Message your assigned caretaker…'
                    : 'متعین نگہبان کو پیغام لکھیں…'
                }
                className={`${FIELD_CLASS} flex-1`}
              />
              <button
                type="submit"
                disabled={sendingChat || !chatInput.trim()}
                aria-label="Send message"
                className="w-9 h-9 rounded-lg bg-[#183F32] text-[#F7F5EF] flex items-center justify-center hover:bg-[#112D23] disabled:opacity-45 shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </div>
    );
  }

  // 27. NOTIFICATIONS SCREEN (Prompt 12 — Push FCM & WhatsApp Business History)
  if (route.name === 'notifications') {
    const filteredNotifs =
      notifFilter === 'all'
        ? notifications
        : notifications.filter((n) => n.channel === notifFilter);

    return (
      <div className="max-w-3xl space-y-4 animate-gentle-reveal">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-[#183F32]">
              {t(lang, 'notifications')}
            </h2>
            <p className="text-xs text-[#414B47]">
              {lang === 'en'
                ? 'Firebase Cloud Messaging push alerts and WhatsApp Business template updates.'
                : 'پش نوٹیفکیشنز اور واٹس ایپ بزنس اپ ڈیٹس کا مکمل ریکارڈ۔'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate({ name: 'settings' })}
              className="text-xs font-semibold text-[#414B47] hover:text-[#183F32]"
            >
              {lang === 'en' ? 'Preferences' : 'ترتیبات'}
            </button>
            <button
              type="button"
              onClick={onMarkAllNotificationsRead}
              className="text-xs font-semibold text-[#183F32] hover:underline"
            >
              {lang === 'en' ? 'Mark all read' : 'سب پڑھے ہوئے نشان زد کریں'}
            </button>
          </div>
        </div>

        {/* Channel Filter */}
        <div className="inline-flex items-center gap-1 p-1 bg-[#EFE8D8] rounded-xl text-xs font-semibold">
          {(
            [
              { id: 'all', en: 'All', ur: 'تمام' },
              { id: 'push', en: 'FCM Push', ur: 'پش اطلاعات' },
              { id: 'whatsapp', en: 'WhatsApp', ur: 'واٹس ایپ' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setNotifFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg ${
                notifFilter === tab.id ? 'bg-white text-[#183F32] shadow-sm' : 'text-[#414B47]'
              }`}
            >
              {lang === 'en' ? tab.en : tab.ur}
            </button>
          ))}
        </div>

        <div className="space-y-2.5">
          {filteredNotifs.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#E6DFD1] p-6 text-center text-xs text-[#65716B]">
              {lang === 'en'
                ? 'No notifications in this channel yet.'
                : 'اس چینل میں فی الحال کوئی اطلاع نہیں ہے۔'}
            </div>
          ) : (
            filteredNotifs.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  onMarkNotificationRead(n.id);
                  if (n.targetRoute) onNavigate(n.targetRoute);
                }}
                className={`w-full text-start p-4 rounded-xl border transition-colors ${
                  n.read
                    ? 'bg-white border-[#E6DFD1]'
                    : 'bg-[#183F32]/5 border-[#183F32]/30'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[13px] font-semibold text-[#1F2623]">
                    {lang === 'en' ? n.titleEn : n.titleUr}
                  </p>
                  <span className="text-[11px] text-[#65716B] shrink-0">
                    {lang === 'en' ? n.timeLabelEn : n.timeLabelUr}
                  </span>
                </div>
                <p className="text-xs text-[#414B47] mt-1 leading-relaxed">
                  {settings.privacyHideCemeteryInPreviews
                    ? lang === 'en'
                      ? 'Private family visit update — tap to open securely.'
                      : 'نجی خاندانی وزٹ اپ ڈیٹ — تفصیل دیکھنے کے لیے کھولیں۔'
                    : lang === 'en'
                      ? n.bodyEn
                      : n.bodyUr}
                </p>
                {n.deliveryNoteEn && (
                  <p className="text-[11px] text-[#65716B] mt-1.5">
                    {lang === 'en' ? n.deliveryNoteEn : n.deliveryNoteUr}
                  </p>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    );
  }

  // 31. CUSTOMER PROFILE SCREEN (Prompt 14)
  if (route.name === 'profile') {
    const initials = customer.fullName
      .split(' ')
      .map((p) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();

    const handleAvatarUpload = async (files: FileList | null) => {
      setAvatarError(null);
      if (!files || !files[0]) return;
      const f = files[0];
      if (!['image/jpeg', 'image/png'].includes(f.type)) {
        setAvatarError(
          lang === 'en'
            ? 'Please choose a JPG or PNG profile image.'
            : 'براہِ کرم صرف JPG یا PNG تصویر منتخب کریں۔',
        );
        return;
      }
      if (f.size > 3 * 1024 * 1024) {
        setAvatarError(
          lang === 'en'
            ? 'Profile photo must be 3 MB or smaller.'
            : 'پروفائل تصویر 3 ایم بی سے کم ہونی چاہیے۔',
        );
        return;
      }
      const url = URL.createObjectURL(f);
      await onUpdateProfile({ photoURL: url });
    };

    const menuItems: {
      label: string;
      sub: string;
      Icon: React.ComponentType<{ className?: string }>;
      target: ScreenRoute;
    }[] = [
      {
        label: lang === 'en' ? 'My Beloved Grave' : 'میرے پیاروں کی قبر',
        sub:
          lang === 'en'
            ? `${graves.length} registered record(s)`
            : `${graves.length} رجسٹرڈ قبریں`,
        Icon: MapPin,
        target: { name: 'my_graves' },
      },
      {
        label: t(lang, 'settings'),
        sub:
          lang === 'en'
            ? 'Edit profile, password, notifications, WhatsApp consent & security'
            : 'پروفائل، پاس ورڈ، اطلاعات، واٹس ایپ اور سیکیورٹی',
        Icon: SettingsIcon,
        target: { name: 'settings' },
      },
      {
        label: t(lang, 'language'),
        sub: lang === 'en' ? 'English / اردو (RTL)' : 'اردو / English',
        Icon: Globe,
        target: { name: 'language_selection' },
      },
      {
        label: t(lang, 'notifications'),
        sub:
          lang === 'en'
            ? 'Push & WhatsApp alert history'
            : 'پش اور واٹس ایپ اطلاعات',
        Icon: Bell,
        target: { name: 'notifications' },
      },
      {
        label: t(lang, 'contactSupport'),
        sub:
          lang === 'en'
            ? 'FAQs, booking & payment complaints, media support'
            : 'عمومی سوالات، شکایات اور کراچی سپورٹ ڈیسک',
        Icon: HelpCircle,
        target: { name: 'help_support' },
      },
      {
        label: t(lang, 'privacyTerms'),
        sub: lang === 'en' ? 'Confidentiality & legal retention policy' : 'پرائیویسی اور شرائط',
        Icon: Lock,
        target: { name: 'legal', tab: 'privacy' },
      },
    ];

    return (
      <div className="max-w-2xl space-y-5 animate-gentle-reveal">
        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-3.5">
            <div className="relative shrink-0">
              {customer.photoURL ? (
                <img
                  src={customer.photoURL}
                  alt={customer.fullName}
                  className="w-12 h-12 rounded-xl object-cover border border-[#D8C7A2]"
                />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-[#183F32] text-[#F7F5EF] font-display text-base font-semibold flex items-center justify-center">
                  {initials || 'GC'}
                </div>
              )}
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png"
                onChange={(e) => {
                  handleAvatarUpload(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                aria-label="Update profile picture"
                className="absolute -bottom-1 -end-1 w-5 h-5 rounded-full bg-[#D8C7A2] text-[#183F32] flex items-center justify-center shadow"
              >
                <Camera className="w-3 h-3" />
              </button>
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-[15px] font-semibold text-[#1F2623] truncate">
                {customer.fullName}
              </h2>
              <p dir="ltr" className="text-xs text-[#65716B] truncate text-start">
                {customer.email}
              </p>
              <p className="text-[11px] text-[#414B47] mt-0.5">
                {customer.countryOfResidence} ·{' '}
                <span className="font-semibold text-[#183F32]">
                  {customer.isDemo ? t(lang, 'demoNotice') : t(lang, 'liveCloud')}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'settings' })}
              className="h-8 px-3 rounded-lg border border-[#D8C7A2] text-[#183F32] text-[11px] font-semibold shrink-0"
            >
              {t(lang, 'editProfile')}
            </button>
          </div>

          {avatarError && (
            <p className="text-xs text-[#9E2A2B] bg-[#FBF2F2] border border-[#9E2A2B]/20 rounded-lg px-3 py-2">
              {avatarError}
            </p>
          )}

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#EFE8D8] text-xs">
            <div>
              <dt className="text-[#65716B]">{t(lang, 'mobileLabel')}</dt>
              <dd dir="ltr" className="font-semibold text-[#1F2623] mt-0.5 text-start">
                {customer.countryCode} {customer.mobileNumber || 'Not added'}
              </dd>
            </div>
            <div>
              <dt className="text-[#65716B]">{t(lang, 'whatsappLabel')}</dt>
              <dd dir="ltr" className="font-semibold text-[#1F2623] mt-0.5 text-start">
                {customer.whatsappNumber || 'Not added'}
              </dd>
            </div>
            <div>
              <dt className="text-[#65716B]">{t(lang, 'preferredLanguageLabel')}</dt>
              <dd className="font-semibold text-[#1F2623] mt-0.5">
                {lang === 'ur' ? 'اردو (RTL)' : 'English'}
              </dd>
            </div>
            <div>
              <dt className="text-[#65716B]">
                {lang === 'en' ? 'Account Verification Status' : 'اکاؤنٹ تصدیق کا اسٹیٹس'}
              </dt>
              <dd className="font-semibold text-[#183F32] mt-0.5">
                {customer.emailVerified
                  ? lang === 'en'
                    ? 'Email Verified'
                    : 'ای میل تصدیق شدہ'
                  : lang === 'en'
                    ? 'Email Unverified'
                    : 'ای میل غیر تصدیق شدہ'}{' '}
                ·{' '}
                {customer.mobileVerified
                  ? lang === 'en'
                    ? 'Mobile Verified'
                    : 'موبائل تصدیق شدہ'
                  : lang === 'en'
                    ? 'Mobile Pending'
                    : 'موبائل زیرِ التواء'}
              </dd>
            </div>
            {!customer.isDemo && (
              <div className="sm:col-span-2">
                <dt className="text-[#65716B]">
                  {lang === 'en' ? 'Account Approval Status' : 'اکاؤنٹ منظوری کا اسٹیٹس'}
                </dt>
                <dd className="mt-1 flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                      customer.accountStatus === 'approved'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : customer.accountStatus === 'rejected'
                          ? 'border-rose-200 bg-rose-50 text-rose-800'
                          : customer.accountStatus === 'info_requested'
                            ? 'border-sky-200 bg-sky-50 text-sky-800'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    {customer.accountStatus === 'approved'
                      ? lang === 'en'
                        ? 'Approved'
                        : 'منظور شدہ'
                      : customer.accountStatus === 'rejected'
                        ? lang === 'en'
                          ? 'Rejected'
                          : 'مسترد'
                        : customer.accountStatus === 'info_requested'
                          ? lang === 'en'
                            ? 'Additional Info Requested'
                            : 'مزید معلومات درکار'
                          : lang === 'en'
                            ? 'Pending Admin Approval'
                            : 'انتظامی منظوری کے انتظار میں'}
                  </span>
                  {customer.accountStatusNote ? (
                    <span className="text-[11px] text-[#414B47]">{customer.accountStatusNote}</span>
                  ) : null}
                </dd>
              </div>
            )}
          </dl>

          {!customer.isDemo &&
            (customer.role === 'admin' ||
              customer.email.toLowerCase() === 'imfaisalhussain@gmail.com') && (
              <div className="pt-3 border-t border-[#EFE8D8] flex items-center justify-between gap-2">
                <p className="text-xs text-[#414B47]">
                  {lang === 'en'
                    ? 'Admin Management Dashboard'
                    : 'ایڈمن مینجمنٹ ڈیش بورڈ'}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    window.dispatchEvent(new CustomEvent('gravecare:switch-view', { detail: 'admin' }))
                  }
                  className="h-8 px-3 rounded-lg bg-[#183F32] text-[#F7F5EF] text-[11px] font-semibold inline-flex items-center shrink-0"
                >
                  {lang === 'en' ? 'Open Admin Panel' : 'ایڈمن پینل کھولیں'}
                </button>
              </div>
            )}

          {customer.isDemo && (
            <div className="pt-3 border-t border-[#EFE8D8] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <p className="text-xs text-[#414B47]">
                {lang === 'en'
                  ? 'Sign in with Google to sync your graves and bookings securely to Firebase Cloud.'
                  : 'اپنی قبروں اور بکنگز کو کلاؤڈ پر محفوظ کرنے کے لیے گوگل سے سائن ان کریں۔'}
              </p>
              <button
                type="button"
                onClick={onGoogleSignIn}
                className="h-9 px-3.5 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold shrink-0"
              >
                {t(lang, 'googleSignIn')}
              </button>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-[#E6DFD1] divide-y divide-[#EFE8D8] overflow-hidden">
          {menuItems.map((item) => {
            const Icon = item.Icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigate(item.target)}
                className="w-full p-3.5 flex items-center justify-between gap-3 hover:bg-[#F7F5EF] transition-colors text-start"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#EFE8D8] text-[#183F32] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#1F2623]">{item.label}</p>
                    <p className="text-[11px] text-[#65716B] truncate">{item.sub}</p>
                  </div>
                </div>
                <Chevron className="w-4 h-4 text-[#65716B] shrink-0" />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="w-full h-11 rounded-xl border border-[#9E2A2B]/30 bg-white text-[#9E2A2B] text-xs font-semibold hover:bg-[#9E2A2B]/5 flex items-center justify-center gap-2"
        >
          <LogOut className="w-4 h-4" />
          <span>{t(lang, 'logout')}</span>
        </button>
      </div>
    );
  }

  // 32. SETTINGS SCREEN (Prompt 12 & Prompt 14 — All 10 Required Settings Controls)
  if (route.name === 'settings') {
    const handleSaveProfile = async (e: React.FormEvent) => {
      e.preventDefault();
      if (editFullName.trim().length < 2) return;
      setSavingProfile(true);
      setProfileSaveMsg(null);
      try {
        await onUpdateProfile({
          fullName: editFullName.trim(),
          mobileNumber: editMobile.trim(),
          whatsappNumber: editWhatsapp.trim(),
          countryOfResidence: editCountry.trim(),
        });
        setProfileSaveMsg(
          lang === 'en' ? 'Profile details updated.' : 'پروفائل کی تفصیلات محفوظ ہو گئیں۔',
        );
        setEditingProfile(false);
      } finally {
        setSavingProfile(false);
      }
    };

    const handleTriggerPasswordReset = async () => {
      const msg = await onResetPassword(customer.email);
      setPasswordResetMsg(msg);
    };

    const handleToggleWhatsAppConsent = () => {
      const nextVal = !settings.whatsappPreview;
      onUpdateSettings({
        whatsappPreview: nextVal,
        whatsappConsentAt: nextVal ? new Date().toLocaleDateString('en-GB') : undefined,
      });
    };

    const handleCheckWhatsAppStatus = async () => {
      const res = await requestWhatsAppDispatchStatus(
        customer.uid,
        'booking_confirmation',
        settings.whatsappPreview,
      );
      setWhatsappTestMsg(res.message);
    };

    const handleExportData = () => {
      const exportPayload = {
        exportedAt: new Date().toISOString(),
        account: {
          uid: customer.uid,
          fullName: customer.fullName,
          email: customer.email,
          countryOfResidence: customer.countryOfResidence,
          preferredLanguage: lang,
        },
        graves,
        bookings,
        notificationConsents: {
          pushEnabled: settings.pushPreview,
          whatsappOptIn: settings.whatsappPreview,
          emailUpdates: settings.emailUpdates,
        },
      };
      const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `GraveCare-Data-Export-${customer.uid.slice(0, 8)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setExportMsg(
        lang === 'en'
          ? 'Your Grave Care data archive (JSON) has been downloaded.'
          : 'آپ کا ڈیٹا ریکارڈ (JSON) ڈاؤن لوڈ ہو گیا ہے۔',
      );
    };

    const handleConfirmDeleteAccount = async () => {
      setDeletingAccount(true);
      setDeleteResult(null);
      try {
        const res = await requestAccountDeletion(customer.uid, deletePhrase.trim());
        setDeleteResult(
          `${lang === 'en' ? 'Request' : 'درخواست'} ${res.requestId}: ${res.retentionNotice}`,
        );
        setDeletePhrase('');
      } catch (err) {
        setDeleteResult(
          err instanceof Error ? err.message : 'Please type DELETE to confirm.',
        );
      } finally {
        setDeletingAccount(false);
      }
    };

    const pushList: {
      key: keyof UserSettings['pushEvents'];
      en: string;
      ur: string;
    }[] = [
      { key: 'newSession', en: 'New Visiting Session', ur: 'نیا وزٹنگ سیشن' },
      { key: 'bookingConfirmation', en: 'Booking Confirmation', ur: 'بکنگ کی تصدیق' },
      { key: 'paymentConfirmation', en: 'Payment Confirmation', ur: 'ادائیگی کی تصدیق' },
      { key: 'caretakerAssignment', en: 'Caretaker Assignment', ur: 'نگہبان کی تقرری' },
      { key: 'visitReminder', en: 'Visit Reminder', ur: 'وزٹ کی یاددہانی' },
      { key: 'visitStarted', en: 'Visit Started', ur: 'وزٹ کا آغاز' },
      { key: 'serviceCompleted', en: 'Service Completed', ur: 'خدمت مکمل' },
      { key: 'newPhoto', en: 'New Photo Available', ur: 'نئی تصویر دستیاب' },
      { key: 'newVideo', en: 'New Video Available', ur: 'نئی ویڈیو دستیاب' },
      { key: 'newChatMessage', en: 'New Chat Message', ur: 'نیا چیٹ پیغام' },
      { key: 'invoiceGenerated', en: 'Invoice Generated', ur: 'انوائس جاری' },
    ];

    const whatsappList: {
      key: keyof UserSettings['whatsappEvents'];
      en: string;
      ur: string;
    }[] = [
      { key: 'bookingConfirmation', en: 'Booking Confirmation Template', ur: 'بکنگ کی تصدیق' },
      { key: 'reminder48h', en: '48 Hours Before Visit', ur: 'وزٹ سے 48 گھنٹے قبل' },
      { key: 'reminder24h', en: '24 Hours Before Visit', ur: 'وزٹ سے 24 گھنٹے قبل' },
      { key: 'visitCommencement', en: 'Visit Commencement', ur: 'وزٹ کا آغاز' },
      { key: 'serviceCompletion', en: 'Service Completion', ur: 'خدمت کی تکمیل' },
      { key: 'newMediaAvailable', en: 'New Media Available', ur: 'نئی تصاویر و ویڈیو' },
    ];

    return (
      <div className="max-w-2xl space-y-4 animate-gentle-reveal">
        {/* 1. Edit Profile & Display Currency */}
        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold tracking-tight text-[#183F32] flex items-center gap-2">
              <User className="w-4 h-4" />
              <span>{t(lang, 'editProfile')}</span>
            </h2>
            <button
              type="button"
              onClick={() => setEditingProfile((v) => !v)}
              className="text-xs font-semibold text-[#183F32] hover:underline"
            >
              {editingProfile
                ? lang === 'en'
                  ? 'Cancel'
                  : 'منسوخ'
                : lang === 'en'
                  ? 'Edit'
                  : 'ترمیم'}
            </button>
          </div>

          {editingProfile ? (
            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS}>{t(lang, 'fullNameLabel')}</label>
                  <input
                    type="text"
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    required
                    className={FIELD_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>{t(lang, 'countryResidenceLabel')}</label>
                  <input
                    type="text"
                    value={editCountry}
                    onChange={(e) => setEditCountry(e.target.value)}
                    className={FIELD_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>{t(lang, 'mobileLabel')}</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editMobile}
                    onChange={(e) => setEditMobile(e.target.value)}
                    className={`${FIELD_CLASS} tabular-nums`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>{t(lang, 'whatsappLabel')}</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editWhatsapp}
                    onChange={(e) => setEditWhatsapp(e.target.value)}
                    className={`${FIELD_CLASS} tabular-nums`}
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="h-9 px-4 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold"
              >
                {savingProfile
                  ? lang === 'en'
                    ? 'Saving…'
                    : 'محفوظ ہو رہا ہے…'
                  : lang === 'en'
                    ? 'Save Profile'
                    : 'محفوظ کریں'}
              </button>
            </form>
          ) : (
            <p className="text-xs text-[#414B47]">
              {customer.fullName} · {customer.countryOfResidence} ·{' '}
              <span dir="ltr">{customer.whatsappNumber || customer.mobileNumber}</span>
            </p>
          )}
          {profileSaveMsg && <p className="text-xs text-[#183F32] font-medium">{profileSaveMsg}</p>}

          {/* Currency & Language Shortcuts */}
          <div className="pt-3 border-t border-[#EFE8D8] space-y-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#1F2623]">
                {lang === 'en' ? 'Display Currency' : 'کرنسی کا انتخاب'}
              </label>
              <div className="grid grid-cols-4 gap-2">
                {(['PKR', 'GBP', 'USD', 'AED'] as const).map((cur) => (
                  <button
                    key={cur}
                    type="button"
                    onClick={() => onUpdateSettings({ currency: cur })}
                    className={`h-9 rounded-lg border text-xs font-semibold ${
                      settings.currency === cur
                        ? 'bg-[#183F32] text-[#F7F5EF] border-[#183F32]'
                        : 'bg-white text-[#1F2623] border-[#E6DFD1]'
                    }`}
                  >
                    {cur}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div>
                <p className="text-xs font-semibold text-[#1F2623]">{t(lang, 'language')}</p>
                <p className="text-[11px] text-[#65716B]">
                  {lang === 'en'
                    ? 'Switching language preserves active bookings & drafts'
                    : 'زبان تبدیل کرنے سے بکنگ کا ڈیٹا ضائع نہیں ہوتا'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'language_selection' })}
                className="h-8 px-3 rounded-lg border border-[#D8C7A2] text-xs font-semibold text-[#183F32]"
              >
                {lang === 'ur' ? 'اردو / English' : 'English / اردو'}
              </button>
            </div>
          </div>
        </div>

        {/* 2. WhatsApp Business Platform Consent & 6-Event Schedule (Prompt 12) */}
        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#183F32]">
                {lang === 'en'
                  ? 'WhatsApp Business Platform Consent'
                  : 'واٹس ایپ بزنس نوٹیفکیشن کی اجازت'}
              </h3>
              <p className="text-[11px] text-[#65716B] mt-0.5 leading-relaxed">
                {lang === 'en'
                  ? 'Official approved template alerts. Delivery occurs only when WhatsApp Business Platform credentials are configured on the server.'
                  : 'صرف آپ کی اجازت سے منظور شدہ ٹیمپلیٹ پیغامات۔ پیغامات صرف آفیشل API کی تصدیق پر بھیجے جاتے ہیں۔'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.whatsappPreview}
              onClick={handleToggleWhatsAppConsent}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                settings.whatsappPreview ? 'bg-[#183F32]' : 'bg-[#D8D3C8]'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  settings.whatsappPreview ? 'translate-x-5 rtl:-translate-x-5' : ''
                }`}
              />
            </button>
          </div>

          {settings.whatsappPreview && (
            <div className="space-y-2 pt-2 border-t border-[#EFE8D8]">
              {whatsappList.map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-2 text-xs text-[#414B47] cursor-pointer"
                >
                  <span>{lang === 'en' ? item.en : item.ur}</span>
                  <input
                    type="checkbox"
                    checked={settings.whatsappEvents[item.key]}
                    onChange={(e) =>
                      onUpdateSettings({
                        whatsappEvents: {
                          ...settings.whatsappEvents,
                          [item.key]: e.target.checked,
                        },
                      })
                    }
                    className="accent-[#183F32] w-4 h-4"
                  />
                </label>
              ))}
              <button
                type="button"
                onClick={handleCheckWhatsAppStatus}
                className="mt-2 h-8 px-3 rounded-lg border border-[#D8C7A2] text-[11px] font-semibold text-[#183F32]"
              >
                {lang === 'en'
                  ? 'Check WhatsApp API Delivery Readiness'
                  : 'واٹس ایپ API کی صورتحال چیک کریں'}
              </button>
              {whatsappTestMsg && (
                <p className="text-[11px] text-[#414B47] bg-[#F7F5EF] rounded-lg px-3 py-2">
                  {whatsappTestMsg}
                </p>
              )}
            </div>
          )}
        </div>

        {/* 3. Firebase Cloud Messaging (FCM) Push Preferences (11 Events) */}
        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#183F32]">
                {lang === 'en'
                  ? 'Push Notification Preferences (FCM)'
                  : 'پش نوٹیفکیشن کی ترتیبات'}
              </h3>
              <p className="text-[11px] text-[#65716B] mt-0.5">
                {lang === 'en'
                  ? 'Choose which visit, media, chat, and invoice alerts you receive.'
                  : 'منتخب کریں کہ آپ کن وزٹ، تصاویر، چیٹ اور انوائس کی اطلاعات حاصل کرنا چاہتے ہیں۔'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.pushPreview}
              onClick={() => onUpdateSettings({ pushPreview: !settings.pushPreview })}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                settings.pushPreview ? 'bg-[#183F32]' : 'bg-[#D8D3C8]'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  settings.pushPreview ? 'translate-x-5 rtl:-translate-x-5' : ''
                }`}
              />
            </button>
          </div>

          {settings.pushPreview && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#EFE8D8]">
              {pushList.map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-2 text-xs text-[#414B47] cursor-pointer"
                >
                  <span>{lang === 'en' ? item.en : item.ur}</span>
                  <input
                    type="checkbox"
                    checked={settings.pushEvents[item.key]}
                    onChange={(e) =>
                      onUpdateSettings({
                        pushEvents: {
                          ...settings.pushEvents,
                          [item.key]: e.target.checked,
                        },
                      })
                    }
                    className="accent-[#183F32] w-4 h-4"
                  />
                </label>
              ))}
            </div>
          )}
        </div>

        {/* 4. Privacy, Accessibility, Account Security, Password, Data Export & Delete Account */}
        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-3.5">
          <h3 className="text-sm font-semibold text-[#183F32] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            <span>
              {lang === 'en' ? 'Privacy, Security & Account Data' : 'پرائیویسی، سیکیورٹی اور اکاؤنٹ ڈیٹا'}
            </span>
          </h3>

          <label className="flex items-center justify-between gap-3 text-xs text-[#414B47] cursor-pointer">
            <span>
              {lang === 'en'
                ? 'Hide cemetery & grave names in notification lock-screen previews'
                : 'نوٹیفکیشن میں قبرستان اور قبر کا نام خفیہ رکھیں'}
            </span>
            <input
              type="checkbox"
              checked={settings.privacyHideCemeteryInPreviews}
              onChange={(e) =>
                onUpdateSettings({ privacyHideCemeteryInPreviews: e.target.checked })
              }
              className="accent-[#183F32] w-4 h-4"
            />
          </label>

          <label className="flex items-center justify-between gap-3 text-xs text-[#414B47] cursor-pointer">
            <span>
              {lang === 'en'
                ? 'Larger readable text across screens'
                : 'تمام اسکرینز پر بڑا اور واضح متن'}
            </span>
            <input
              type="checkbox"
              checked={settings.largeText}
              onChange={(e) => onUpdateSettings({ largeText: e.target.checked })}
              className="accent-[#183F32] w-4 h-4"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#EFE8D8]">
            <button
              type="button"
              onClick={handleTriggerPasswordReset}
              className="h-9 px-3 rounded-lg border border-[#D8C7A2] text-[#183F32] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{t(lang, 'changePassword')}</span>
            </button>
            <button
              type="button"
              onClick={handleExportData}
              className="h-9 px-3 rounded-lg border border-[#D8C7A2] text-[#183F32] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t(lang, 'dataExport')}</span>
            </button>
          </div>

          {passwordResetMsg && (
            <p className="text-xs text-[#183F32] bg-[#F7F5EF] rounded-lg px-3 py-2">
              {passwordResetMsg}
            </p>
          )}
          {exportMsg && (
            <p className="text-xs text-[#183F32] bg-[#F7F5EF] rounded-lg px-3 py-2">{exportMsg}</p>
          )}

          {/* Delete Account with Legal Financial Retention Notice */}
          <div className="pt-3 border-t border-[#EFE8D8] space-y-2.5">
            <button
              type="button"
              onClick={() => setShowDeleteModal((v) => !v)}
              className="text-xs font-semibold text-[#9E2A2B] inline-flex items-center gap-1.5 hover:underline"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t(lang, 'deleteAccount')}</span>
            </button>

            {showDeleteModal && (
              <div className="rounded-xl bg-[#FBF2F2] border border-[#9E2A2B]/30 p-3.5 space-y-2.5 text-xs">
                <div className="flex items-start gap-2 text-[#9E2A2B]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    {lang === 'en'
                      ? 'Deleting your account schedules personal contact data for removal within 30 days. In accordance with legal accounting regulations, completed payment transactions and tax invoices are NOT deleted and remain retained in anonymized archival form.'
                      : 'اکاؤنٹ حذف کرنے سے آپ کا ذاتی پروفائل 30 دنوں میں ہٹا دیا جائے گا، تاہم قانونی مالیاتی تقاضوں کے تحت مکمل ادائیگیوں اور انوائسز کا ریکارڈ حذف نہیں کیا جائے گا۔'}
                  </p>
                </div>
                <input
                  type="text"
                  dir="ltr"
                  value={deletePhrase}
                  onChange={(e) => setDeletePhrase(e.target.value)}
                  placeholder="Type DELETE to confirm"
                  className={FIELD_CLASS}
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={deletingAccount || deletePhrase.trim() !== 'DELETE'}
                    onClick={handleConfirmDeleteAccount}
                    className="h-9 px-3.5 rounded-lg bg-[#9E2A2B] text-white text-xs font-semibold disabled:opacity-45"
                  >
                    {deletingAccount
                      ? lang === 'en'
                        ? 'Submitting…'
                        : 'جمع ہو رہا ہے…'
                      : lang === 'en'
                        ? 'Submit Deletion Request'
                        : 'حذف کرنے کی درخواست جمع کریں'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDeleteModal(false)}
                    className="h-9 px-3 rounded-lg bg-white border border-[#E6DFD1] text-xs font-semibold text-[#414B47]"
                  >
                    {lang === 'en' ? 'Cancel' : 'منسوخ'}
                  </button>
                </div>
                {deleteResult && (
                  <p className="text-[11px] font-medium text-[#1F2623] bg-white rounded-lg p-2.5 border border-[#E6DFD1]">
                    {deleteResult}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 33. LANGUAGE SELECTION SCREEN (Prompt 13)
  if (route.name === 'language_selection') {
    return (
      <div className="max-w-xl space-y-4 animate-gentle-reveal">
        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="text-[15px] font-semibold tracking-tight text-[#183F32]">
              {lang === 'en' ? 'Choose Application Language' : 'ایپ کی زبان منتخب کریں'}
            </h2>
            <p className="text-xs text-[#414B47]">
              {lang === 'en'
                ? 'Urdu enables full Right-to-Left (RTL) layout and Nastaliq typography without resetting your active booking or registration form.'
                : 'اردو منتخب کرنے پر مکمل دائیں سے بائیں (RTL) لے آؤٹ فعال ہو جاتا ہے اور آپ کی جاری بکنگ یا فارم محفوظ رہتا ہے۔'}
            </p>
          </div>

          <div className="space-y-2.5">
            {(
              [
                { id: 'en', title: 'English', sub: 'Left-to-Right (LTR) · International default' },
                { id: 'ur', title: 'اردو', sub: 'دائیں سے بائیں (RTL) · مکمل اردو انٹرفیس' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSetLanguage(opt.id)}
                className={`w-full p-3.5 rounded-xl border flex items-center justify-between transition-colors ${
                  lang === opt.id
                    ? 'border-[#183F32] bg-[#183F32]/5'
                    : 'border-[#E6DFD1] hover:border-[#183F32]/40'
                }`}
              >
                <div className="text-start">
                  <p className="text-[14px] font-semibold text-[#183F32]">{opt.title}</p>
                  <p className="text-xs text-[#65716B] mt-0.5">{opt.sub}</p>
                </div>
                {lang === opt.id && (
                  <span className="w-6 h-6 rounded-full bg-[#183F32] text-[#F7F5EF] flex items-center justify-center">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 34. HELP AND SUPPORT SCREEN (Prompt 14 — FAQs + Categorized Complaints & Inquiries)
  if (route.name === 'help_support') {
    const handleSupportSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setSupportError(null);
      if (supportSubject.trim().length < 3 || supportMessage.trim().length < 10) {
        setSupportError(
          lang === 'en'
            ? 'Please enter a subject (3+ chars) and message (10+ chars).'
            : 'براہِ کرم موضوع اور کم از کم 10 حروف کا پیغام درج کریں۔',
        );
        return;
      }
      setSubmittingSupport(true);
      try {
        await onSubmitSupportTicket({
          subject: supportSubject.trim(),
          category: supportCategory,
          bookingRef: supportBookingRef || undefined,
          message: supportMessage.trim(),
        });
        setSupportSent(true);
        setSupportSubject('');
        setSupportMessage('');
        setSupportBookingRef('');
      } catch (err) {
        setSupportError(err instanceof Error ? err.message : 'Could not send request.');
      } finally {
        setSubmittingSupport(false);
      }
    };

    const categories: { id: SupportCategory; en: string; ur: string }[] = [
      { id: 'report_problem', en: 'Report a Problem', ur: 'مسئلہ رپورٹ کریں' },
      { id: 'booking', en: 'Booking Complaint', ur: 'بکنگ کی شکایت' },
      { id: 'payment', en: 'Payment Complaint', ur: 'ادائیگی کی شکایت' },
      { id: 'missing_media', en: 'Missing Photo or Video Complaint', ur: 'تصویر یا ویڈیو غائب ہونے کی شکایت' },
      { id: 'general_inquiry', en: 'General Inquiry', ur: 'عمومی استفسار' },
    ];

    return (
      <div className="max-w-2xl space-y-4 animate-gentle-reveal">
        {/* Support Desk Contacts */}
        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-3">
          <h2 className="text-[15px] font-semibold tracking-tight text-[#183F32]">
            {lang === 'en' ? 'Karachi Family Support Desk' : 'کراچی فیملی سپورٹ ڈیسک'}
          </h2>
          <p className="text-xs text-[#414B47] leading-relaxed">
            {lang === 'en'
              ? 'Dedicated assistance for overseas and Pakistani families regarding grave verification, bookings, payments, and missing photos or videos.'
              : 'بیرونِ ملک اور پاکستانی خاندانوں کے لیے قبر کی تصدیق، بکنگ، ادائیگی اور تصاویر سے متعلق خصوصی رہنمائی۔'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-lg bg-[#F7F5EF] flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-[#183F32] shrink-0" />
              <span dir="ltr" className="font-medium text-[#1F2623]">
                gravecaresupport@gmail.com
              </span>
            </div>
            <div className="p-3 rounded-lg bg-[#F7F5EF] flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-[#183F32] shrink-0" />
              <span dir="ltr" className="font-medium text-[#1F2623]">
                +92 21 3500 0418 (Karachi)
              </span>
            </div>
          </div>
        </div>

        {/* Interactive FAQs */}
        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-2.5">
          <h3 className="text-sm font-semibold text-[#183F32]">
            {lang === 'en' ? 'Frequently Asked Questions' : 'عمومی سوالات'}
          </h3>
          <div className="divide-y divide-[#EFE8D8]">
            {SUPPORT_FAQS.map((faq, idx) => {
              const open = openFaqIdx === idx;
              return (
                <div key={idx} className="py-2.5 first:pt-1 last:pb-0">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(open ? null : idx)}
                    className="w-full flex items-center justify-between gap-2 text-start text-xs font-semibold text-[#1F2623]"
                  >
                    <span>{lang === 'en' ? faq.qEn : faq.qUr}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#65716B] shrink-0 transition-transform ${
                        open ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {open && (
                    <p className="text-xs text-[#414B47] mt-1.5 leading-relaxed">
                      {lang === 'en' ? faq.aEn : faq.aUr}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Categorized Complaint & Inquiry Form */}
        <form
          onSubmit={handleSupportSubmit}
          className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-3.5"
        >
          <h3 className="text-sm font-semibold text-[#183F32]">
            {lang === 'en' ? 'Submit a Complaint or Support Request' : 'شکایت یا مدد کی درخواست بھیجیں'}
          </h3>
          {supportSent && (
            <div className="rounded-lg bg-[#183F32]/5 border border-[#183F32]/20 p-3 text-xs text-[#183F32] font-medium">
              {lang === 'en'
                ? 'Your support ticket has been logged securely. Our Karachi desk will reply by email.'
                : 'آپ کی درخواست محفوظ کر لی گئی ہے۔ ہماری کراچی ٹیم ای میل پر جواب دے گی۔'}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLASS}>
                {lang === 'en' ? 'Request Category' : 'درخواست کی قسم'}
              </label>
              <select
                value={supportCategory}
                onChange={(e) => setSupportCategory(e.target.value as SupportCategory)}
                className={FIELD_CLASS}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'en' ? c.en : c.ur}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>
                {lang === 'en' ? 'Related Booking (Optional)' : 'متعلقہ بکنگ (اختیاری)'}
              </label>
              <select
                value={supportBookingRef}
                onChange={(e) => setSupportBookingRef(e.target.value)}
                className={FIELD_CLASS}
              >
                <option value="">{lang === 'en' ? 'None selected' : 'کوئی منتخب نہیں'}</option>
                {bookings.map((b) => (
                  <option key={b.id} value={b.bookingRef}>
                    {b.bookingRef} — {b.deceasedName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>
              {lang === 'en' ? 'Subject' : 'موضوع'}
            </label>
            <input
              type="text"
              value={supportSubject}
              onChange={(e) => setSupportSubject(e.target.value)}
              placeholder={
                lang === 'en'
                  ? 'e.g. Missing video clip or booking inquiry'
                  : 'مثلاً ویڈیو اپ ڈیٹ یا بکنگ کے متعلق سوال'
              }
              className={FIELD_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>
              {lang === 'en' ? 'Message' : 'تفصیل'}
            </label>
            <textarea
              rows={4}
              value={supportMessage}
              onChange={(e) => setSupportMessage(e.target.value)}
              placeholder={
                lang === 'en'
                  ? 'Describe your issue or inquiry clearly…'
                  : 'اپنا مسئلہ یا سوال تفصیل سے لکھیں…'
              }
              className={TEXTAREA_CLASS}
            />
          </div>
          {supportError && <p className="text-xs text-[#9E2A2B]">{supportError}</p>}
          <button
            type="submit"
            disabled={submittingSupport}
            className="w-full h-10 rounded-xl bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23] disabled:opacity-60"
          >
            {submittingSupport
              ? lang === 'en'
                ? 'Sending…'
                : 'بھیجا جا رہا ہے…'
              : lang === 'en'
                ? 'Submit Request'
                : 'درخواست جمع کریں'}
          </button>
        </form>
      </div>
    );
  }

  // 35. PRIVACY POLICY AND TERMS SCREENS
  if (route.name === 'legal') {
    return (
      <div className="max-w-3xl space-y-4 animate-gentle-reveal">
        <div className="inline-flex items-center gap-1 p-1 bg-[#EFE8D8] rounded-xl">
          <button
            type="button"
            onClick={() => setLegalTab('privacy')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg ${
              legalTab === 'privacy' ? 'bg-white text-[#183F32] shadow-sm' : 'text-[#414B47]'
            }`}
          >
            {lang === 'en' ? 'Privacy Policy' : 'پرائیویسی پالیسی'}
          </button>
          <button
            type="button"
            onClick={() => setLegalTab('terms')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg ${
              legalTab === 'terms' ? 'bg-white text-[#183F32] shadow-sm' : 'text-[#414B47]'
            }`}
          >
            {lang === 'en' ? 'Terms of Service' : 'شرائطِ خدمت'}
          </button>
        </div>

        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-3.5 text-xs text-[#414B47] leading-relaxed">
          {legalTab === 'privacy' ? (
            <>
              <div className="flex items-center gap-2 text-[#183F32]">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <h2 className="text-sm font-semibold tracking-tight">
                  {lang === 'en' ? 'Privacy & Confidentiality Policy' : 'پرائیویسی اور رازداری کی پالیسی'}
                </h2>
              </div>
              <p>
                {lang === 'en'
                  ? 'Grave Care treats all family burial records, grave allotment certificates, contact numbers, and before-and-after photography as strictly confidential.'
                  : 'گریو کیئر خاندان کے تمام تدفینی ریکارڈز، قبر کے سرٹیفکیٹس، رابطہ نمبروں اور تصاویر کو مکمل طور پر خفیہ رکھتا ہے۔'}
              </p>
              <p>
                1. <strong>{lang === 'en' ? 'Customer Isolation:' : 'اکاؤنٹ کی رازداری:'}</strong>{' '}
                {lang === 'en'
                  ? 'Every grave record, booking, private document, and message is strictly scoped to the authenticated customer account UID via deny-by-default Cloud Firestore security rules.'
                  : 'ہر قبر کا ریکارڈ، بکنگ، دستاویز اور پیغام فائربیس سیکیورٹی رولز کے ذریعے صرف مالک کے اکاؤنٹ تک محدود ہے۔'}
              </p>
              <p>
                2. <strong>{lang === 'en' ? 'Private Media Access:' : 'نجی تصاویر تک رسائی:'}</strong>{' '}
                {lang === 'en'
                  ? 'Burial documents and service evidence media use temporary scoped access tokens and never expose permanent public URLs.'
                  : 'سرٹیفکیٹس اور تصاویر کے لیے عارضی محفوظ رسائی استعمال کی جاتی ہے اور کوئی عوامی لنک نہیں دیا جاتا۔'}
              </p>
              <p>
                3. <strong>{lang === 'en' ? 'Financial Record Retention:' : 'مالیاتی ریکارڈ کا تحفظ:'}</strong>{' '}
                {lang === 'en'
                  ? 'Account deletion removes personal profile contact details while legally retaining anonymized payment and invoice records required for tax and audit compliance.'
                  : 'اکاؤنٹ حذف ہونے کی صورت میں ذاتی معلومات ہٹا دی جاتی ہیں جبکہ قانونی تقاضوں کے تحت ادائیگیوں اور انوائسز کا ریکارڈ محفوظ رکھا جاتا ہے۔'}
              </p>
            </>
          ) : (
            <>
              <h2 className="text-sm font-semibold tracking-tight text-[#183F32]">
                {lang === 'en' ? 'Terms of Service' : 'شرائطِ خدمت'}
              </h2>
              <p>
                1. <strong>{lang === 'en' ? 'Verified Grave Requirement:' : 'تصدیق شدہ قبر کی شرط:'}</strong>{' '}
                {lang === 'en'
                  ? 'Paid maintenance bookings require a verified grave record confirming legitimate family or authorized representative relationship.'
                  : 'سروس بک کرنے کے لیے قبر کی تصدیق اور خاندانی نسبت کی توثیق ضروری ہے۔'}
              </p>
              <p>
                2. <strong>{lang === 'en' ? 'Visiting Sessions & Policy:' : 'وزٹنگ سیشنز اور پالیسی:'}</strong>{' '}
                {lang === 'en'
                  ? 'Services are carried out during announced Karachi visiting sessions. Temporary checkout slot holds expire after 10 minutes if unpaid. Free cancellation or rescheduling is supported up to 24 hours before the visit.'
                  : 'خدمات کراچی کے مقررہ وزٹنگ سیشنز کے دوران انجام دی جاتی ہیں۔ غیر ادا شدہ عارضی بکنگ 10 منٹ بعد ختم ہو جاتی ہے۔'}
              </p>
              <p>
                3. <strong>{lang === 'en' ? 'Evidence Completion Gate:' : 'تصویری شواہد کی شرط:'}</strong>{' '}
                {lang === 'en'
                  ? 'Bookings are only marked completed once required before-and-after photography and caretaker completion notes have been verified.'
                  : 'بکنگ اس وقت تک مکمل قرار نہیں دی جاتی جب تک پہلے اور بعد کی تصاویر اور نگہبان کی رپورٹ مکمل نہ ہو جائے۔'}
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  return null;
}
