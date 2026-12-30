import React, { useEffect, useMemo, useState } from 'react';
import { FIELD_CLASS, LABEL_CLASS } from '../lib/formStyles';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileText,
  Film,
  Globe,
  Image as ImageIcon,
  Lock,
  MapPin,
  Pause,
  Play,
  Printer,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tag,
  Timer,
  Users,
  XCircle,
} from 'lucide-react';
import {
  BookingDraft,
  BookingRecord,
  BookingServiceSnapshot,
  CareService,
  CustomerProfile,
  GraveRecord,
  Language,
  PaymentMethodId,
  PricingBreakdown,
  ScreenRoute,
  UserSettings,
  VisitingSession,
} from '../types/app';
import { IMAGES } from '../data/catalog';
import {
  BOOKING_TRACKING_STEPS,
  formatCurrency,
  getPaymentStatusLabel,
  t,
} from '../data/i18n';
import { BookingStatusLabel, SafeImage } from '../components/BrandEmblem';
import {
  calculateServerPricing,
  cancelBookingOnServer,
  downloadInvoicePdf,
  joinSessionWaitlistOnServer,
  releaseSlotOnServer,
  requestPrivateMediaToken,
  rescheduleBookingOnServer,
  reserveSlotOnServer,
  verifySimulatedPaymentOnServer,
} from '../lib/apiClient';

interface BookingAndMediaProps {
  route: ScreenRoute;
  lang: Language;
  customer: CustomerProfile;
  graves: GraveRecord[];
  bookings: BookingRecord[];
  services: CareService[];
  sessions: VisitingSession[];
  draft: BookingDraft;
  settings: UserSettings;
  onUpdateDraft: (partial: Partial<BookingDraft>) => void;
  onUpdateSessions: (next: VisitingSession[]) => void;
  onCreateBooking: (
    booking: Omit<BookingRecord, 'id' | 'createdAt' | 'beforePhotoUrl' | 'afterPhotoUrl' | 'flowerPhotoUrl'>,
  ) => Promise<BookingRecord>;
  onCancelBooking: (bookingId: string) => Promise<void>;
  onRescheduleBooking: (
    bookingId: string,
    updates: { sessionId: string; sessionDate: string; timeSlot: string },
  ) => Promise<void>;
  onNavigate: (route: ScreenRoute) => void;
}

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function mergeSessionCounts(
  current: VisitingSession[],
  serverSessions: VisitingSession[],
): VisitingSession[] {
  const byId = new Map(serverSessions.map((s) => [s.id, s]));
  return current.map((cur) => {
    const updated = byId.get(cur.id);
    if (!updated) return cur;
    return {
      ...cur,
      totalCapacity: updated.totalCapacity,
      slotsRemaining: updated.slotsRemaining,
      status: updated.status,
      timeSlots: cur.timeSlots.map((sl) => {
        const match = updated.timeSlots.find((us) => us.id === sl.id);
        return match
          ? {
              ...sl,
              bookedCount: match.bookedCount,
              spotsLeft: match.spotsLeft,
              available: match.available,
            }
          : sl;
      }),
    };
  });
}

const PAYMENT_METHOD_OPTIONS: {
  id: PaymentMethodId;
  en: string;
  ur: string;
  descEn: string;
  descUr: string;
  group: 'card' | 'pakistan' | 'international';
}[] = [
  {
    id: 'visa_mastercard_credit',
    en: 'Visa / Mastercard Credit Card',
    ur: 'ویزا / ماسٹر کارڈ کریڈٹ کارڈ',
    descEn: 'Tokenized 3D-Secure checkout (UK, US, EU, GCC & Pakistan)',
    descUr: 'محفوظ ٹوکنائزڈ ادائیگی (برطانیہ، امریکہ، خلیج اور پاکستان)',
    group: 'card',
  },
  {
    id: 'visa_mastercard_debit',
    en: 'Visa / Mastercard Debit Card',
    ur: 'ویزا / ماسٹر کارڈ ڈیبٹ کارڈ',
    descEn: 'International & Pakistani bank debit cards — no raw card stored',
    descUr: 'بین الاقوامی اور پاکستانی ڈیبٹ کارڈز — کارڈ نمبر محفوظ نہیں ہوتا',
    group: 'card',
  },
  {
    id: 'pak_raast_payfast',
    en: 'Raast / PayFast (Pakistan Bank Transfer)',
    ur: 'راست / پے فاسٹ (پاکستانی بینک ٹرانسفر)',
    descEn: 'Instant SBP Raast & Pakistani gateway settlement in PKR',
    descUr: 'پاکستانی بینک اکاؤنٹ سے فوری ادائیگی (روپے میں)',
    group: 'pakistan',
  },
  {
    id: 'pak_jazzcash_easypaisa',
    en: 'JazzCash / Easypaisa Mobile Wallet',
    ur: 'جاز کیش / ایزی پیسہ والیٹ',
    descEn: 'Supported Pakistani mobile wallet architecture',
    descUr: 'پاکستانی موبائل والیٹ کے ذریعے ادائیگی',
    group: 'pakistan',
  },
  {
    id: 'intl_stripe_wallet',
    en: 'International Digital Wallet (Stripe / Apple Pay / Google Pay)',
    ur: 'انٹرنیشنل والیٹ (اسٹرائپ / ایپل پے / گوگل پے)',
    descEn: 'Multi-currency GBP / USD / AED overseas checkout',
    descUr: 'بیرونِ ملک خاندانوں کے لیے پاؤنڈ، ڈالر اور درہم میں ادائیگی',
    group: 'international',
  },
];

export function BookingAndMediaScreens({
  route,
  lang,
  customer,
  graves,
  bookings,
  services,
  sessions,
  draft,
  settings,
  onUpdateDraft,
  onUpdateSessions,
  onCreateBooking,
  onCancelBooking,
  onRescheduleBooking,
  onNavigate,
}: BookingAndMediaProps) {
  const verifiedGraves = useMemo(
    () => graves.filter((g) => g.verificationStatus === 'verified'),
    [graves],
  );

  // Visiting Sessions filter & waitlist state
  const [selectedGraveFilterId, setSelectedGraveFilterId] = useState<string>(
    verifiedGraves[0]?.id || '',
  );
  const [showAllCemeteries, setShowAllCemeteries] = useState(false);
  const [waitlistStatusBySession, setWaitlistStatusBySession] = useState<Record<string, string>>({});
  const [waitlistBusy, setWaitlistBusy] = useState<string | null>(null);

  // Pricing & Reservation state
  const [livePricing, setLivePricing] = useState<PricingBreakdown | null>(draft.pricing || null);
  const [discountInput, setDiscountInput] = useState(draft.discountCode || '');
  const [discountFeedback, setDiscountFeedback] = useState<string | null>(null);
  const [reservingSlot, setReservingSlot] = useState(false);
  const [slotError, setSlotError] = useState<string | null>(null);
  const [holdNow, setHoldNow] = useState<number>(Date.now());

  // Payment & Checkout state
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [paymentStateLabel, setPaymentStateLabel] = useState<
    'pending' | 'processing' | 'successful' | 'failed'
  >('pending');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => `idem-${Date.now()}`);

  // Cancel & Reschedule modal state
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelBusy, setCancelBusy] = useState(false);
  const [rescheduleTargetId, setRescheduleTargetId] = useState<string | null>(null);
  const [rescheduleSessionId, setRescheduleSessionId] = useState<string>('');
  const [rescheduleSlotId, setRescheduleSlotId] = useState<string>('');
  const [rescheduleBusy, setRescheduleBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Media Gallery & Video state
  const [comparePosition, setComparePosition] = useState(50);
  const [galleryMode, setGalleryMode] = useState<'slider' | 'side'>('slider');
  const [mediaTokenInfo, setMediaTokenInfo] = useState<{
    token: string;
    ttlMinutes: number;
    storagePrefix: string;
  } | null>(null);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);

  // Invoice PDF download state
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);

  // Sync preselected grave/service and reset payment/action state on route transitions
  useEffect(() => {
    if (route.name === 'visiting_sessions') {
      if (route.preselectedGraveId) {
        setSelectedGraveFilterId(route.preselectedGraveId);
        onUpdateDraft({ graveDocId: route.preselectedGraveId });
      } else if (!selectedGraveFilterId && verifiedGraves[0]) {
        setSelectedGraveFilterId(verifiedGraves[0].id);
      }
      if (route.preselectedServiceId && !draft.serviceIds.includes(route.preselectedServiceId)) {
        onUpdateDraft({
          serviceIds: Array.from(new Set([...draft.serviceIds, route.preselectedServiceId])),
        });
      }
    }
    if (route.name === 'payment') {
      setPaymentStateLabel('pending');
      setBookingError(null);
    }
    if (route.name === 'booking_tracking') {
      setActionMessage(null);
      setCancelTargetId(null);
      setRescheduleTargetId(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.name]);

  // Live 1-second timer for active slot hold during summary & payment
  useEffect(() => {
    if (!draft.reservationExpiresAt) return;
    setHoldNow(Date.now());
    const id = window.setInterval(() => setHoldNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [draft.reservationExpiresAt]);

  const servicesPriceSignature = useMemo(
    () =>
      services
        .map((s) => `${s.id}:${s.pricePkr}:${s.additionalChargePkr}:${s.version ?? 1}:${s.availabilityStatus}`)
        .join('|'),
    [services],
  );

  // Server-authoritative pricing calculation whenever services, live admin prices, or discount change
  useEffect(() => {
    if (route.name !== 'time_slots' && route.name !== 'booking_summary') return;
    if (draft.serviceIds.length === 0) {
      setLivePricing(null);
      return;
    }
    let cancelled = false;
    calculateServerPricing(draft.serviceIds, draft.discountCode, services)
      .then((res) => {
        if (!cancelled) {
          setLivePricing(res);
          onUpdateDraft({ pricing: res });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.name, draft.serviceIds.join(','), draft.discountCode, servicesPriceSignature]);

  // Private temporary media token fetch on gallery/video screens
  useEffect(() => {
    if (route.name !== 'before_after_gallery' && route.name !== 'video_updates') return;
    const targetBooking = bookings.find((b) => b.id === route.bookingId) ?? bookings[0];
    if (!targetBooking) return;
    let cancelled = false;
    setMediaLoading(true);
    requestPrivateMediaToken(customer.uid, targetBooking.id, targetBooking.graveCode)
      .then((tok) => {
        if (!cancelled) setMediaTokenInfo(tok);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setMediaLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [route, bookings, customer.uid]);

  // Video playback timer
  useEffect(() => {
    if (!videoPlaying) return;
    const timer = window.setInterval(() => {
      setVideoProgress((p) => {
        if (p >= 100) {
          setVideoPlaying(false);
          return 0;
        }
        return p + 2;
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [videoPlaying]);

  const holdMsRemaining = draft.reservationExpiresAt
    ? Math.max(0, draft.reservationExpiresAt - holdNow)
    : 0;
  const isHoldExpired = Boolean(draft.reservationId && draft.reservationExpiresAt && holdMsRemaining <= 0);

  // 17. VISITING SESSIONS SCREEN (Prompt 7)
  if (route.name === 'visiting_sessions') {
    const activeGrave =
      verifiedGraves.find((g) => g.id === selectedGraveFilterId) ?? verifiedGraves[0];

    const matchingSessions =
      !showAllCemeteries && activeGrave
        ? sessions.filter(
            (s) =>
              s.cemeteryName.toLowerCase().includes(activeGrave.cemeteryName.toLowerCase()) ||
              s.cemeteries.some((c) =>
                c.toLowerCase().includes(activeGrave.cemeteryName.toLowerCase()),
              ),
          )
        : sessions;

    const handleJoinWaitlist = async (session: VisitingSession) => {
      setWaitlistBusy(session.id);
      try {
        const res = await joinSessionWaitlistOnServer({
          actorUid: customer.uid,
          sessionId: session.id,
          graveDocId: activeGrave?.id || 'unassigned',
          graveCode: activeGrave?.graveCode || 'N/A',
        });
        setWaitlistStatusBySession((prev) => ({
          ...prev,
          [session.id]: res.alreadyJoined
            ? lang === 'en'
              ? `Already on waiting list (${res.entry.waitlistId})`
              : `آپ پہلے ہی ویٹنگ لسٹ میں شامل ہیں (${res.entry.waitlistId})`
            : lang === 'en'
              ? `Added to waiting list · Ref ${res.entry.waitlistId}`
              : `ویٹنگ لسٹ میں شامل کر دیا گیا · حوالہ ${res.entry.waitlistId}`,
        }));
      } catch (err) {
        setWaitlistStatusBySession((prev) => ({
          ...prev,
          [session.id]: err instanceof Error ? err.message : 'Waitlist request failed.',
        }));
      } finally {
        setWaitlistBusy(null);
      }
    };

    return (
      <div className="space-y-4 animate-gentle-reveal max-w-4xl">
        <div className="space-y-1">
          <h2 className="text-[15px] font-semibold tracking-tight text-[#183F32]">
            {lang === 'en' ? 'Advance Visiting Sessions — Karachi' : 'پیشگی وزٹنگ سیشنز — کراچی'}
          </h2>
          <p className="text-xs text-[#414B47] leading-relaxed">
            {lang === 'en'
              ? 'Select a verified grave to view scheduled visiting sessions for its cemetery, check remaining capacity, or join a waiting list if full.'
              : 'اپنی تصدیق شدہ قبر منتخب کریں تاکہ اس قبرستان کے آئندہ وزٹنگ سیشنز، دستیاب اوقات اور گنجائش دیکھ سکیں۔'}
          </p>
        </div>

        {/* Step 1: Verified Grave Selector */}
        {verifiedGraves.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#D8C7A2] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-[13px] font-semibold text-[#183F32]">
                {lang === 'en'
                  ? 'A verified grave is required to book a visiting session'
                  : 'وزٹنگ سیشن بک کرنے کے لیے قبر کی تصدیق ضروری ہے'}
              </p>
              <p className="text-xs text-[#414B47]">
                {lang === 'en'
                  ? 'Register a grave and upload its allotment certificate first. You can still browse announced sessions below.'
                  : 'پہلے قبر رجسٹر کریں اور سرٹیفکیٹ اپ لوڈ کریں۔ آپ نیچے اعلان کردہ سیشنز دیکھ سکتے ہیں۔'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'grave_registration', initialStep: 1 })}
              className="h-9 px-3.5 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold whitespace-nowrap shrink-0"
            >
              {t(lang, 'addNewGrave')}
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#183F32]">
                1. {t(lang, 'selectGrave')}
              </label>
              <button
                type="button"
                onClick={() => setShowAllCemeteries((v) => !v)}
                className="text-[11px] font-semibold text-[#183F32] hover:underline"
              >
                {showAllCemeteries
                  ? lang === 'en'
                    ? 'Match Grave Cemetery Only'
                    : 'صرف متعلقہ قبرستان دکھائیں'
                  : lang === 'en'
                    ? `Show All Karachi Sessions (${sessions.length})`
                    : `کراچی کے تمام سیشنز دکھائیں (${sessions.length})`}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {verifiedGraves.map((g) => {
                const selected = activeGrave?.id === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setSelectedGraveFilterId(g.id);
                      onUpdateDraft({ graveDocId: g.id });
                    }}
                    className={`text-start p-3 rounded-xl border transition-colors ${
                      selected
                        ? 'border-[#183F32] bg-[#183F32]/5'
                        : 'border-[#E6DFD1] hover:border-[#183F32]/40'
                    }`}
                  >
                    <p dir="ltr" className="text-[11px] font-mono text-[#65716B]">
                      {g.graveCode}
                    </p>
                    <p className="text-xs font-semibold text-[#1F2623] mt-0.5">
                      {g.deceasedFullName}
                    </p>
                    <p className="text-[11px] text-[#414B47] truncate">{g.cemeteryName}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Sessions List */}
        {matchingSessions.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#E6DFD1] p-6 text-center space-y-2.5">
            <p className="text-[13px] font-semibold text-[#183F32]">
              {lang === 'en'
                ? 'No upcoming sessions are currently open for this cemetery.'
                : 'اس قبرستان کے لیے فی الحال کوئی سیشن دستیاب نہیں ہے۔'}
            </p>
            <p className="text-xs text-[#414B47]">
              {lang === 'en'
                ? 'Administrators announce new Karachi visiting sessions regularly. You can inspect all Karachi sessions or contact support.'
                : 'انتظامیہ باقاعدگی سے نئے کراچی سیشنز کا اعلان کرتی ہے۔ آپ تمام سیشنز دیکھ سکتے ہیں۔'}
            </p>
            <button
              type="button"
              onClick={() => setShowAllCemeteries(true)}
              className="h-9 px-4 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold"
            >
              {lang === 'en' ? 'View All Karachi Sessions' : 'کراچی کے تمام سیشنز دیکھیں'}
            </button>
          </div>
        ) : (
          <div className="space-y-3.5">
            {matchingSessions.map((session) => {
              const isFull = session.status === 'full' || session.slotsRemaining <= 0;
              const isClosed = session.status === 'closed';
              const wlMsg = waitlistStatusBySession[session.id];
              return (
                <div
                  key={session.id}
                  className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-3.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#65716B]">
                        <span className="font-semibold text-[#183F32]">{session.city}</span>
                        <span aria-hidden="true">·</span>
                        <span>{session.caretakerTeam}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-semibold ${
                            isFull || isClosed ? 'text-[#9E2A2B]' : 'text-[#183F32]'
                          }`}
                        >
                          {isFull
                            ? t(lang, 'sessionFull')
                            : isClosed
                              ? lang === 'en'
                                ? 'Booking Closed'
                                : 'بکنگ بند'
                              : lang === 'en'
                                ? `${session.slotsRemaining} of ${session.totalCapacity} slots left`
                                : `${session.totalCapacity} میں سے ${session.slotsRemaining} سلاٹس باقی`}
                        </span>
                      </div>
                      <h3 className="text-[15px] font-semibold text-[#1F2623]">
                        {session.title || (lang === 'en' ? session.displayDateEn : session.displayDateUr)}
                      </h3>
                      {session.title ? (
                        <p className="text-xs font-medium text-[#414B47]">
                          {lang === 'en' ? session.displayDateEn : session.displayDateUr}
                        </p>
                      ) : null}
                      <p className="text-xs font-medium text-[#183F32]">{session.cemeteryName}</p>
                      <p className="text-[11px] text-[#414B47] flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#65716B] shrink-0 mt-0.5" />
                        <span>{session.cemeteryAddress}</span>
                      </p>
                      {session.description ? (
                        <p className="text-[11px] text-[#414B47] pt-1 leading-relaxed">
                          {session.description}
                        </p>
                      ) : null}
                      {session.instructions ? (
                        <p className="text-[11px] text-[#183F32] bg-[#F7F5EF] border border-[#E6DFD1] rounded-lg px-2.5 py-1.5 mt-1">
                          <strong>{lang === 'en' ? 'Instructions:' : 'ہدایات:'}</strong>{' '}
                          {session.instructions}
                        </p>
                      ) : null}
                    </div>

                    {isFull ? (
                      <button
                        type="button"
                        disabled={waitlistBusy === session.id}
                        onClick={() => handleJoinWaitlist(session)}
                        className="h-10 px-4 rounded-lg border border-[#183F32] text-[#183F32] text-xs font-semibold hover:bg-[#183F32]/5 transition-colors whitespace-nowrap shrink-0"
                      >
                        {waitlistBusy === session.id
                          ? lang === 'en'
                            ? 'Joining…'
                            : 'شامل ہو رہے ہیں…'
                          : t(lang, 'joinWaitlist')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isClosed}
                        onClick={() => {
                          const firstOpenSlot =
                            session.timeSlots.find((sl) => sl.available) ?? session.timeSlots[0];
                          onUpdateDraft({
                            graveDocId: activeGrave?.id || draft.graveDocId,
                            sessionId: session.id,
                            sessionDate:
                              lang === 'en' ? session.displayDateEn : session.displayDateUr,
                            slotId: firstOpenSlot?.id || '',
                            timeSlot: firstOpenSlot?.labelEn || '',
                            reservationId: undefined,
                            reservationExpiresAt: undefined,
                          });
                          onNavigate({
                            name: 'time_slots',
                            sessionId: session.id,
                            preselectedGraveId: activeGrave?.id,
                            preselectedServiceId: route.preselectedServiceId,
                          });
                        }}
                        className="h-10 px-4 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
                      >
                        {lang === 'en' ? 'Select Time Slot' : 'وقت منتخب کریں'}
                      </button>
                    )}
                  </div>

                  {/* Session Hours, Booking Window & Capacity Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-[#EFE8D8] text-[11px] text-[#414B47]">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#183F32] shrink-0" />
                      <span>
                        {lang === 'en' ? 'Hours:' : 'اوقات:'}{' '}
                        <strong dir="ltr" className="text-[#1F2623]">
                          {session.startTime} – {session.endTime}
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#183F32] shrink-0" />
                      <span>
                        {lang === 'en' ? 'Booking Window:' : 'بکنگ کی مدت:'}{' '}
                        <strong className="text-[#1F2623]">
                          {session.bookingOpensAt} – {session.bookingClosesAt}
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 tabular-nums">
                      <Users className="w-3.5 h-3.5 text-[#183F32] shrink-0" />
                      <span>
                        {lang === 'en' ? 'Capacity:' : 'گنجائش:'}{' '}
                        <strong className="text-[#1F2623]">
                          {session.slotsRemaining} / {session.totalCapacity}{' '}
                          {lang === 'en' ? 'remaining' : 'باقی'}
                        </strong>
                      </span>
                    </div>
                  </div>

                  {/* Slot Summary Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    {session.timeSlots.map((sl) => (
                      <div
                        key={sl.id}
                        className={`rounded-lg px-2.5 py-2 text-[11px] border flex items-center justify-between gap-2 ${
                          sl.available
                            ? 'bg-[#F7F5EF] border-[#E6DFD1] text-[#1F2623]'
                            : 'bg-[#FBF5F5] border-[#F0D6D6] text-[#9E2A2B]'
                        }`}
                      >
                        <span className="font-medium truncate">
                          {lang === 'en' ? sl.labelEn : sl.labelUr}
                        </span>
                        <span className="tabular-nums shrink-0 font-semibold">
                          {sl.available
                            ? `${sl.spotsLeft}/${sl.capacity}`
                            : lang === 'en'
                              ? 'Full'
                              : 'مکمل'}
                        </span>
                      </div>
                    ))}
                  </div>

                  {wlMsg && (
                    <div className="rounded-lg bg-[#183F32]/5 border border-[#183F32]/20 px-3 py-2 text-xs text-[#183F32] font-medium">
                      {wlMsg}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // 18. AVAILABLE TIME SLOTS & SERVICES SELECTION (Prompts 7 & 8)
  if (route.name === 'time_slots') {
    const session = sessions.find((s) => s.id === route.sessionId) ?? sessions[0];
    if (!session) return null;

    const selectedGrave =
      verifiedGraves.find((g) => g.id === (draft.graveDocId || route.preselectedGraveId)) ??
      verifiedGraves[0];

    const activeSlot =
      session.timeSlots.find((sl) => sl.id === draft.slotId) ??
      session.timeSlots.find((sl) => sl.available) ??
      session.timeSlots[0];

    const toggleService = (service: CareService) => {
      if (service.availabilityStatus === 'unavailable') return;
      const exists = draft.serviceIds.includes(service.id);
      const next = exists
        ? draft.serviceIds.filter((id) => id !== service.id)
        : [...draft.serviceIds, service.id];
      onUpdateDraft({ serviceIds: next });
    };

    const handleApplyDiscount = async () => {
      const code = discountInput.trim().toUpperCase();
      onUpdateDraft({ discountCode: code });
      if (!code) {
        setDiscountFeedback(null);
        return;
      }
      if (code === 'FAMILY10' || code === 'RAMADAN500') {
        setDiscountFeedback(
          lang === 'en'
            ? `Code ${code} applied to breakdown.`
            : `ڈسکاؤنٹ کوڈ ${code} لاگو کر دیا گیا ہے۔`,
        );
      } else {
        setDiscountFeedback(
          lang === 'en'
            ? 'Code not recognized. Try FAMILY10 (10% demo) or leave blank.'
            : 'کوڈ درست نہیں۔ نمونہ کوڈ FAMILY10 آزمائیں یا خالی چھوڑیں۔',
        );
      }
    };

    const handleReserveAndContinue = async () => {
      setSlotError(null);
      if (!selectedGrave) {
        setSlotError(
          lang === 'en'
            ? 'Please select a verified grave to continue.'
            : 'آگے بڑھنے کے لیے تصدیق شدہ قبر منتخب کریں۔',
        );
        return;
      }
      if (!activeSlot || !activeSlot.available) {
        setSlotError(
          lang === 'en'
            ? 'Please pick an available time slot.'
            : 'براہِ کرم دستیاب وقت منتخب کریں۔',
        );
        return;
      }
      if (draft.serviceIds.length === 0) {
        setSlotError(
          lang === 'en'
            ? 'Select at least one available maintenance service.'
            : 'کم از کم ایک دستیاب سروس منتخب کریں۔',
        );
        return;
      }

      setReservingSlot(true);
      try {
        const res = await reserveSlotOnServer({
          actorUid: customer.uid,
          graveDocId: selectedGrave.id,
          graveVerified: selectedGrave.verificationStatus === 'verified',
          sessionId: session.id,
          slotId: activeSlot.id,
          serviceIds: draft.serviceIds,
          discountCode: draft.discountCode,
          serviceCatalog: services,
          sessionOverride: session,
        });
        onUpdateSessions(mergeSessionCounts(sessions, res.sessions));
        onUpdateDraft({
          graveDocId: selectedGrave.id,
          sessionId: session.id,
          sessionDate: lang === 'en' ? session.displayDateEn : session.displayDateUr,
          slotId: activeSlot.id,
          timeSlot: activeSlot.labelEn,
          reservationId: res.reservationId,
          reservationExpiresAt: res.expiresAt,
          pricing: res.pricing,
        });
        setIdempotencyKey(`idem-${res.reservationId}-${Date.now()}`);
        onNavigate({ name: 'booking_summary' });
      } catch (err) {
        setSlotError(
          err instanceof Error
            ? err.message
            : lang === 'en'
              ? 'Could not reserve time slot.'
              : 'وقت محفوظ نہیں کیا جا سکا۔',
        );
      } finally {
        setReservingSlot(false);
      }
    };

    return (
      <div className="max-w-3xl space-y-5 animate-gentle-reveal">
        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-5">
          <div>
            <p className="text-[11px] font-medium text-[#65716B]">
              {session.city} · {session.cemeteryName}
            </p>
            <h2 className="text-[15px] font-semibold tracking-tight text-[#183F32] mt-0.5">
              {lang === 'en' ? session.displayDateEn : session.displayDateUr}
            </h2>
            <p className="text-xs text-[#65716B] mt-0.5">{session.cemeteryAddress}</p>
          </div>

          {/* 1. Select Verified Grave */}
          <div className="space-y-2.5 pt-4 border-t border-[#EFE8D8]">
            <label className="block text-xs font-semibold text-[#1F2623]">
              1. {t(lang, 'selectGrave')}
            </label>
            {verifiedGraves.length === 0 ? (
              <p className="text-xs text-[#9E2A2B]">
                {lang === 'en'
                  ? 'No verified graves available yet. Register and verify a grave first.'
                  : 'کوئی تصدیق شدہ قبر موجود نہیں۔ پہلے قبر رجسٹر کروائیں۔'}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {verifiedGraves.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onUpdateDraft({ graveDocId: g.id })}
                    className={`text-start p-3 rounded-xl border transition-colors ${
                      selectedGrave?.id === g.id
                        ? 'border-[#183F32] bg-[#183F32]/5'
                        : 'border-[#E6DFD1] hover:border-[#183F32]/40'
                    }`}
                  >
                    <p dir="ltr" className="text-[11px] font-mono text-[#65716B]">
                      {g.graveCode}
                    </p>
                    <p className="text-xs font-semibold text-[#1F2623] mt-0.5">
                      {g.deceasedFullName}
                    </p>
                    <p className="text-[11px] text-[#414B47]">{g.cemeteryName}</p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 2. Select Available Time Slot */}
          <div className="space-y-2.5 pt-4 border-t border-[#EFE8D8]">
            <label className="block text-xs font-semibold text-[#1F2623]">
              2. {t(lang, 'selectSlot')}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {session.timeSlots.map((slot) => {
                const chosen = activeSlot?.id === slot.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    disabled={!slot.available}
                    onClick={() =>
                      onUpdateDraft({ slotId: slot.id, timeSlot: slot.labelEn })
                    }
                    className={`p-3 rounded-xl border text-start transition-colors ${
                      chosen
                        ? 'border-[#183F32] bg-[#183F32] text-[#F7F5EF]'
                        : 'border-[#E6DFD1] bg-white text-[#1F2623] hover:border-[#183F32]/40'
                    } disabled:opacity-45 disabled:cursor-not-allowed`}
                  >
                    <p className="text-xs font-semibold">
                      {lang === 'en' ? slot.labelEn : slot.labelUr}
                    </p>
                    <p
                      className={`text-[11px] mt-1 tabular-nums ${
                        chosen ? 'text-[#D8C7A2]' : 'text-[#65716B]'
                      }`}
                    >
                      {slot.available
                        ? lang === 'en'
                          ? `${slot.spotsLeft} of ${slot.capacity} left`
                          : `${slot.capacity} میں سے ${slot.spotsLeft} باقی`
                        : lang === 'en'
                          ? 'Slot Full'
                          : 'سلاٹ مکمل'}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Select Multiple Services */}
          <div className="space-y-2.5 pt-4 border-t border-[#EFE8D8]">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-[#1F2623]">
                3. {t(lang, 'selectServices')}
              </label>
              <span className="text-[11px] text-[#65716B]">{t(lang, 'samplePricingLabel')}</span>
            </div>
            <div className="space-y-2">
              {(session.availableServiceIds && session.availableServiceIds.length > 0
                ? services.filter((s) => session.availableServiceIds!.includes(s.id))
                : services
              ).map((service) => {
                const checked = draft.serviceIds.includes(service.id);
                const unavailable = service.availabilityStatus === 'unavailable';
                return (
                  <button
                    key={service.id}
                    type="button"
                    disabled={unavailable}
                    onClick={() => toggleService(service)}
                    className={`w-full text-start p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                      checked
                        ? 'border-[#183F32] bg-[#183F32]/5'
                        : 'border-[#E6DFD1] hover:border-[#183F32]/30'
                    } disabled:opacity-45 disabled:cursor-not-allowed`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-4 h-4 rounded flex items-center justify-center mt-0.5 shrink-0 ${
                          checked
                            ? 'bg-[#183F32] text-[#F7F5EF]'
                            : 'border border-[#C9C1B2] bg-white'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#1F2623]">
                          {lang === 'en' ? service.titleEn : service.titleUr}
                        </p>
                        <p className="text-[11px] text-[#65716B] truncate">
                          {unavailable
                            ? t(lang, 'unavailableService')
                            : `${service.durationMinutes} min · ${
                                lang === 'en' ? service.shortEn : service.shortUr
                              }`}
                        </p>
                      </div>
                    </div>
                    <span
                      dir="ltr"
                      className="text-xs font-semibold text-[#183F32] tabular-nums shrink-0"
                    >
                      {formatCurrency(service.pricePkr, settings.currency)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Discount Code & Special Instructions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-[#EFE8D8]">
            <div>
              <label className={LABEL_CLASS}>
                {lang === 'en' ? 'Family Discount Code (Optional)' : 'ڈسکاؤنٹ کوڈ (اختیاری)'}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  dir="ltr"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  placeholder="FAMILY10"
                  className={`${FIELD_CLASS} flex-1`}
                />
                <button
                  type="button"
                  onClick={handleApplyDiscount}
                  className="h-9 px-3 rounded-lg border border-[#183F32] text-[#183F32] text-xs font-semibold hover:bg-[#183F32]/5 shrink-0"
                >
                  <Tag className="w-3.5 h-3.5" />
                </button>
              </div>
              {discountFeedback && (
                <p className="text-[11px] text-[#183F32] mt-1">{discountFeedback}</p>
              )}
            </div>

            <div>
              <label className={LABEL_CLASS}>
                {lang === 'en' ? 'Special Instructions (Optional)' : 'خصوصی ہدایات (اختیاری)'}
              </label>
              <input
                type="text"
                value={draft.specialInstructions}
                onChange={(e) => onUpdateDraft({ specialInstructions: e.target.value })}
                placeholder={
                  lang === 'en'
                    ? 'e.g. Recite Surah Al-Fatihah, extra motia'
                    : 'مثلاً فاتحہ خوانی اور تازہ موتیا'
                }
                className={FIELD_CLASS}
              />
            </div>
          </div>

          {/* Detailed Price Breakdown */}
          {livePricing && (
            <div className="rounded-xl bg-[#F7F5EF] border border-[#E6DFD1] p-4 space-y-2 text-xs">
              <p className="font-semibold text-[#183F32]">
                {lang === 'en' ? 'Detailed Price Breakdown' : 'نرخوں کی تفصیل'}
              </p>
              <div className="flex justify-between text-[#414B47] tabular-nums">
                <span>
                  {lang === 'en'
                    ? `Selected Services (${livePricing.items.length})`
                    : `منتخب خدمات (${livePricing.items.length})`}
                </span>
                <span dir="ltr">{formatCurrency(livePricing.subtotalPkr, settings.currency)}</span>
              </div>
              {livePricing.additionalChargesPkr > 0 && (
                <div className="flex justify-between text-[#414B47] tabular-nums gap-2">
                  <span className="truncate">
                    {lang === 'en'
                      ? livePricing.additionalChargesLabelEn
                      : livePricing.additionalChargesLabelUr}
                  </span>
                  <span dir="ltr" className="shrink-0">
                    {formatCurrency(livePricing.additionalChargesPkr, settings.currency)}
                  </span>
                </div>
              )}
              {livePricing.discountPkr > 0 && (
                <div className="flex justify-between text-[#183F32] tabular-nums">
                  <span>
                    {lang === 'en'
                      ? `Discount (${livePricing.discountCodeApplied})`
                      : `ڈسکاؤنٹ (${livePricing.discountCodeApplied})`}
                  </span>
                  <span dir="ltr">
                    - {formatCurrency(livePricing.discountPkr, settings.currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[#414B47] tabular-nums">
                <span>{lang === 'en' ? 'Applicable Tax (5% SST)' : 'لاگو ٹیکس (5%)'}</span>
                <span dir="ltr">{formatCurrency(livePricing.taxPkr, settings.currency)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#D8C7A2] font-semibold text-[#183F32] text-sm tabular-nums">
                <span>{lang === 'en' ? 'Total Payable' : 'کل قابلِ ادائیگی رقم'}</span>
                <span dir="ltr">{formatCurrency(livePricing.totalPkr, settings.currency)}</span>
              </div>
            </div>
          )}

          {slotError && (
            <div className="rounded-lg bg-[#FBF2F2] border border-[#9E2A2B]/30 px-3 py-2 text-xs text-[#9E2A2B] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{slotError}</span>
            </div>
          )}

          <button
            type="button"
            disabled={reservingSlot}
            onClick={handleReserveAndContinue}
            className="w-full h-11 rounded-xl bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23] transition-colors disabled:opacity-60"
          >
            {reservingSlot
              ? lang === 'en'
                ? 'Validating Slot & Holding Capacity…'
                : 'وقت کی دستیابی چیک ہو رہی ہے…'
              : t(lang, 'proceedPayment')}
          </button>
        </div>
      </div>
    );
  }

  // 19. BOOKING SUMMARY SCREEN
  if (route.name === 'booking_summary') {
    const grave = verifiedGraves.find((g) => g.id === draft.graveDocId) ?? verifiedGraves[0];
    const pricing = draft.pricing ?? livePricing;
    if (!grave || !pricing) {
      return (
        <div className="bg-white rounded-xl border border-[#E6DFD1] p-6 text-center space-y-3 max-w-xl">
          <p className="text-xs text-[#414B47]">
            {lang === 'en'
              ? 'Please select a verified grave and available time slot first.'
              : 'پہلے تصدیق شدہ قبر اور وقت منتخب کریں۔'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'visiting_sessions' })}
            className="h-9 px-4 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold"
          >
            {t(lang, 'selectDate')}
          </button>
        </div>
      );
    }

    const handleReleaseHold = async () => {
      if (draft.reservationId) {
        await releaseSlotOnServer(customer.uid, draft.reservationId).catch(() => {});
      }
      onUpdateDraft({ reservationId: undefined, reservationExpiresAt: undefined });
      onNavigate({ name: 'visiting_sessions' });
    };

    return (
      <div className="max-w-2xl space-y-4 animate-gentle-reveal">
        {/* Temporary Checkout Hold Timer */}
        {draft.reservationId && (
          <div
            className={`rounded-xl px-4 py-3 border flex items-center justify-between gap-3 text-xs ${
              isHoldExpired
                ? 'bg-[#FBF2F2] border-[#9E2A2B]/30 text-[#9E2A2B]'
                : 'bg-[#183F32]/5 border-[#183F32]/20 text-[#183F32]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Timer className="w-4 h-4 shrink-0" />
              <span className="font-medium truncate">
                {isHoldExpired
                  ? lang === 'en'
                    ? 'Temporary slot reservation expired. Please re-select a slot.'
                    : 'عارضی بکنگ ہولڈ ختم ہو گیا ہے۔ براہِ کرم دوبارہ وقت منتخب کریں۔'
                  : `${t(lang, 'slotHoldActive')} (${draft.reservationId})`}
              </span>
            </div>
            {!isHoldExpired && (
              <span dir="ltr" className="font-mono font-bold tabular-nums shrink-0">
                {formatCountdown(holdMsRemaining)}
              </span>
            )}
          </div>
        )}

        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-4">
          <h2 className="text-[15px] font-semibold tracking-tight text-[#183F32]">
            {t(lang, 'bookingSummary')}
          </h2>

          <dl className="space-y-2 text-xs pb-3 border-b border-[#EFE8D8]">
            <div className="flex justify-between gap-3">
              <dt className="text-[#65716B]">{lang === 'en' ? 'Customer' : 'کسٹمر'}</dt>
              <dd className="font-semibold text-[#1F2623] text-end">{customer.fullName}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#65716B]">{lang === 'en' ? 'Grave & ID' : 'قبر اور آئی ڈی'}</dt>
              <dd className="font-semibold text-[#1F2623] text-end">
                {grave.deceasedFullName}{' '}
                <span dir="ltr" className="font-mono text-[#65716B]">
                  ({grave.graveCode})
                </span>
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#65716B]">{lang === 'en' ? 'Cemetery' : 'قبرستان'}</dt>
              <dd className="font-medium text-[#1F2623] text-end">{grave.cemeteryName}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#65716B]">{lang === 'en' ? 'Session & Slot' : 'سیشن اور وقت'}</dt>
              <dd className="font-semibold text-[#183F32] text-end">
                {draft.sessionDate} · {draft.timeSlot}
              </dd>
            </div>
          </dl>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#183F32]">
              {lang === 'en' ? 'Itemized Charges' : 'خدمات اور چارجز کی تفصیل'}
            </p>
            {pricing.items.map((item) => (
              <div key={item.id} className="flex justify-between text-xs text-[#414B47] tabular-nums">
                <span>{item.name}</span>
                <span dir="ltr" className="font-medium text-[#1F2623]">
                  {formatCurrency(item.pricePkr, settings.currency)}
                </span>
              </div>
            ))}
            {pricing.additionalChargesPkr > 0 && (
              <div className="flex justify-between text-xs text-[#414B47] tabular-nums">
                <span>
                  {lang === 'en' ? pricing.additionalChargesLabelEn : pricing.additionalChargesLabelUr}
                </span>
                <span dir="ltr">{formatCurrency(pricing.additionalChargesPkr, settings.currency)}</span>
              </div>
            )}
            {pricing.discountPkr > 0 && (
              <div className="flex justify-between text-xs text-[#183F32] tabular-nums">
                <span>
                  {lang === 'en'
                    ? `Discount (${pricing.discountCodeApplied})`
                    : `ڈسکاؤنٹ (${pricing.discountCodeApplied})`}
                </span>
                <span dir="ltr">- {formatCurrency(pricing.discountPkr, settings.currency)}</span>
              </div>
            )}
            <div className="flex justify-between text-xs text-[#414B47] tabular-nums">
              <span>{lang === 'en' ? 'Applicable Tax (5% SST)' : 'لاگو ٹیکس (5%)'}</span>
              <span dir="ltr">{formatCurrency(pricing.taxPkr, settings.currency)}</span>
            </div>
            <div className="flex justify-between pt-2.5 border-t border-[#EFE8D8] text-sm font-semibold text-[#183F32] tabular-nums">
              <span>{lang === 'en' ? 'Total Payable' : 'کل رقم'}</span>
              <span dir="ltr">{formatCurrency(pricing.totalPkr, settings.currency)}</span>
            </div>
          </div>

          {!customer.isDemo && (customer.accountStatus || 'pending') !== 'approved' ? (
            <div className="rounded-xl border border-[#D8C7A2] bg-[#EFE8D8]/70 p-3 text-xs text-[#183F32]">
              {lang === 'en'
                ? 'Your account is pending admin approval. You will receive a message once approved and can then proceed to booking.'
                : 'آپ کا اکاؤنٹ ایڈمن کی منظوری کا منتظر ہے۔ منظوری کے بعد آپ کو پیغام ملے گا اور آپ بکنگ مکمل کر سکیں گے۔'}
            </div>
          ) : null}

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleReleaseHold}
              className="h-11 px-4 rounded-xl border border-[#D8C7A2] text-[#414B47] text-xs font-semibold hover:bg-[#EFE8D8]/60"
            >
              {lang === 'en' ? 'Release Hold' : 'واپس جائیں'}
            </button>
            <button
              type="button"
              disabled={
                isHoldExpired ||
                (!customer.isDemo && (customer.accountStatus || 'pending') !== 'approved')
              }
              onClick={() => onNavigate({ name: 'payment' })}
              className="flex-1 h-11 rounded-xl bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23] disabled:opacity-45"
            >
              {lang === 'en' ? 'Continue to Secure Checkout' : 'محفوظ ادائیگی کی طرف بڑھیں'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 20. PAYMENT SCREEN (Prompt 9 — Simulated Verified Checkout + All Payment Architectures)
  if (route.name === 'payment') {
    const grave = verifiedGraves.find((g) => g.id === draft.graveDocId) ?? verifiedGraves[0];
    const pricing = draft.pricing ?? livePricing;
    if (!grave || !pricing) return null;

    const methodObj =
      PAYMENT_METHOD_OPTIONS.find((m) => m.id === draft.paymentMethod) ?? PAYMENT_METHOD_OPTIONS[0];

    const runPaymentVerification = async (outcome: 'successful' | 'failed') => {
      if (!draft.reservationId || isHoldExpired) {
        setBookingError(
          lang === 'en'
            ? 'Slot reservation expired. Please return to Visiting Sessions to reserve again.'
            : 'وقت کی عارضی بکنگ ختم ہو چکی ہے۔ دوبارہ سیشن منتخب کریں۔',
        );
        return;
      }
      setSubmittingBooking(true);
      setBookingError(null);
      setPaymentStateLabel('processing');

      const attemptKey =
        outcome === 'failed' ? `${idempotencyKey}-fail-${Date.now()}` : idempotencyKey;

      try {
        const verified = await verifySimulatedPaymentOnServer({
          actorUid: customer.uid,
          reservationId: draft.reservationId,
          idempotencyKey: attemptKey,
          paymentMethod: methodObj.en,
          currency: settings.currency,
          simulatedOutcome: outcome,
          graveCode: grave.graveCode,
          customerName: customer.fullName,
          customerEmail: customer.email,
          countryOfResidence: customer.countryOfResidence,
          deceasedName: grave.deceasedFullName,
          cemeteryName: grave.cemeteryName,
          cemeteryAddress: grave.cemeteryAddress,
        });

        setPaymentStateLabel('successful');
        onUpdateSessions(mergeSessionCounts(sessions, verified.sessions));

        // Guard against duplicate booking creation if server returned an idempotent replay
        const existingBooking = verified.bookingRef
          ? bookings.find((b) => b.bookingRef === verified.bookingRef)
          : undefined;
        if (verified.duplicatePrevented && existingBooking) {
          onUpdateDraft({
            reservationId: undefined,
            reservationExpiresAt: undefined,
            discountCode: '',
          });
          onNavigate({ name: 'booking_confirmation', bookingId: existingBooking.id });
          return;
        }

        // Freeze service version & price snapshots so future Admin price changes never alter this booking or invoice
        const serviceSnapshots: BookingServiceSnapshot[] = pricing.items.map((item) => {
          const liveSrv = services.find((s) => s.id === item.id);
          return {
            serviceId: item.id,
            serviceCode: liveSrv?.serviceCode || item.id.toUpperCase(),
            titleEn: liveSrv?.titleEn || item.name,
            titleUr: liveSrv?.titleUr || liveSrv?.titleEn || item.name,
            version: liveSrv?.version || 1,
            pricePkr: item.pricePkr,
            additionalChargePkr: liveSrv?.additionalChargePkr || 0,
          };
        });

        const created = await onCreateBooking({
          bookingRef: verified.bookingRef,
          ownerId: customer.uid,
          graveDocId: grave.id,
          graveCode: grave.graveCode,
          deceasedName: grave.deceasedFullName,
          cemeteryName: grave.cemeteryName,
          cemeteryAddress: grave.cemeteryAddress,
          city: grave.city,
          sessionId: draft.sessionId,
          sessionDate: draft.sessionDate,
          timeSlot: draft.timeSlot,
          slotId: draft.slotId,
          serviceIds: pricing.items.map((i) => i.id),
          serviceNames: pricing.items.map((i) => i.name),
          serviceSnapshots,
          subtotalPkr: pricing.subtotalPkr,
          additionalChargesPkr: pricing.additionalChargesPkr,
          additionalChargesLabel: pricing.additionalChargesLabelEn,
          taxPkr: pricing.taxPkr,
          discountPkr: pricing.discountPkr,
          discountCode: pricing.discountCodeApplied,
          totalPkr: pricing.totalPkr,
          currency: settings.currency,
          specialInstructions: draft.specialInstructions,
          status: 'booking_confirmed',
          paymentStatus: 'successful',
          invoiceNumber: verified.invoiceNumber,
          transactionRef: verified.transaction.transactionRef,
          paymentDate: new Date().toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }),
          paymentMethodLabel: `${methodObj.en} (Simulated)`,
          isSimulatedPayment: true,
          assignedCaretakerId: 'ct-tariq-khi-01',
          assignedCaretakerName: 'Muhammad Tariq Siddiqui',
          caretakerCode: 'CT-KHI-014',
          isDemo: Boolean(customer.isDemo),
        });

        onUpdateDraft({
          reservationId: undefined,
          reservationExpiresAt: undefined,
          discountCode: '',
        });
        onNavigate({ name: 'booking_confirmation', bookingId: created.id });
      } catch (err) {
        setPaymentStateLabel('failed');
        setBookingError(
          err instanceof Error
            ? err.message
            : lang === 'en'
              ? 'Payment verification failed.'
              : 'ادائیگی کی تصدیق ناکام رہی۔',
        );
      } finally {
        setSubmittingBooking(false);
      }
    };

    return (
      <div className="max-w-2xl space-y-4 animate-gentle-reveal">
        {/* Hold Countdown */}
        {draft.reservationId && (
          <div
            className={`rounded-xl px-4 py-3 border flex items-center justify-between gap-3 text-xs ${
              isHoldExpired
                ? 'bg-[#FBF2F2] border-[#9E2A2B]/30 text-[#9E2A2B]'
                : 'bg-[#183F32]/5 border-[#183F32]/20 text-[#183F32]'
            }`}
          >
            <div className="flex items-center gap-2">
              <Timer className="w-4 h-4 shrink-0" />
              <span className="font-medium">
                {isHoldExpired
                  ? lang === 'en'
                    ? 'Reservation Expired — Re-select Time Slot'
                    : 'وقت کی میعاد ختم ہو گئی — دوبارہ وقت منتخب کریں'
                  : t(lang, 'slotHoldActive')}
              </span>
            </div>
            <span dir="ltr" className="font-mono font-bold tabular-nums">
              {formatCountdown(holdMsRemaining)}
            </span>
          </div>
        )}

        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold tracking-tight text-[#183F32]">
              {lang === 'en' ? 'Secure Mobile Checkout' : 'محفوظ موبائل ادائیگی'}
            </h2>
            <span className="text-[11px] font-semibold text-[#8A611C]">
              {getPaymentStatusLabel(paymentStateLabel, lang)}
            </span>
          </div>

          {/* Transparent Development Simulation Banner */}
          <div className="rounded-lg bg-[#EFE8D8]/80 border border-[#D8C7A2] p-3 text-xs text-[#414B47] flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-[#183F32] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              {lang === 'en'
                ? 'Development Simulation Flow: No real money is charged and raw card numbers are never requested or stored. Verification is enforced server-side with duplicate-payment idempotency protection until a live merchant gateway is configured.'
                : 'ترقیاتی آزمائشی ادائیگی: کوئی حقیقی رقم منہا نہیں ہوتی اور کارڈ نمبر محفوظ نہیں کیا جاتا۔ ادائیگی کی تصدیق سرور کے ذریعے انجام دی جاتی ہے۔'}
            </p>
          </div>

          {/* Complete Payment Summary */}
          <div className="rounded-xl bg-[#F7F5EF] p-3.5 space-y-1.5 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-[#65716B]">{lang === 'en' ? 'Customer' : 'کسٹمر'}</span>
              <span className="font-semibold text-[#1F2623]">{customer.fullName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#65716B]">{lang === 'en' ? 'Grave & Cemetery' : 'قبر اور قبرستان'}</span>
              <span className="font-medium text-[#1F2623] text-end">
                <span dir="ltr" className="font-mono">
                  {grave.graveCode}
                </span>{' '}
                · {grave.cemeteryName}
              </span>
            </div>
            <div className="flex justify-between gap-2 pt-1.5 border-t border-[#E6DFD1]">
              <span className="text-[#65716B]">
                {lang === 'en' ? 'Services Subtotal' : 'خدمات کا کل'}
              </span>
              <span dir="ltr" className="tabular-nums">
                {formatCurrency(pricing.subtotalPkr, settings.currency)}
              </span>
            </div>
            {pricing.additionalChargesPkr > 0 && (
              <div className="flex justify-between gap-2">
                <span className="text-[#65716B]">{lang === 'en' ? 'Additional Charges' : 'اضافی اخراجات'}</span>
                <span dir="ltr" className="tabular-nums">
                  {formatCurrency(pricing.additionalChargesPkr, settings.currency)}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-[#65716B]">{lang === 'en' ? 'Applicable Taxes (5%)' : 'ٹیکس (5%)'}</span>
              <span dir="ltr" className="tabular-nums">
                {formatCurrency(pricing.taxPkr, settings.currency)}
              </span>
            </div>
            {pricing.discountPkr > 0 && (
              <div className="flex justify-between gap-2 text-[#183F32]">
                <span>{lang === 'en' ? 'Discount' : 'ڈسکاؤنٹ'}</span>
                <span dir="ltr" className="tabular-nums">
                  - {formatCurrency(pricing.discountPkr, settings.currency)}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-2 pt-2 border-t border-[#D8C7A2] text-sm font-semibold text-[#183F32]">
              <span>
                {lang === 'en' ? 'Total Payable' : 'کل قابلِ ادائیگی'} ({settings.currency})
              </span>
              <span dir="ltr" className="tabular-nums">
                {formatCurrency(pricing.totalPkr, settings.currency)}
              </span>
            </div>
          </div>

          {/* Payment Method Architecture */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#1F2623]">
              {lang === 'en' ? 'Select Payment Method' : 'ادائیگی کا طریقہ منتخب کریں'}
            </p>
            {PAYMENT_METHOD_OPTIONS.map((m) => {
              const Icon =
                m.group === 'card'
                  ? CreditCard
                  : m.group === 'pakistan'
                    ? Smartphone
                    : Globe;
              const selected = draft.paymentMethod === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdateDraft({ paymentMethod: m.id })}
                  className={`w-full text-start p-3 rounded-xl border flex items-start gap-3 transition-colors ${
                    selected
                      ? 'border-[#183F32] bg-[#183F32]/5'
                      : 'border-[#E6DFD1] hover:border-[#183F32]/30'
                  }`}
                >
                  <Icon className="w-4 h-4 text-[#183F32] mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#1F2623]">
                      {lang === 'en' ? m.en : m.ur}
                    </p>
                    <p className="text-[11px] text-[#65716B] mt-0.5">
                      {lang === 'en' ? m.descEn : m.descUr}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {bookingError && (
            <div className="rounded-lg bg-[#FBF2F2] border border-[#9E2A2B]/30 px-3 py-2 text-xs text-[#9E2A2B] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{bookingError}</span>
            </div>
          )}

          {/* Simulated Verification Actions */}
          <div className="space-y-2 pt-1">
            <button
              type="button"
              disabled={submittingBooking || isHoldExpired}
              onClick={() => runPaymentVerification('successful')}
              className="w-full h-11 rounded-xl bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23] transition-colors disabled:opacity-50"
            >
              {submittingBooking
                ? lang === 'en'
                  ? 'Verifying Payment on Server…'
                  : 'سرور پر ادائیگی کی تصدیق ہو رہی ہے…'
                : lang === 'en'
                  ? 'Simulate Successful Payment & Confirm Booking'
                  : 'کامیاب ادائیگی کی تصدیق اور بکنگ مکمل کریں'}
            </button>
            <button
              type="button"
              disabled={submittingBooking || isHoldExpired}
              onClick={() => runPaymentVerification('failed')}
              className="w-full h-9 rounded-xl border border-[#E6DFD1] text-[#65716B] text-[11px] font-semibold hover:bg-[#F7F5EF] disabled:opacity-45"
            >
              {lang === 'en'
                ? 'Test Failed Payment Handling (Keeps Slot Hold)'
                : 'ناکام ادائیگی کی جانچ کریں'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 21. BOOKING CONFIRMATION SCREEN
  if (route.name === 'booking_confirmation') {
    const booking = bookings.find((b) => b.id === route.bookingId) ?? bookings[0];
    if (!booking) return null;

    return (
      <div className="max-w-xl mx-auto bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-6 space-y-4 animate-gentle-reveal">
        <div className="w-11 h-11 rounded-xl bg-[#183F32] text-[#F7F5EF] flex items-center justify-center">
          <CheckCircle2 className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h2 className="text-[15px] font-semibold tracking-tight text-[#183F32]">
            {lang === 'en' ? 'Booking Confirmed & Invoice Issued' : 'بکنگ کی تصدیق اور انوائس جاری'}
          </h2>
          <p className="text-xs text-[#414B47] leading-relaxed">
            {lang === 'en'
              ? 'Your slot has been confirmed following server-side payment verification. You can track the visit, chat with your caretaker, or download the PDF invoice.'
              : 'سرور پر ادائیگی کی تصدیق کے بعد آپ کی بکنگ مکمل ہو گئی ہے۔ آپ وزٹ ٹریک کر سکتے ہیں یا پی ڈی ایف انوائس ڈاؤن لوڈ کر سکتے ہیں۔'}
          </p>
        </div>

        <div className="rounded-xl bg-[#F7F5EF] p-4 space-y-2 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-[#65716B]">{lang === 'en' ? 'Booking ID' : 'بکنگ آئی ڈی'}</span>
            <span dir="ltr" className="font-mono font-semibold text-[#183F32]">
              {booking.bookingRef}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#65716B]">{lang === 'en' ? 'Invoice Number' : 'انوائس نمبر'}</span>
            <span dir="ltr" className="font-mono font-medium text-[#1F2623]">
              {booking.invoiceNumber || `INV-${booking.bookingRef}`}
            </span>
          </div>
          {booking.transactionRef && (
            <div className="flex justify-between gap-2">
              <span className="text-[#65716B]">{lang === 'en' ? 'Transaction Ref' : 'ٹرانزیکشن حوالہ'}</span>
              <span dir="ltr" className="font-mono text-[#1F2623]">
                {booking.transactionRef}
              </span>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span className="text-[#65716B]">{lang === 'en' ? 'Grave' : 'قبر'}</span>
            <span className="font-medium text-[#1F2623]">{booking.deceasedName}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#65716B]">{lang === 'en' ? 'Visiting Session' : 'وزٹنگ سیشن'}</span>
            <span className="font-medium text-[#1F2623] text-end">
              {booking.sessionDate} ({booking.timeSlot})
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#65716B]">{lang === 'en' ? 'Payment Status' : 'ادائیگی کا اسٹیٹس'}</span>
            <span className="font-semibold text-[#183F32]">
              {getPaymentStatusLabel(booking.paymentStatus, lang)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'booking_tracking', bookingId: booking.id })}
            className="h-10 rounded-xl bg-[#183F32] text-[#F7F5EF] text-xs font-semibold"
          >
            {t(lang, 'trackVisit')}
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'invoice', bookingId: booking.id })}
            className="h-10 rounded-xl border border-[#D8C7A2] text-[#183F32] text-xs font-semibold"
          >
            {t(lang, 'viewInvoice')}
          </button>
        </div>
      </div>
    );
  }

  // 22. BOOKING TRACKING SCREEN (Includes Policy-Enforced Cancel & Reschedule)
  if (route.name === 'booking_tracking') {
    const booking = bookings.find((b) => b.id === route.bookingId) ?? bookings[0];
    if (!booking) return null;

    const currentIdx = BOOKING_TRACKING_STEPS.findIndex((s) => s.key === booking.status);
    const canModify =
      booking.status === 'booking_confirmed' ||
      booking.status === 'caretaker_assigned' ||
      booking.status === 'reminder_sent';

    const openSessions = sessions.filter((s) => s.status === 'open');
    const selectedReschedSession =
      openSessions.find((s) => s.id === rescheduleSessionId) ?? openSessions[0];

    const handleConfirmCancel = async () => {
      setCancelBusy(true);
      try {
        const res = await cancelBookingOnServer({
          actorUid: customer.uid,
          bookingRef: booking.bookingRef,
          reason: cancelReason || 'Customer requested cancellation',
        });
        onUpdateSessions(res.sessions);
        await onCancelBooking(booking.id);
        setCancelTargetId(null);
        setCancelReason('');
        setActionMessage(
          lang === 'en'
            ? res.policyMessage
            : 'بکنگ پالیسی کے مطابق منسوخ کر دی گئی اور وقت آزاد کر دیا گیا۔',
        );
      } catch (err) {
        setActionMessage(err instanceof Error ? err.message : 'Cancellation failed.');
      } finally {
        setCancelBusy(false);
      }
    };

    const handleConfirmReschedule = async () => {
      if (!selectedReschedSession) return;
      const slot =
        selectedReschedSession.timeSlots.find((sl) => sl.id === rescheduleSlotId && sl.available) ??
        selectedReschedSession.timeSlots.find((sl) => sl.available);
      if (!slot) return;
      setRescheduleBusy(true);
      try {
        const res = await rescheduleBookingOnServer({
          actorUid: customer.uid,
          bookingRef: booking.bookingRef,
          newSessionId: selectedReschedSession.id,
          newSlotId: slot.id,
        });
        onUpdateSessions(res.sessions);
        await onRescheduleBooking(booking.id, {
          sessionId: res.newSessionId,
          sessionDate: res.newSessionDate,
          timeSlot: res.newTimeSlot,
        });
        setRescheduleTargetId(null);
        setActionMessage(
          lang === 'en'
            ? `Booking rescheduled to ${res.newSessionDate} (${res.newTimeSlot}).`
            : `بکنگ کا نیا وقت ${res.newSessionDate} (${res.newTimeSlot}) مقرر کر دیا گیا ہے۔`,
        );
      } catch (err) {
        setActionMessage(err instanceof Error ? err.message : 'Reschedule failed.');
      } finally {
        setRescheduleBusy(false);
      }
    };

    return (
      <div className="max-w-3xl space-y-4 animate-gentle-reveal">
        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p dir="ltr" className="text-[11px] font-mono text-[#65716B] tabular-nums">
                {booking.bookingRef} · {booking.graveCode}
              </p>
              <h2 className="text-[15px] font-semibold tracking-tight text-[#183F32] mt-0.5">
                {booking.deceasedName}
              </h2>
              <p className="text-xs text-[#65716B]">
                {booking.cemeteryName} · {booking.sessionDate} ({booking.timeSlot})
              </p>
            </div>
            <BookingStatusLabel status={booking.status} lang={lang} />
          </div>

          {actionMessage && (
            <div className="rounded-lg bg-[#183F32]/5 border border-[#183F32]/20 px-3 py-2 text-xs text-[#183F32] font-medium">
              {actionMessage}
            </div>
          )}

          {/* 7-Stage Visit Timeline */}
          <div className="pt-4 border-t border-[#EFE8D8] space-y-3.5">
            {BOOKING_TRACKING_STEPS.map((step, idx) => {
              const reached = booking.status !== 'cancelled' && idx <= currentIdx;
              return (
                <div key={step.key} className="flex items-start gap-3">
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 mt-0.5 ${
                      reached
                        ? 'bg-[#183F32] text-[#F7F5EF]'
                        : 'bg-[#EFE8D8] text-[#65716B]'
                    }`}
                  >
                    {reached ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                  </div>
                  <div className="space-y-0.5">
                    <p
                      className={`text-xs font-semibold ${
                        reached ? 'text-[#183F32]' : 'text-[#65716B]'
                      }`}
                    >
                      {lang === 'en' ? step.en : step.ur}
                    </p>
                    <p className="text-[11px] text-[#414B47] leading-relaxed">
                      {lang === 'en' ? step.descEn : step.descUr}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Caretaker & Action Shortcuts */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-4 border-t border-[#EFE8D8]">
            <button
              type="button"
              onClick={() =>
                onNavigate({
                  name: 'caretaker_details',
                  caretakerId: booking.assignedCaretakerId,
                  bookingId: booking.id,
                })
              }
              className="h-10 rounded-xl border border-[#D8C7A2] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8]/60"
            >
              {lang === 'en' ? 'Caretaker Profile' : 'نگہبان کی تفصیل'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'before_after_gallery', bookingId: booking.id })}
              className="h-10 rounded-xl bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23]"
            >
              {t(lang, 'viewGallery')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'invoice', bookingId: booking.id })}
              className="h-10 rounded-xl border border-[#D8C7A2] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8]/60"
            >
              {t(lang, 'viewInvoice')}
            </button>
          </div>

          {/* Policy-Enforced Reschedule & Cancellation Controls */}
          {canModify && (
            <div className="pt-3 border-t border-[#EFE8D8] space-y-2.5">
              <p className="text-[11px] text-[#65716B]">
                {lang === 'en'
                  ? 'Policy: Bookings may be rescheduled or cancelled free of charge up to 24 hours before the visiting session.'
                  : 'پالیسی: وزٹنگ سیشن سے 24 گھنٹے قبل تک بکنگ کا وقت تبدیل یا منسوخ کیا جا سکتا ہے۔'}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRescheduleTargetId(booking.id);
                    setRescheduleSessionId(openSessions[0]?.id || '');
                    setRescheduleSlotId(
                      openSessions[0]?.timeSlots.find((sl) => sl.available)?.id || '',
                    );
                    setCancelTargetId(null);
                  }}
                  className="h-9 px-3.5 rounded-lg border border-[#183F32] text-[#183F32] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t(lang, 'rescheduleBooking')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCancelTargetId(booking.id);
                    setRescheduleTargetId(null);
                  }}
                  className="h-9 px-3.5 rounded-lg border border-[#9E2A2B]/40 text-[#9E2A2B] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>{t(lang, 'cancelBooking')}</span>
                </button>
              </div>
            </div>
          )}

          {/* Inline Reschedule Panel */}
          {rescheduleTargetId === booking.id && selectedReschedSession && (
            <div className="rounded-xl bg-[#F7F5EF] border border-[#D8C7A2] p-4 space-y-3">
              <p className="text-xs font-semibold text-[#183F32]">
                {lang === 'en' ? 'Choose a New Visiting Session & Slot' : 'نیا وزٹنگ سیشن اور وقت منتخب کریں'}
              </p>
              <select
                value={selectedReschedSession.id}
                onChange={(e) => {
                  setRescheduleSessionId(e.target.value);
                  const nextS = openSessions.find((s) => s.id === e.target.value);
                  setRescheduleSlotId(nextS?.timeSlots.find((sl) => sl.available)?.id || '');
                }}
                className={FIELD_CLASS}
              >
                {openSessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {lang === 'en' ? s.displayDateEn : s.displayDateUr} — {s.cemeteryName}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {selectedReschedSession.timeSlots.map((sl) => (
                  <button
                    key={sl.id}
                    type="button"
                    disabled={!sl.available}
                    onClick={() => setRescheduleSlotId(sl.id)}
                    className={`p-2.5 rounded-lg border text-xs font-medium ${
                      rescheduleSlotId === sl.id
                        ? 'border-[#183F32] bg-[#183F32] text-[#F7F5EF]'
                        : 'border-[#E6DFD1] bg-white text-[#1F2623]'
                    } disabled:opacity-40`}
                  >
                    {lang === 'en' ? sl.labelEn : sl.labelUr}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={rescheduleBusy}
                  onClick={handleConfirmReschedule}
                  className="h-9 px-4 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold"
                >
                  {rescheduleBusy
                    ? lang === 'en'
                      ? 'Saving…'
                      : 'محفوظ ہو رہا ہے…'
                    : lang === 'en'
                      ? 'Confirm New Slot'
                      : 'نئے وقت کی تصدیق کریں'}
                </button>
                <button
                  type="button"
                  onClick={() => setRescheduleTargetId(null)}
                  className="h-9 px-3.5 rounded-lg border border-[#D8C7A2] text-xs font-semibold text-[#414B47]"
                >
                  {lang === 'en' ? 'Dismiss' : 'منسوخ'}
                </button>
              </div>
            </div>
          )}

          {/* Inline Cancellation Confirmation Panel */}
          {cancelTargetId === booking.id && (
            <div className="rounded-xl bg-[#FBF2F2] border border-[#9E2A2B]/30 p-4 space-y-3">
              <p className="text-xs font-semibold text-[#9E2A2B]">
                {lang === 'en' ? 'Confirm Booking Cancellation' : 'بکنگ منسوخی کی تصدیق کریں'}
              </p>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder={
                  lang === 'en' ? 'Optional reason for cancellation' : 'منسوخی کی وجہ (اختیاری)'
                }
                className={FIELD_CLASS}
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={cancelBusy}
                  onClick={handleConfirmCancel}
                  className="h-9 px-4 rounded-lg bg-[#9E2A2B] text-white text-xs font-semibold"
                >
                  {cancelBusy
                    ? lang === 'en'
                      ? 'Cancelling…'
                      : 'منسوخ ہو رہا ہے…'
                    : lang === 'en'
                      ? 'Confirm Cancellation'
                      : 'منسوخی کی تصدیق کریں'}
                </button>
                <button
                  type="button"
                  onClick={() => setCancelTargetId(null)}
                  className="h-9 px-3.5 rounded-lg bg-white border border-[#E6DFD1] text-xs font-semibold text-[#414B47]"
                >
                  {lang === 'en' ? 'Keep Booking' : 'بکنگ برقرار رکھیں'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 23. BEFORE AND AFTER GALLERY (Prompt 10 — Private Evidence + Comparison + Completion Gate)
  if (route.name === 'before_after_gallery') {
    const booking = bookings.find((b) => b.id === route.bookingId) ?? bookings[0];
    if (!booking) return null;

    const evidenceComplete =
      Boolean(booking.beforePhotoUrl && booking.afterPhotoUrl) &&
      (booking.status === 'photos_uploaded' || booking.status === 'service_completed');

    const handleDownloadImage = (url: string, label: string) => {
      const a = document.createElement('a');
      a.href = url;
      a.download = `${booking.bookingRef}-${label}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    };

    return (
      <div className="max-w-3xl space-y-4 animate-gentle-reveal">
        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p dir="ltr" className="text-[11px] font-mono text-[#65716B] tabular-nums">
                {booking.bookingRef} · {booking.graveCode}
              </p>
              <h2 className="text-[15px] font-semibold tracking-tight text-[#183F32] mt-0.5">
                {booking.deceasedName}
              </h2>
              <p className="text-xs text-[#65716B]">
                {booking.cemeteryName} · {booking.sessionDate}
              </p>
            </div>
            {evidenceComplete && (
              <div className="inline-flex items-center gap-1 p-1 bg-[#EFE8D8] rounded-xl text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setGalleryMode('slider')}
                  className={`px-3 py-1 rounded-lg ${
                    galleryMode === 'slider' ? 'bg-white text-[#183F32] shadow-sm' : 'text-[#414B47]'
                  }`}
                >
                  {lang === 'en' ? 'Compare' : 'موازنہ'}
                </button>
                <button
                  type="button"
                  onClick={() => setGalleryMode('side')}
                  className={`px-3 py-1 rounded-lg ${
                    galleryMode === 'side' ? 'bg-white text-[#183F32] shadow-sm' : 'text-[#414B47]'
                  }`}
                >
                  {lang === 'en' ? 'Side by Side' : 'ساتھ ساتھ'}
                </button>
              </div>
            )}
          </div>

          {/* Private Storage Scoped Token Banner */}
          <div className="rounded-lg bg-[#F7F5EF] border border-[#E6DFD1] px-3 py-2.5 flex items-center justify-between gap-2 text-[11px] text-[#414B47]">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="w-4 h-4 text-[#183F32] shrink-0" />
              <span className="truncate">
                {mediaLoading
                  ? lang === 'en'
                    ? 'Authorizing temporary private media access…'
                    : 'نجی تصاویر تک عارضی محفوظ رسائی حاصل کی جا رہی ہے…'
                  : lang === 'en'
                    ? `Private Storage · Scoped temporary access (${mediaTokenInfo?.ttlMinutes ?? 15} min TTL)`
                    : `نجی اسٹوریج · عارضی محفوظ رسائی (${mediaTokenInfo?.ttlMinutes ?? 15} منٹ)`}
              </span>
            </div>
            <span dir="ltr" className="font-mono text-[#65716B] shrink-0">
              {booking.caretakerCode || 'CT-KHI-014'}
            </span>
          </div>

          {/* Media Loading Skeleton, Pending Upload Gate, or Comparison View */}
          {mediaLoading ? (
            <div className="aspect-[16/10] rounded-xl bg-[#EFE8D8] animate-pulse flex items-center justify-center text-xs text-[#65716B]">
              {lang === 'en' ? 'Loading encrypted family gallery…' : 'نجی گیلری لوڈ ہو رہی ہے…'}
            </div>
          ) : !evidenceComplete ? (
            <div className="rounded-xl bg-[#F7F5EF] border border-[#D8C7A2] p-5 text-center space-y-2.5">
              <Clock className="w-6 h-6 text-[#183F32] mx-auto" />
              <h3 className="text-sm font-semibold text-[#183F32]">
                {lang === 'en'
                  ? 'Awaiting Caretaker Before & After Upload'
                  : 'نگہبان کی جانب سے تصاویر اپ لوڈ ہونے کا انتظار ہے'}
              </h3>
              <p className="text-xs text-[#414B47] max-w-md mx-auto leading-relaxed">
                {lang === 'en'
                  ? 'This booking has not yet been marked complete. Your assigned caretaker must upload private arrival (before) and completion (after) photographs with completion notes before the visit can be finalized.'
                  : 'یہ وزٹ ابھی مکمل نہیں ہوا۔ متعین نگہبان کی جانب سے پہلے اور بعد کی تصاویر اور رپورٹ اپ لوڈ ہونے کے بعد آپ انہیں یہاں دیکھ سکیں گے۔'}
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-1 text-[11px] text-[#65716B]">
                <span>• {lang === 'en' ? 'Before Photo: Pending' : 'پہلے کی تصویر: زیرِ التواء'}</span>
                <span>• {lang === 'en' ? 'After Photo: Pending' : 'بعد کی تصویر: زیرِ التواء'}</span>
                <span>• {lang === 'en' ? 'Completion Notes: Pending' : 'رپورٹ: زیرِ التواء'}</span>
              </div>
            </div>
          ) : galleryMode === 'slider' ? (
            <div dir="ltr" className="space-y-2.5">
              <div className="relative aspect-[16/10] rounded-xl overflow-hidden bg-[#EFE8D8] border border-[#E6DFD1] select-none">
                <SafeImage
                  src={booking.afterPhotoUrl || IMAGES.afterCare}
                  alt="After care"
                  className="w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - comparePosition}% 0 0)` }}
                >
                  <SafeImage
                    src={booking.beforePhotoUrl || IMAGES.beforeCare}
                    alt="Before care"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-white shadow"
                  style={{ left: `${comparePosition}%` }}
                />
                <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-md bg-black/65 text-white text-[11px] font-semibold">
                  {lang === 'en' ? 'Before Service' : 'خدمت سے پہلے'}
                </span>
                <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-md bg-[#183F32]/90 text-[#F7F5EF] text-[11px] font-semibold">
                  {lang === 'en' ? 'After Service' : 'خدمت کے بعد'}
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={95}
                value={comparePosition}
                onChange={(e) => setComparePosition(Number(e.target.value))}
                aria-label="Before and after comparison slider"
                className="w-full accent-[#183F32]"
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#EFE8D8]">
                  <SafeImage
                    src={booking.beforePhotoUrl || IMAGES.beforeCare}
                    alt="Before care"
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-xs font-medium text-[#65716B]">
                  {lang === 'en' ? 'Before Service' : 'صفائی سے پہلے'} ·{' '}
                  {booking.evidenceBeforeUploadedAt || booking.sessionDate}
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#EFE8D8]">
                  <SafeImage
                    src={booking.afterPhotoUrl || IMAGES.afterCare}
                    alt="After care"
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-xs font-semibold text-[#183F32]">
                  {lang === 'en' ? 'After Service & Flowers' : 'صفائی اور پھولوں کے بعد'} ·{' '}
                  {booking.evidenceAfterUploadedAt || booking.sessionDate}
                </p>
              </div>
            </div>
          )}

          {/* Evidence Metadata: Before / After Timestamps, Caretaker Ref & Completion Notes */}
          {evidenceComplete && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#EFE8D8] text-xs">
                <div className="rounded-lg bg-[#F7F5EF] p-3 space-y-1">
                  <p className="font-semibold text-[#183F32]">
                    {lang === 'en' ? 'Before Service Evidence' : 'خدمت سے پہلے کے شواہد'}
                  </p>
                  <p className="text-[11px] text-[#414B47]">
                    {lang === 'en' ? 'Uploaded:' : 'اپ لوڈ کا وقت:'}{' '}
                    {booking.evidenceBeforeUploadedAt || `${booking.sessionDate}, 07:45 AM PKT`}
                  </p>
                  <p className="text-[11px] text-[#65716B]">
                    {lang === 'en' ? 'Grave Ref:' : 'قبر حوالہ:'}{' '}
                    <span dir="ltr" className="font-mono">
                      {booking.graveCode}
                    </span>
                  </p>
                </div>
                <div className="rounded-lg bg-[#F7F5EF] p-3 space-y-1">
                  <p className="font-semibold text-[#183F32]">
                    {lang === 'en' ? 'After Service Evidence' : 'خدمت کے بعد کے شواہد'}
                  </p>
                  <p className="text-[11px] text-[#414B47]">
                    {lang === 'en' ? 'Uploaded:' : 'اپ لوڈ کا وقت:'}{' '}
                    {booking.evidenceAfterUploadedAt || `${booking.sessionDate}, 08:55 AM PKT`}
                  </p>
                  <p className="text-[11px] text-[#65716B]">
                    {lang === 'en' ? 'Caretaker:' : 'نگہبان:'} {booking.assignedCaretakerName} (
                    <span dir="ltr" className="font-mono">
                      {booking.caretakerCode || 'CT-KHI-014'}
                    </span>
                    )
                  </p>
                </div>
              </div>

              {/* Caretaker Completion Notes + Verification Checklist */}
              <div className="rounded-xl bg-[#F7F5EF] p-3.5 space-y-2 text-xs">
                <p className="font-semibold text-[#183F32]">
                  {lang === 'en' ? 'Caretaker Completion Notes' : 'نگہبان کی تکمیلی رپورٹ'}
                </p>
                <p className="text-[#414B47] leading-relaxed">
                  {lang === 'en'
                    ? booking.completionNotes ||
                      'All requested cleaning, marble washing, and fresh rose-petal & motia placement completed respectfully.'
                    : booking.completionNotesUr ||
                      'تمام مطلوبہ صفائی، دھلائی اور تازہ پھول احترام کے ساتھ پیش کر دیے گئے۔'}
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1.5 border-t border-[#E6DFD1] text-[11px] text-[#183F32]">
                  <span className="inline-flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    {lang === 'en' ? 'Before Photo Verified' : 'پہلے کی تصویر تصدیق شدہ'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    {lang === 'en' ? 'After Photo Verified' : 'بعد کی تصویر تصدیق شدہ'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    {lang === 'en'
                      ? 'Completion Requirements Satisfied'
                      : 'تکمیل کی تمام شرائط پوری ہوئیں'}
                  </span>
                </div>
              </div>
            </>
          )}

          {/* Permitted Media Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            {evidenceComplete && (
              <button
                type="button"
                onClick={() =>
                  handleDownloadImage(booking.afterPhotoUrl || IMAGES.afterCare, 'after-care')
                }
                className="h-10 rounded-xl border border-[#D8C7A2] text-[#183F32] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#EFE8D8]/60"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{lang === 'en' ? 'Download Photo' : 'تصویر ڈاؤن لوڈ'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate({ name: 'video_updates', bookingId: booking.id })}
              className="h-10 rounded-xl bg-[#183F32] text-[#F7F5EF] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Film className="w-3.5 h-3.5" />
              <span>{t(lang, 'videoUpdates')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'service_history', graveId: booking.graveDocId })}
              className="h-10 rounded-xl border border-[#D8C7A2] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8]/60"
            >
              {t(lang, 'viewServiceHistory')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 24. VIDEO UPDATES SCREEN (Prompt 10)
  if (route.name === 'video_updates') {
    const booking = bookings.find((b) => b.id === route.bookingId) ?? bookings[0];
    if (!booking) return null;

    const hasVideoReady =
      Boolean(booking.afterPhotoUrl) &&
      (booking.status === 'photos_uploaded' || booking.status === 'service_completed');

    return (
      <div className="max-w-3xl space-y-4 animate-gentle-reveal">
        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-4">
          <div>
            <p dir="ltr" className="text-[11px] font-mono text-[#65716B] tabular-nums">
              {booking.bookingRef} · {booking.graveCode}
            </p>
            <h2 className="text-[15px] font-semibold tracking-tight text-[#183F32] mt-0.5">
              {lang === 'en' ? 'Completion Walkthrough Video' : 'مکمل وزٹ کی ویڈیو'}
            </h2>
            <p className="text-xs text-[#65716B]">
              {booking.deceasedName} · {booking.cemeteryName} ·{' '}
              {booking.evidenceAfterUploadedAt || booking.sessionDate}
            </p>
          </div>

          {!hasVideoReady ? (
            <div className="rounded-xl bg-[#F7F5EF] border border-[#D8C7A2] p-6 text-center space-y-2">
              <Film className="w-6 h-6 text-[#183F32] mx-auto" />
              <h3 className="text-sm font-semibold text-[#183F32]">
                {lang === 'en'
                  ? 'Walkthrough Video Pending Visit Completion'
                  : 'وزٹ مکمل ہونے کے بعد ویڈیو دستیاب ہوگی'}
              </h3>
              <p className="text-xs text-[#414B47] max-w-md mx-auto leading-relaxed">
                {lang === 'en'
                  ? 'Once your assigned caretaker completes the visit and uploads the private walkthrough clip, it will appear here with temporary authenticated playback.'
                  : 'جب آپ کے متعین نگہبان وزٹ مکمل کر کے ویڈیو اپ لوڈ کر دیں گے تو آپ اسے یہاں نجی طور پر دیکھ سکیں گے۔'}
              </p>
            </div>
          ) : (
            <div className="relative aspect-video rounded-xl overflow-hidden bg-[#183F32] border border-[#E6DFD1]">
              <SafeImage
                src={videoProgress > 50 ? IMAGES.flowerOffering : IMAGES.afterCare}
                alt="Grave walkthrough video frame"
                className={`w-full h-full object-cover transition-transform duration-700 ${
                  videoPlaying ? 'scale-105' : 'scale-100'
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent flex flex-col justify-between p-3.5">
                <div className="flex items-center justify-between text-[11px] text-[#F7F5EF]">
                  <span className="px-2 py-0.5 rounded bg-black/50 font-mono">
                    {booking.caretakerCode || 'CT-KHI-014'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-black/50 tabular-nums">
                    {booking.videoDuration || '01:18'} · HD
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setVideoPlaying((p) => !p)}
                    aria-label={videoPlaying ? 'Pause video' : 'Play video'}
                    className="w-10 h-10 rounded-full bg-[#F7F5EF] text-[#183F32] flex items-center justify-center shadow hover:bg-[#D8C7A2] transition-colors shrink-0"
                  >
                    {videoPlaying ? (
                      <Pause className="w-4 h-4" />
                    ) : (
                      <Play className="w-4 h-4 ms-0.5" />
                    )}
                  </button>
                  <div className="flex-1 space-y-1">
                    <div className="h-1.5 rounded-full bg-white/30 overflow-hidden">
                      <div
                        className="h-full bg-[#D8C7A2] transition-all"
                        style={{ width: `${videoProgress}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-[#F7F5EF]/85 tabular-nums">
                      <span>
                        {videoPlaying
                          ? lang === 'en'
                            ? 'Playing private walkthrough…'
                            : 'نجی ویڈیو چل رہی ہے…'
                          : lang === 'en'
                            ? 'Private authenticated stream'
                            : 'نجی محفوظ ویڈیو'}
                      </span>
                      <span>{booking.videoDuration || '01:18'}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate({ name: 'before_after_gallery', bookingId: booking.id })}
              className="flex-1 h-10 rounded-xl bg-[#183F32] text-[#F7F5EF] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>{t(lang, 'viewGallery')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'booking_tracking', bookingId: booking.id })}
              className="flex-1 h-10 rounded-xl border border-[#D8C7A2] text-[#183F32] text-xs font-semibold"
            >
              {t(lang, 'trackVisit')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 28. MY BOOKINGS SCREEN
  if (route.name === 'my_bookings') {
    const active = bookings.filter(
      (b) => b.status !== 'photos_uploaded' && b.status !== 'cancelled',
    );
    const past = bookings.filter(
      (b) => b.status === 'photos_uploaded' || b.status === 'cancelled',
    );

    return (
      <div className="space-y-5 animate-gentle-reveal max-w-4xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-[#183F32]">
              {t(lang, 'tabBookings')}
            </h2>
            <p className="text-xs text-[#414B47]">
              {lang === 'en'
                ? 'Manage scheduled Karachi visits, reschedule or cancel within policy, inspect galleries, and download PDF invoices.'
                : 'مقررہ وزٹس کا انتظام کریں، وقت تبدیل یا منسوخ کریں، تصاویر دیکھیں اور پی ڈی ایف انوائس ڈاؤن لوڈ کریں۔'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'visiting_sessions' })}
            className="h-9 px-3.5 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold whitespace-nowrap shrink-0"
          >
            {t(lang, 'bookAService')}
          </button>
        </div>

        {/* Active Bookings */}
        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-[#183F32]">
            {lang === 'en' ? `Upcoming Visits (${active.length})` : `آئندہ وزٹس (${active.length})`}
          </h3>
          {active.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#E6DFD1] p-5 text-center space-y-2.5">
              <p className="text-xs text-[#414B47]">
                {lang === 'en'
                  ? 'No active visits scheduled right now.'
                  : 'اس وقت کوئی آئندہ وزٹ شیڈول نہیں ہے۔'}
              </p>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'visiting_sessions' })}
                className="h-9 px-4 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold"
              >
                {t(lang, 'selectDate')}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {active.map((b) => (
                <div
                  key={b.id}
                  className="bg-white rounded-xl border border-[#E6DFD1] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span dir="ltr" className="text-[11px] font-mono text-[#65716B] tabular-nums">
                      {b.bookingRef} · {b.graveCode}
                    </span>
                    <BookingStatusLabel status={b.status} lang={lang} />
                  </div>
                  <div>
                    <h4 className="text-[14px] font-semibold text-[#1F2623]">{b.deceasedName}</h4>
                    <p className="text-xs text-[#65716B]">
                      {b.cemeteryName} · {b.sessionDate} ({b.timeSlot})
                    </p>
                    <p className="text-[11px] text-[#414B47] mt-1">
                      {b.serviceNames.join(' · ')} —{' '}
                      <strong dir="ltr" className="text-[#183F32]">
                        {formatCurrency(b.totalPkr, settings.currency)}
                      </strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-2.5 border-t border-[#EFE8D8]">
                    <button
                      type="button"
                      onClick={() => onNavigate({ name: 'booking_tracking', bookingId: b.id })}
                      className="h-9 px-3.5 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold"
                    >
                      {t(lang, 'trackVisit')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate({ name: 'chat' })}
                      className="h-9 px-3.5 rounded-lg border border-[#D8C7A2] text-[#183F32] text-xs font-semibold"
                    >
                      {t(lang, 'messageCaretaker')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate({ name: 'invoice', bookingId: b.id })}
                      className="h-9 px-3.5 rounded-lg border border-[#D8C7A2] text-[#183F32] text-xs font-semibold"
                    >
                      {t(lang, 'viewInvoice')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Completed & Past History */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#183F32]">
              {lang === 'en' ? `Completed & History (${past.length})` : `مکمل اور سابقہ (${past.length})`}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'service_history' })}
              className="text-xs font-semibold text-[#183F32] hover:underline"
            >
              {t(lang, 'viewServiceHistory')}
            </button>
          </div>
          {past.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 text-xs text-[#65716B]">
              {lang === 'en'
                ? 'Completed visits and private photo archives will appear here.'
                : 'مکمل ہونے والے وزٹس اور تصاویر کا ریکارڈ یہاں نظر آئے گا۔'}
            </div>
          ) : (
            <div className="space-y-3">
              {past.map((b) => (
                <div
                  key={b.id}
                  className="bg-white rounded-xl border border-[#E6DFD1] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span dir="ltr" className="text-[11px] font-mono text-[#65716B] tabular-nums">
                      {b.bookingRef} · {b.sessionDate}
                    </span>
                    <BookingStatusLabel status={b.status} lang={lang} />
                  </div>
                  <h4 className="text-[14px] font-semibold text-[#1F2623]">{b.deceasedName}</h4>
                  <p className="text-xs text-[#414B47]">{b.serviceNames.join(' · ')}</p>
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-[#EFE8D8]">
                    {b.status !== 'cancelled' && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate({ name: 'before_after_gallery', bookingId: b.id })
                          }
                          className="h-9 px-3.5 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold"
                        >
                          {t(lang, 'viewGallery')}
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate({ name: 'video_updates', bookingId: b.id })}
                          className="h-9 px-3.5 rounded-lg border border-[#D8C7A2] text-[#183F32] text-xs font-semibold"
                        >
                          {t(lang, 'videoUpdates')}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onNavigate({ name: 'invoice', bookingId: b.id })}
                      className="h-9 px-3.5 rounded-lg border border-[#D8C7A2] text-[#183F32] text-xs font-semibold"
                    >
                      {t(lang, 'viewInvoice')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  // 29. SERVICE HISTORY SCREEN
  if (route.name === 'service_history') {
    const filtered = route.graveId
      ? bookings.filter((b) => b.graveDocId === route.graveId)
      : bookings;

    return (
      <div className="max-w-3xl space-y-4 animate-gentle-reveal">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-[#183F32]">
            {t(lang, 'viewServiceHistory')}
          </h2>
          <p className="text-xs text-[#414B47]">
            {lang === 'en'
              ? 'Chronological archive of every maintenance visit, before-and-after album, and retained invoice.'
              : 'ہر دیکھ بھال کے وزٹ، تصاویر اور انوائس کا مکمل تاریخی ریکارڈ۔'}
          </p>
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#E6DFD1] p-6 text-center text-xs text-[#65716B]">
            {lang === 'en'
              ? 'No maintenance history recorded for this grave yet.'
              : 'اس قبر کے لیے ابھی کوئی سروس ہسٹری موجود نہیں ہے۔'}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((b) => (
              <div
                key={b.id}
                className="bg-white rounded-xl border border-[#E6DFD1] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-[11px] text-[#65716B] tabular-nums">
                    <span dir="ltr" className="font-mono">
                      {b.bookingRef}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{b.sessionDate}</span>
                  </div>
                  <h3 className="text-[14px] font-semibold text-[#1F2623]">{b.deceasedName}</h3>
                  <p className="text-xs text-[#414B47]">{b.serviceNames.join(', ')}</p>
                  <BookingStatusLabel status={b.status} lang={lang} />
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'before_after_gallery', bookingId: b.id })}
                    className="h-9 px-3.5 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold"
                  >
                    {lang === 'en' ? 'Photos' : 'تصاویر'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'invoice', bookingId: b.id })}
                    className="h-9 px-3.5 rounded-lg border border-[#D8C7A2] text-[#183F32] text-xs font-semibold"
                  >
                    {lang === 'en' ? 'Invoice' : 'رسید'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // 30. INVOICE SCREEN (Prompt 9 — Complete Details + Downloadable PDF Invoice)
  if (route.name === 'invoice') {
    const booking = bookings.find((b) => b.id === route.bookingId) ?? bookings[0];
    if (!booking) return null;

    // Always prioritize frozen booking price snapshots so future Admin price edits NEVER alter historical invoices
    const snapshotLines =
      booking.serviceSnapshots && booking.serviceSnapshots.length > 0
        ? booking.serviceSnapshots.map((s) => ({
            key: `${s.serviceId}-v${s.version}`,
            titleEn: s.titleEn,
            titleUr: s.titleUr || s.titleEn,
            pricePkr: s.pricePkr,
            version: s.version,
          }))
        : services
            .filter((s) => booking.serviceIds.includes(s.id))
            .map((s) => ({
              key: s.id,
              titleEn: s.titleEn,
              titleUr: s.titleUr,
              pricePkr: s.pricePkr,
              version: s.version || 1,
            }));

    const subtotalPkr =
      booking.subtotalPkr ??
      (snapshotLines.reduce((sum, s) => sum + s.pricePkr, 0) || booking.totalPkr);
    const additionalPkr = booking.additionalChargesPkr ?? 0;
    const discountPkr = booking.discountPkr ?? 0;
    const taxPkr =
      booking.taxPkr ??
      Math.max(0, booking.totalPkr - (subtotalPkr + additionalPkr - discountPkr));
    const invoiceNo = booking.invoiceNumber || `INV-${booking.bookingRef}`;
    const txRef = booking.transactionRef || `REF-${booking.bookingRef}`;
    const payDate = booking.paymentDate || booking.createdAt;
    const payStatusLabel = getPaymentStatusLabel(booking.paymentStatus, lang);

    const handleDownloadPdf = async () => {
      setDownloadingPdf(true);
      setPdfNotice(null);
      try {
        await downloadInvoicePdf(
          customer.uid,
          {
            invoiceNumber: invoiceNo,
            bookingRef: booking.bookingRef,
            graveCode: booking.graveCode,
            customerName: customer.fullName,
            customerEmail: customer.email,
            countryOfResidence: customer.countryOfResidence,
            deceasedName: booking.deceasedName,
            cemeteryName: booking.cemeteryName,
            cemeteryAddress: booking.cemeteryAddress || `${booking.city}, Pakistan`,
            city: booking.city,
            sessionDate: booking.sessionDate,
            timeSlot: booking.timeSlot,
            items:
              snapshotLines.length > 0
                ? snapshotLines.map((s) => ({ name: s.titleEn, pricePkr: s.pricePkr }))
                : booking.serviceNames.map((name) => ({ name, pricePkr: 0 })),
            subtotalPkr,
            additionalChargesPkr: additionalPkr,
            additionalChargesLabel: booking.additionalChargesLabel || 'Additional Logistics',
            taxPkr,
            discountPkr,
            totalPkr: booking.totalPkr,
            currency: booking.currency || settings.currency,
            transactionRef: txRef,
            paymentDate: payDate,
            paymentStatus: getPaymentStatusLabel(booking.paymentStatus, 'en'),
            paymentMethodLabel: booking.paymentMethodLabel || 'Simulated Checkout',
            isSimulated: booking.isSimulatedPayment !== false,
          },
          `GraveCare-Invoice-${booking.bookingRef}.pdf`,
        );
        setPdfNotice(
          lang === 'en'
            ? `Downloaded ${invoiceNo}.pdf`
            : `پی ڈی ایف انوائس (${invoiceNo}) ڈاؤن لوڈ ہو گئی۔`,
        );
      } catch (err) {
        setPdfNotice(
          err instanceof Error ? err.message : 'Could not download PDF invoice.',
        );
      } finally {
        setDownloadingPdf(false);
      }
    };

    return (
      <div className="max-w-2xl mx-auto space-y-4 animate-gentle-reveal">
        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#EFE8D8]">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-[#183F32]">
                {t(lang, 'brand')}
              </h2>
              <p className="text-xs text-[#65716B] mt-0.5">
                {lang === 'en' ? 'Official Service Invoice' : 'باقاعدہ سروس انوائس'}
              </p>
            </div>
            <div className="text-end text-xs tabular-nums">
              <p dir="ltr" className="font-mono font-semibold text-[#183F32]">
                {invoiceNo}
              </p>
              <p className="text-[11px] text-[#65716B] mt-0.5">
                {lang === 'en' ? 'Payment Date:' : 'تاریخِ ادائیگی:'} {payDate}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-0.5">
              <p className="font-semibold text-[#183F32]">
                {lang === 'en' ? 'Customer Details' : 'کسٹمر کی تفصیل'}
              </p>
              <p className="font-semibold text-[#1F2623]">{customer.fullName}</p>
              <p dir="ltr" className="text-[#414B47] text-start">
                {customer.email}
              </p>
              <p className="text-[#414B47]">{customer.countryOfResidence}</p>
            </div>
            <div className="space-y-0.5">
              <p className="font-semibold text-[#183F32]">
                {lang === 'en' ? 'Grave & Cemetery Details' : 'قبر اور قبرستان کی تفصیل'}
              </p>
              <p className="font-semibold text-[#1F2623]">{booking.deceasedName}</p>
              <p dir="ltr" className="font-mono text-[#65716B] text-start">
                {booking.graveCode} · {booking.bookingRef}
              </p>
              <p className="text-[#414B47]">{booking.cemeteryName}</p>
              {booking.cemeteryAddress && (
                <p className="text-[11px] text-[#65716B]">{booking.cemeteryAddress}</p>
              )}
              <p className="text-[#414B47]">
                {booking.sessionDate} · {booking.timeSlot}
              </p>
            </div>
          </div>

          {/* Itemized Services (Frozen Price Snapshot) */}
          <div className="border-t border-b border-[#EFE8D8] py-3.5 space-y-2 text-xs">
            {snapshotLines.length > 0
              ? snapshotLines.map((s) => (
                  <div key={s.key} className="flex justify-between tabular-nums">
                    <span className="text-[#414B47]">
                      {lang === 'en' ? s.titleEn : s.titleUr}
                      {booking.serviceSnapshots && booking.serviceSnapshots.length > 0 ? (
                        <span className="ms-1.5 text-[10px] font-mono text-[#65716B]">
                          v{s.version}
                        </span>
                      ) : null}
                    </span>
                    <span dir="ltr" className="font-medium text-[#1F2623]">
                      {formatCurrency(s.pricePkr, settings.currency)}
                    </span>
                  </div>
                ))
              : booking.serviceNames.map((n, i) => (
                  <div key={i} className="flex justify-between">
                    <span className="text-[#414B47]">{n}</span>
                  </div>
                ))}
            {additionalPkr > 0 && (
              <div className="flex justify-between text-[#414B47] tabular-nums pt-1">
                <span>{booking.additionalChargesLabel || 'Additional Charges'}</span>
                <span dir="ltr">{formatCurrency(additionalPkr, settings.currency)}</span>
              </div>
            )}
            {discountPkr > 0 && (
              <div className="flex justify-between text-[#183F32] tabular-nums">
                <span>{lang === 'en' ? 'Family Discount' : 'ڈسکاؤنٹ'}</span>
                <span dir="ltr">- {formatCurrency(discountPkr, settings.currency)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#414B47] tabular-nums">
              <span>{lang === 'en' ? 'Applicable Tax (5% SST)' : 'لاگو ٹیکس (5%)'}</span>
              <span dir="ltr">{formatCurrency(taxPkr, settings.currency)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between text-sm font-semibold text-[#183F32] tabular-nums">
            <span>
              {lang === 'en' ? 'Total Amount' : 'کل رقم'} ({settings.currency})
            </span>
            <span dir="ltr">{formatCurrency(booking.totalPkr, settings.currency)}</span>
          </div>

          <div className="rounded-xl bg-[#F7F5EF] p-3.5 space-y-1.5 text-xs text-[#414B47]">
            <div className="flex justify-between gap-2">
              <span className="text-[#65716B]">{lang === 'en' ? 'Transaction Reference' : 'ٹرانزیکشن حوالہ'}</span>
              <span dir="ltr" className="font-mono font-semibold text-[#1F2623]">
                {txRef}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#65716B]">{lang === 'en' ? 'Payment Status' : 'ادائیگی کا اسٹیٹس'}</span>
              <span className="font-semibold text-[#183F32]">{payStatusLabel}</span>
            </div>
            {booking.paymentMethodLabel && (
              <div className="flex justify-between gap-2">
                <span className="text-[#65716B]">{lang === 'en' ? 'Method' : 'طریقہ'}</span>
                <span>{booking.paymentMethodLabel}</span>
              </div>
            )}
          </div>

          {pdfNotice && (
            <div className="rounded-lg bg-[#183F32]/5 border border-[#183F32]/20 px-3 py-2 text-xs text-[#183F32] flex items-center gap-2">
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>{pdfNotice}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={handleDownloadPdf}
              className="flex-1 h-10 rounded-xl bg-[#183F32] text-[#F7F5EF] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#112D23] disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {downloadingPdf
                  ? lang === 'en'
                    ? 'Generating PDF…'
                    : 'پی ڈی ایف بن رہی ہے…'
                  : t(lang, 'downloadPdfInvoice')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-10 px-4 rounded-xl border border-[#D8C7A2] text-[#183F32] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#EFE8D8]/60"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === 'en' ? 'Print' : 'پرنٹ'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
