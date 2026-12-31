import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Mail,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { CustomerProfile, Language, ScreenRoute } from '../types/app';
import { t } from '../data/i18n';
import { COUNTRY_CODES, IMAGES } from '../data/catalog';
import { BrandEmblem, SafeImage } from '../components/BrandEmblem';
import { FIELD_CLASS, LABEL_CLASS } from '../lib/formStyles';
import {
  submitContactAdministratorNotification,
  submitGuestSupportTicket,
  submitLoginHoldNotification,
} from '../lib/firestoreService';

const LOGIN_ATTEMPTS_STORAGE_KEY = 'grave_care_login_attempts_v1';
type LoginAttemptMap = Record<string, { count: number; held: boolean }>;

function loadLoginAttempts(): LoginAttemptMap {
  try {
    const raw = localStorage.getItem(LOGIN_ATTEMPTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as LoginAttemptMap) : {};
  } catch {
    return {};
  }
}

function saveLoginAttempts(map: LoginAttemptMap): void {
  try {
    localStorage.setItem(LOGIN_ATTEMPTS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

interface PreAuthProps {
  route: ScreenRoute;
  lang: Language;
  isSignedIn?: boolean;
  pendingProfile: CustomerProfile | null;
  authError: string | null;
  authLoading: boolean;
  onNavigate: (route: ScreenRoute) => void;
  onToggleLanguage: () => void;
  onSetLanguage: (lang: Language) => void;
  onGoogleSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<{ ok: boolean; isCredentialError?: boolean }>;
  onEmailRegister: (data: {
    fullName: string;
    email: string;
    countryCode: string;
    mobileNumber: string;
    internationalMobileNumber?: string;
    whatsappNumber: string;
    countryOfResidence: string;
    preferredLanguage: Language;
    password: string;
  }) => Promise<void>;
  onResetPassword: (email: string) => Promise<string>;
  onResendVerificationEmail?: () => Promise<string>;
  onCheckEmailVerification?: () => Promise<boolean>;
  onSendMobileOtp?: (e164Phone: string) => Promise<{ sent: boolean; message: string }>;
  onVerifyMobileOtp?: (code: string) => Promise<{ verified: boolean; message: string }>;
  onEnterDemoMode: () => void;
  onProceedAfterVerification: () => void;
}

interface PasswordStrengthResult {
  score: number;
  levelEn: string;
  levelUr: string;
  barClass: string;
  textClass: string;
  isStrong: boolean;
  hasLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
  hasSymbol: boolean;
}

function getPasswordStrength(password: string): PasswordStrengthResult {
  const hasLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSymbol = /[^A-Za-z0-9\s]/.test(password);

  const checksPassed = [hasLength, hasUpper, hasLower, hasNumber, hasSymbol].filter(Boolean).length;
  const isStrong = checksPassed === 5;

  if (password.length === 0) {
    return {
      score: 0,
      levelEn: 'Simple to Strong',
      levelUr: 'سادہ سے مضبوط',
      barClass: 'bg-[#E6DFD1]',
      textClass: 'text-[#65716B]',
      isStrong: false,
      hasLength,
      hasUpper,
      hasLower,
      hasNumber,
      hasSymbol,
    };
  }
  if (checksPassed <= 1) {
    return {
      score: 1,
      levelEn: 'Simple',
      levelUr: 'سادہ',
      barClass: 'bg-[#9E2A2B]',
      textClass: 'text-[#9E2A2B]',
      isStrong: false,
      hasLength,
      hasUpper,
      hasLower,
      hasNumber,
      hasSymbol,
    };
  }
  if (checksPassed === 2) {
    return {
      score: 2,
      levelEn: 'Weak',
      levelUr: 'کمزور',
      barClass: 'bg-amber-500',
      textClass: 'text-amber-700',
      isStrong: false,
      hasLength,
      hasUpper,
      hasLower,
      hasNumber,
      hasSymbol,
    };
  }
  if (checksPassed <= 4) {
    return {
      score: 3,
      levelEn: 'Medium',
      levelUr: 'درمیانہ',
      barClass: 'bg-emerald-500',
      textClass: 'text-emerald-700',
      isStrong: false,
      hasLength,
      hasUpper,
      hasLower,
      hasNumber,
      hasSymbol,
    };
  }
  return {
    score: 4,
    levelEn: 'Strong',
    levelUr: 'مضبوط',
    barClass: 'bg-[#183F32]',
    textClass: 'text-[#183F32]',
    isStrong: true,
    hasLength,
    hasUpper,
    hasLower,
    hasNumber,
    hasSymbol,
  };
}

export function PreAuthScreens({
  route,
  lang,
  isSignedIn = false,
  pendingProfile,
  authError,
  authLoading,
  onNavigate,
  onToggleLanguage,
  onSetLanguage,
  onGoogleSignIn,
  onEmailSignIn,
  onEmailRegister,
  onResetPassword,
  onResendVerificationEmail,
  onCheckEmailVerification,
  onSendMobileOtp,
  onVerifyMobileOtp,
  onEnterDemoMode,
  onProceedAfterVerification,
}: PreAuthProps) {
  const isRtl = lang === 'ur';
  const NextArrow = isRtl ? ArrowLeft : ArrowRight;
  const BackArrow = isRtl ? ArrowRight : ArrowLeft;

  // Onboarding step & touch swipe state
  const [onboardingIdx, setOnboardingIdx] = useState(
    route.name === 'onboarding' ? route.step ?? 0 : 0,
  );
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  useEffect(() => {
    if (route.name === 'onboarding' && typeof route.step === 'number') {
      setOnboardingIdx(route.step);
    }
  }, [route]);

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [loginFormError, setLoginFormError] = useState('');
  const [attemptMap, setAttemptMap] = useState<LoginAttemptMap>(() => loadLoginAttempts());

  // Contact Administrator modal state
  const [showContactAdminModal, setShowContactAdminModal] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactWhatsapp, setContactWhatsapp] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactError, setContactError] = useState('');
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    if (!showContactAdminModal) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [showContactAdminModal]);

  // Registration form state
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+44');
  const [mobileNumber, setMobileNumber] = useState('');
  const [internationalMobileNumber, setInternationalMobileNumber] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [countryOfResidence, setCountryOfResidence] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(lang);
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showRegPw, setShowRegPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [regErrors, setRegErrors] = useState<Record<string, string>>({});

  // Forgot password, email verification & mobile OTP state
  const [resetEmail, setResetEmail] = useState('');
  const [resetFeedback, setResetFeedback] = useState('');
  const [verifyFeedback, setVerifyFeedback] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpFeedback, setOtpFeedback] = useState('');

  const trimmedOrEmpty = (value: string): string | undefined => {
    const clean = value.trim();
    return clean ? clean : undefined;
  };

  const handleCloseContactModal = () => {
    if (contactSubmitting) return;
    setShowContactAdminModal(false);
    setContactError('');
    if (contactSent) {
      setContactName('');
      setContactWhatsapp('');
      setContactMessage('');
      setContactSent(false);
    }
  };

  const handleOpenSupportModal = (mode: 'login' | 'register') => {
    setContactError('');
    setContactSent(false);
    if (mode === 'register') {
      if (!contactName.trim() && fullName.trim()) {
        setContactName(fullName.trim());
      }
      if (!contactWhatsapp.trim() && whatsappNumber.trim()) {
        setContactWhatsapp(whatsappNumber.trim());
      }
    }
    setShowContactAdminModal(true);
  };

  const handleContactAdminSubmit = async (
    e: React.FormEvent,
    emailValue: string,
    mode: 'login' | 'register',
  ) => {
    e.preventDefault();
    setContactError('');
    const cleanName = contactName.trim();
    const cleanWhatsapp = contactWhatsapp.trim();
    const cleanMessage = contactMessage.trim();
    if (cleanName.length < 2) {
      setContactError(
        lang === 'en' ? 'Please enter your name.' : 'براہِ کرم اپنا نام درج کریں۔',
      );
      return;
    }
    if (cleanWhatsapp.replace(/\D/g, '').length < 6) {
      setContactError(
        lang === 'en' ? 'Please enter a valid WhatsApp number.' : 'براہِ کرم درست واٹس ایپ نمبر درج کریں۔',
      );
      return;
    }
    if (cleanMessage.length < 5) {
      setContactError(
        lang === 'en'
          ? 'Please enter your message (at least 5 characters).'
          : 'براہِ کرم اپنا پیغام درج کریں (کم از کم 5 حروف)۔',
      );
      return;
    }
    setContactSubmitting(true);
    try {
      const payload = {
        userName: cleanName,
        whatsappNumber: cleanWhatsapp,
        message: cleanMessage,
        email: trimmedOrEmpty(emailValue),
      };
      if (mode === 'register') {
        await submitGuestSupportTicket(payload);
      } else {
        await submitContactAdministratorNotification(payload);
      }
      setContactSent(true);
    } catch (err) {
      setContactError(
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Could not send your message. Please try again.'
            : 'پیغام ارسال نہیں ہو سکا۔ دوبارہ کوشش کریں۔',
      );
    } finally {
      setContactSubmitting(false);
    }
  };

  const renderContactAdminModal = (mode: 'login' | 'register') => {
    if (!showContactAdminModal) return null;
    const isRegister = mode === 'register';
    const activeEmail = isRegister ? regEmail : loginEmail;
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-admin-modal-title"
        onClick={handleCloseContactModal}
      >
        <div
          className="w-full max-w-md max-h-[85dvh] flex flex-col overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="shrink-0 flex items-center justify-between border-b border-[#EFE8D8] bg-[#F7F5EF] px-5 py-3.5">
            <div>
              <h2 id="contact-admin-modal-title" className="text-sm font-bold text-[#183F32]">
                {isRegister
                  ? lang === 'en'
                    ? 'Support'
                    : 'سپورٹ'
                  : lang === 'en'
                    ? 'Contact Administrator'
                    : 'سسٹم ایڈمنسٹریٹر سے رابطہ'}
              </h2>
              <p className="text-[11px] text-[#65716B] mt-0.5">
                {isRegister
                  ? lang === 'en'
                    ? 'Need help creating your account? Reach our support team directly.'
                    : 'اکاؤنٹ بنانے میں مدد چاہیے؟ ہماری سپورٹ ٹیم سے براہِ راست رابطہ کریں۔'
                  : lang === 'en'
                    ? 'Send a direct message to our admin team.'
                    : 'ہماری ایڈمن ٹیم کو براہِ راست پیغام ارسال کریں۔'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCloseContactModal}
              aria-label="Close"
              className="rounded-lg p-1.5 text-[#65716B] hover:bg-[#EFE8D8] hover:text-[#183F32]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {contactSent ? (
            <>
              <div className="flex-1 overflow-y-auto px-5 py-8 text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#183F32]">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-[#183F32]">
                  {isRegister
                    ? lang === 'en'
                      ? 'Support Request Sent'
                      : 'سپورٹ درخواست بھیج دی گئی ہے'
                    : lang === 'en'
                      ? 'Message Sent to Administrator'
                      : 'پیغام ایڈمن کو بھیج دیا گیا ہے'}
                </h3>
                <p className="text-xs text-[#414B47] leading-relaxed">
                  {lang === 'en'
                    ? 'Thank you. The administrator has been notified and will contact you on your WhatsApp number shortly.'
                    : 'شکریہ۔ ایڈمن کو اطلاع موصول ہو گئی ہے اور جلد آپ کے واٹس ایپ نمبر پر رابطہ کیا جائے گا۔'}
                </p>
              </div>
              <div className="shrink-0 border-t border-[#EFE8D8] bg-[#F7F5EF] px-5 py-3 flex justify-end">
                <button
                  type="button"
                  onClick={handleCloseContactModal}
                  className="h-9 px-4 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23]"
                >
                  {lang === 'en' ? 'Done' : 'مکمل'}
                </button>
              </div>
            </>
          ) : (
            <form
              onSubmit={(e) => handleContactAdminSubmit(e, activeEmail, mode)}
              className="flex flex-col flex-1 min-h-0"
              noValidate
            >
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
                <div>
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'User Name *' : 'صارف کا نام *'}
                  </label>
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder={lang === 'en' ? 'Enter your full name' : 'اپنا پورا نام درج کریں'}
                    className={FIELD_CLASS}
                    maxLength={80}
                    required
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'WhatsApp No *' : 'واٹس ایپ نمبر *'}
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={contactWhatsapp}
                    onChange={(e) => setContactWhatsapp(e.target.value)}
                    placeholder="+44 7700 900000"
                    className={FIELD_CLASS}
                    maxLength={32}
                    required
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'Message *' : 'پیغام *'}
                  </label>
                  <textarea
                    rows={4}
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    placeholder={
                      isRegister
                        ? lang === 'en'
                          ? 'Describe the help you need with creating your account...'
                          : 'اکاؤنٹ بنانے میں جو مدد درکار ہے وہ لکھیں...'
                        : lang === 'en'
                          ? 'Describe your issue or request (e.g. account on hold, password help)...'
                          : 'اپنا مسئلہ یا درخواست تفصیل سے لکھیں...'
                    }
                    maxLength={360}
                    className="w-full rounded-lg border border-[#E6DFD1] bg-[#F7F5EF]/60 px-3 py-2 text-xs text-[#1F2623] placeholder:text-[#65716B]/70 focus:border-[#183F32] focus:bg-white focus:outline-none resize-none"
                    required
                  />
                </div>
                {activeEmail.trim() && (
                  <p className="text-[11px] text-[#65716B]">
                    {isRegister
                      ? lang === 'en'
                        ? `Email included automatically: ${activeEmail.trim()}`
                        : `ای میل خودکار طور پر شامل ہے: ${activeEmail.trim()}`
                      : lang === 'en'
                        ? `Login email included automatically: ${activeEmail.trim()}`
                        : `لاگ ان ای میل خودکار طور پر شامل ہے: ${activeEmail.trim()}`}
                  </p>
                )}
                {contactError && (
                  <p className="text-xs text-[#9E2A2B] bg-[#9E2A2B]/5 border border-[#9E2A2B]/20 rounded-lg p-2.5">
                    {contactError}
                  </p>
                )}
              </div>
              <div className="shrink-0 border-t border-[#EFE8D8] bg-[#F7F5EF] px-5 py-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleCloseContactModal}
                  disabled={contactSubmitting}
                  className="h-9 px-3.5 rounded-lg border border-[#E6DFD1] bg-white text-xs font-semibold text-[#414B47] hover:bg-[#EFE8D8]/60 disabled:opacity-50"
                >
                  {lang === 'en' ? 'Cancel' : 'منسوخ کریں'}
                </button>
                <button
                  type="submit"
                  disabled={contactSubmitting}
                  className="h-9 px-4 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23] disabled:opacity-60"
                >
                  {contactSubmitting
                    ? lang === 'en'
                      ? 'Sending…'
                      : 'بھیجا جا رہا ہے…'
                    : lang === 'en'
                      ? 'Send Message'
                      : 'پیغام بھیجیں'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  };

  // 1. SPLASH SCREEN (manual tap only — never auto-dismisses)
  if (route.name === 'splash') {
    const handleSplashContinue = () => {
      onNavigate({ name: 'onboarding', step: 0 });
    };
    return (
      <div
        onClick={handleSplashContinue}
        className="min-h-screen bg-[#F7F5EF] flex flex-col items-center justify-center p-8 text-center cursor-pointer select-none"
      >
        <div className="animate-emblem mb-5 flex justify-center">
          <BrandEmblem size={96} className="shadow-md" />
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#183F32] tracking-tight animate-gentle-reveal">
          {t(lang, 'brand')}
        </h1>
        <p className="mt-2 max-w-md text-xs sm:text-sm text-[#414B47] leading-relaxed animate-gentle-reveal">
          {t(lang, 'tagline')}
        </p>
        <div className="mt-8 flex items-center gap-3 text-xs text-[#65716B]">
          <span>{t(lang, 'cityLaunch')}</span>
          <span aria-hidden="true">·</span>
          <span>{lang === 'en' ? 'Tap anywhere to continue' : 'جاری رکھنے کے لیے کلک کریں'}</span>
        </div>
      </div>
    );
  }

  // 2. FOUR BILINGUAL (ENGLISH & URDU) INTRO SLIDES DEFINING OUR NATURE OF WORK
  if (route.name === 'onboarding') {
    const slides = [
      {
        tagEn: 'Grave Registration',
        tagUr: 'قبر کی رجسٹریشن',
        titleEn: 'Register & Verify Your Loved Ones’ Graves',
        descEn:
          'Register graves in Karachi cemeteries with exact plot details, block numbers, and private allotment certificates—built for families overseas and across Pakistan.',
        titleUr: 'اپنے مرحوم پیاروں کی قبریں رجسٹر اور تصدیق کروائیں',
        descUr:
          'کراچی کے قبرستانوں میں اپنے پیاروں کی قبریں بلاک، قبر نمبر اور نجی دستاویزات کے ساتھ رجسٹر کریں — بیرونِ ملک اور پاکستان میں مقیم خاندانوں کے لیے۔',
        image: IMAGES.heroGarden,
        alt: 'Serene sunlit memorial courtyard in Karachi',
      },
      {
        tagEn: 'Cleaning & Floral Care',
        tagUr: 'صفائی، دھلائی اور پھول',
        titleEn: 'Respectful Grave Cleaning, Washing & Flowers',
        descEn:
          'Book scheduled grave cleaning, marble washing, weed removal, general upkeep, and fresh rose & jasmine placement during announced visiting sessions.',
        titleUr: 'احترام کے ساتھ قبر کی صفائی، دھلائی اور تازہ پھول',
        descUr:
          'مقررہ وزٹنگ سیشنز میں قبر کی مکمل صفائی، سنگِ مرمر کی دھلائی، گھاس کی صفائی اور تازہ گلاب و موتیا چڑھانے کی خدمات بک کریں۔',
        image: IMAGES.flowerOffering,
        alt: 'Fresh red rose petals and white jasmine placed respectfully on clean white marble',
      },
      {
        tagEn: 'Verified Caretakers',
        tagUr: 'تصدیق شدہ مقامی نگہبان',
        titleEn: 'Trusted Local Caretakers & Private Chat',
        descEn:
          'Identity-verified Karachi caretakers carry out every visit with dignity, real-time status tracking, and direct in-app chat for your family.',
        titleUr: 'قابلِ اعتماد مقامی نگہبان اور براہِ راست چیٹ',
        descUr:
          'کراچی کے تصدیق شدہ مقامی نگہبان مکمل ادب و احترام سے ہر وزٹ انجام دیتے ہیں، جس کی لائیو ٹریکنگ اور نجی چیٹ ایپ میں دستیاب ہے۔',
        image: IMAGES.caretakerPortrait,
        alt: 'Verified local Grave Care caretaker in Karachi',
      },
      {
        tagEn: 'Photo & Video Proof',
        tagUr: 'تصاویر اور ویڈیو ریکارڈ',
        titleEn: 'Private Before & After Photos, Videos & Invoices',
        descEn:
          'Receive private before-and-after photographs, short completion video clips, and downloadable digital invoices after every completed visit.',
        titleUr: 'ہر وزٹ کے بعد پہلے اور بعد کی نجی تصاویر اور ویڈیوز',
        descUr:
          'ہر مکمل ہونے والے وزٹ کے بعد پہلے اور بعد کی نجی تصاویر، مختصر ویڈیو اپ ڈیٹس اور ڈیجیٹل انوائس محفوظ طریقے سے حاصل کریں۔',
        image: IMAGES.afterCare,
        alt: 'Cleaned and maintained white marble grave adorned with fresh flowers',
      },
    ];

    const safeIdx = Math.min(Math.max(onboardingIdx, 0), slides.length - 1);
    const current = slides[safeIdx];
    const isFirst = safeIdx === 0;
    const isLast = safeIdx === slides.length - 1;

    const finishOnboarding = (target: ScreenRoute) => {
      window.localStorage.setItem('grave_care_seen_onboarding', '1');
      onNavigate(target);
    };

    const handleSwipeEnd = (endX: number) => {
      if (touchStartX === null) return;
      const delta = endX - touchStartX;
      setTouchStartX(null);
      if (Math.abs(delta) < 42) return;
      if (delta < 0 && !isLast) {
        setOnboardingIdx((p) => Math.min(slides.length - 1, p + 1));
      } else if (delta > 0 && !isFirst) {
        setOnboardingIdx((p) => Math.max(0, p - 1));
      }
    };

    return (
      <div
        className="min-h-screen bg-[#F7F5EF] flex flex-col"
        onTouchStart={(e) => setTouchStartX(e.touches[0]?.clientX ?? null)}
        onTouchEnd={(e) => handleSwipeEnd(e.changedTouches[0]?.clientX ?? 0)}
      >
        {/* Compact Top Bar: Brand + Language Selector + Skip */}
        <header className="max-w-5xl w-full mx-auto px-4 sm:px-5 h-14 flex items-center justify-between gap-3 border-b border-[#E6DFD1]/80 bg-[#F7F5EF]">
          <div className="flex items-center gap-2 shrink-0">
            <BrandEmblem size={34} />
            <span className="font-display text-lg font-semibold text-[#183F32] whitespace-nowrap">
              {t(lang, 'brand')}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center p-0.5 bg-[#EFE8D8] rounded-lg">
              <button
                type="button"
                onClick={() => onSetLanguage('en')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                  lang === 'en' ? 'bg-white text-[#183F32] shadow-xs' : 'text-[#414B47]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onSetLanguage('ur')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                  lang === 'ur' ? 'bg-white text-[#183F32] shadow-xs' : 'text-[#414B47]'
                }`}
              >
                اردو
              </button>
            </div>
            <button
              type="button"
              onClick={() => finishOnboarding({ name: isSignedIn ? 'home' : 'welcome' })}
              className="h-8 px-2.5 text-xs font-semibold text-[#65716B] hover:text-[#183F32] transition-colors whitespace-nowrap"
            >
              {lang === 'en' ? 'Skip' : 'چھوڑیں'}
            </button>
          </div>
        </header>

        {/* Main 4-Slide Bilingual Showcase */}
        <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-5 py-4 sm:py-6 flex flex-col justify-center">
          <div className="bg-white rounded-2xl border border-[#E6DFD1] overflow-hidden shadow-xs grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* Slide Visual */}
            <div className="lg:col-span-6 relative aspect-[16/10] sm:aspect-[16/9] lg:aspect-auto lg:min-h-[380px] bg-[#183F32]">
              <SafeImage
                src={current.image}
                alt={current.alt}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#112D23]/75 via-[#112D23]/15 to-transparent flex items-end p-4">
                <div className="w-full flex items-center justify-between gap-2 text-[11px] text-[#F7F5EF]">
                  <span dir="ltr" className="font-semibold tracking-wide tabular-nums">
                    0{safeIdx + 1} / 0{slides.length} · {current.tagEn}
                  </span>
                  <span dir="rtl" className="font-medium text-[#D8C7A2]">
                    {current.tagUr}
                  </span>
                </div>
              </div>
            </div>

            {/* Bilingual Copy Panel (English + Urdu Together) */}
            <div className="lg:col-span-6 p-4 sm:p-6 flex flex-col justify-between gap-4">
              <div key={safeIdx} className="space-y-3.5 animate-gentle-reveal">
                {/* English Block */}
                <div dir="ltr" className="space-y-1.5 text-left">
                  <p className="text-[11px] font-semibold text-[#65716B] tabular-nums">
                    Slide 0{safeIdx + 1} of 0{slides.length} · Karachi, Pakistan
                  </p>
                  <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#183F32] leading-snug text-balance">
                    {current.titleEn}
                  </h1>
                  <p className="text-xs sm:text-[13px] text-[#414B47] leading-relaxed">
                    {current.descEn}
                  </p>
                </div>

                {/* Hairline Bilingual Divider */}
                <div className="border-t border-[#EFE8D8]" />

                {/* Urdu Block */}
                <div dir="rtl" className="space-y-1.5 text-right font-urdu">
                  <h2 className="text-base sm:text-lg font-semibold text-[#183F32] leading-relaxed">
                    {current.titleUr}
                  </h2>
                  <p className="text-xs sm:text-[13px] text-[#414B47] leading-loose">
                    {current.descUr}
                  </p>
                </div>
              </div>

              {/* Slide Progress & Controls */}
              <div className="space-y-3 pt-2 border-t border-[#EFE8D8]">
                {/* Interactive Slide Dots */}
                <div
                  className="flex items-center justify-between gap-2"
                  role="tablist"
                  aria-label="Service overview slides"
                >
                  <div className="flex items-center gap-1.5">
                    {slides.map((s, i) => (
                      <button
                        key={s.tagEn}
                        type="button"
                        role="tab"
                        aria-selected={i === safeIdx}
                        aria-label={`Slide ${i + 1}: ${s.tagEn}`}
                        onClick={() => setOnboardingIdx(i)}
                        className={`h-2 rounded-full transition-all ${
                          i === safeIdx ? 'w-7 bg-[#183F32]' : 'w-2 bg-[#D8C7A2] hover:bg-[#183F32]/40'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] text-[#65716B] tabular-nums">
                    {safeIdx + 1} / {slides.length}
                  </span>
                </div>

                {/* Action Buttons */}
                {!isLast ? (
                  <div className="flex items-center gap-2">
                    {!isFirst && (
                      <button
                        type="button"
                        onClick={() => setOnboardingIdx((p) => Math.max(0, p - 1))}
                        className="h-10 px-4 rounded-lg border border-[#D8C7A2] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8]/60 transition-colors inline-flex items-center justify-center gap-1.5 shrink-0"
                      >
                        <BackArrow className="w-3.5 h-3.5" />
                        <span>{t(lang, 'back')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setOnboardingIdx((p) => Math.min(slides.length - 1, p + 1))}
                      className="flex-1 h-10 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#112D23] transition-colors"
                    >
                      <span>{lang === 'en' ? 'Next · اگلا' : 'آگے بڑھیں · Next'}</span>
                      <NextArrow className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : isSignedIn ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setOnboardingIdx((p) => Math.max(0, p - 1))}
                      className="h-10 px-4 rounded-lg border border-[#D8C7A2] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8]/60 transition-colors inline-flex items-center justify-center gap-1.5 shrink-0"
                    >
                      <BackArrow className="w-3.5 h-3.5" />
                      <span>{t(lang, 'back')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => finishOnboarding({ name: 'home' })}
                      className="flex-1 h-10 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#112D23] transition-colors"
                    >
                      <span>{lang === 'en' ? 'Next · Go to Home' : 'آگے بڑھیں · ہوم پیج'}</span>
                      <NextArrow className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setOnboardingIdx((p) => Math.max(0, p - 1))}
                        className="h-10 px-4 rounded-lg border border-[#D8C7A2] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8]/60 transition-colors inline-flex items-center justify-center gap-1.5 shrink-0"
                      >
                        <BackArrow className="w-3.5 h-3.5" />
                        <span>{t(lang, 'back')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => finishOnboarding({ name: 'welcome' })}
                        className="flex-1 h-10 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#112D23] transition-colors"
                      >
                        <span>{lang === 'en' ? 'Next · Get Started' : 'آگے بڑھیں · آغاز کریں'}</span>
                        <NextArrow className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => finishOnboarding({ name: 'login' })}
                      className="w-full h-9 rounded-lg border border-[#183F32] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8]/60 transition-colors"
                    >
                      {t(lang, 'login')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // 3. WELCOME SCREEN
  if (route.name === 'welcome') {
    return (
      <div className="min-h-screen bg-[#F7F5EF] flex flex-col">
        <div className="max-w-5xl w-full mx-auto px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandEmblem size={40} />
            <span className="font-display text-2xl font-semibold text-[#183F32]">
              {t(lang, 'brand')}
            </span>
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#EFE8D8] rounded-xl">
            <button
              type="button"
              onClick={() => onSetLanguage('en')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                lang === 'en' ? 'bg-white text-[#183F32] shadow-sm' : 'text-[#414B47]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onSetLanguage('ur')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                lang === 'ur' ? 'bg-white text-[#183F32] shadow-sm' : 'text-[#414B47]'
              }`}
            >
              اردو
            </button>
          </div>
        </div>

        <div className="flex-1 max-w-5xl w-full mx-auto px-5 pb-10 flex flex-col lg:grid lg:grid-cols-12 lg:gap-10 lg:items-center justify-center">
          <div className="lg:col-span-7 relative rounded-3xl overflow-hidden aspect-[16/11] bg-[#183F32] shadow-sm">
            <SafeImage
              src={IMAGES.heroGarden}
              alt="Peaceful memorial courtyard garden in Karachi"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#112D23]/80 via-[#112D23]/20 to-transparent flex items-end p-6">
              <div className="text-[#F7F5EF]">
                <p className="text-xs text-[#D8C7A2] font-medium">
                  {lang === 'en'
                    ? 'Launching in Karachi · Expanding across Pakistan'
                    : 'ابتدائی آغاز: کراچی · جلد پاکستان بھر میں'}
                </p>
                <p className="font-display text-2xl sm:text-3xl font-semibold mt-1 text-balance">
                  {t(lang, 'tagline')}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 mt-7 lg:mt-0 space-y-5">
            <div className="space-y-2">
              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#183F32] text-balance">
                {lang === 'en'
                  ? 'Peace of mind for families everywhere.'
                  : 'دنیا بھر میں مقیم خاندانوں کے لیے دلی اطمینان۔'}
              </h1>
              <p className="text-sm sm:text-base text-[#414B47] leading-relaxed">
                {lang === 'en'
                  ? 'Register graves in Karachi cemeteries, book scheduled cleaning and floral care, and receive private before-and-after photo & video documentation.'
                  : 'کراچی کے قبرستانوں میں اپنے پیاروں کی قبریں رجسٹر کریں، باقاعدہ صفائی اور پھولوں کی بکنگ کریں، اور نجی تصاویر و ویڈیوز حاصل کریں۔'}
              </p>
            </div>

            <div className="space-y-3 pt-1">
              <button
                type="button"
                onClick={onGoogleSignIn}
                disabled={authLoading}
                className="w-full h-12 rounded-xl bg-[#183F32] text-[#F7F5EF] text-sm font-semibold hover:bg-[#112D23] transition-colors disabled:opacity-60"
              >
                {authLoading
                  ? lang === 'en'
                    ? 'Signing in…'
                    : 'سائن ان ہو رہا ہے…'
                  : t(lang, 'googleSignIn')}
              </button>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'login' })}
                  className="h-11 rounded-xl bg-white border border-[#D8C7A2] text-[#183F32] text-sm font-semibold hover:bg-[#EFE8D8]/60 transition-colors"
                >
                  {t(lang, 'login')}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'register' })}
                  className="h-11 rounded-xl bg-white border border-[#D8C7A2] text-[#183F32] text-sm font-semibold hover:bg-[#EFE8D8]/60 transition-colors"
                >
                  {t(lang, 'register')}
                </button>
              </div>

              <div className="flex items-center justify-center pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'onboarding', step: 0 })}
                  className="py-2 text-xs font-medium text-[#65716B] hover:text-[#183F32] underline underline-offset-4 transition-colors"
                >
                  {t(lang, 'tourApp')}
                </button>
              </div>
            </div>

            {authError && (
              <p className="text-xs text-[#9E2A2B] bg-white border border-[#9E2A2B]/25 rounded-xl p-3">
                {authError}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 4. LOGIN SCREEN
  if (route.name === 'login') {
    const normalizedLoginEmail = loginEmail.trim().toLowerCase();
    const currentAttempt = normalizedLoginEmail
      ? attemptMap[normalizedLoginEmail] || { count: 0, held: false }
      : { count: 0, held: false };
    const isAccountHeld = currentAttempt.held || currentAttempt.count >= 3;
    const holdMessage =
      lang === 'en'
        ? 'Account in Hold. Contact System Administrator'
        : 'اکاؤنٹ ہولڈ پر ہے۔ سسٹم ایڈمنسٹریٹر سے رابطہ کریں';

    const handleLoginSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setLoginFormError('');
      const trimmedEmail = loginEmail.trim();
      const emailKey = trimmedEmail.toLowerCase();
      if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        setLoginFormError(
          lang === 'en' ? 'Please enter a valid email address.' : 'براہِ کرم درست ای میل ایڈریس درج کریں۔',
        );
        return;
      }
      const existing = attemptMap[emailKey] || { count: 0, held: false };
      if (existing.held || existing.count >= 3) {
        setLoginFormError(holdMessage);
        return;
      }
      if (loginPassword.length < 6) {
        setLoginFormError(
          lang === 'en' ? 'Password must be at least 6 characters.' : 'پاس ورڈ کم از کم 6 حروف کا ہونا چاہیے۔',
        );
        return;
      }
      const result = await onEmailSignIn(trimmedEmail, loginPassword);
      if (result?.ok) {
        if (attemptMap[emailKey]) {
          const nextMap = { ...attemptMap };
          delete nextMap[emailKey];
          setAttemptMap(nextMap);
          saveLoginAttempts(nextMap);
        }
        return;
      }
      if (result?.isCredentialError) {
        const nextCount = Math.min(3, existing.count + 1);
        const nextHeld = nextCount >= 3;
        const nextMap: LoginAttemptMap = {
          ...attemptMap,
          [emailKey]: { count: nextCount, held: nextHeld },
        };
        setAttemptMap(nextMap);
        saveLoginAttempts(nextMap);
        if (nextHeld) {
          setLoginFormError(holdMessage);
          void submitLoginHoldNotification(trimmedEmail);
        }
      }
    };

    return (
      <div className="min-h-screen bg-[#F7F5EF] flex flex-col">
        <div className="max-w-md w-full mx-auto px-5 py-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'welcome' })}
            className="min-w-[44px] min-h-[44px] -ms-2 rounded-xl flex items-center justify-center text-[#183F32] hover:bg-[#EFE8D8]"
            aria-label={t(lang, 'back')}
          >
            <BackArrow className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onToggleLanguage}
            className="min-h-[44px] px-3 text-xs font-semibold text-[#183F32]"
          >
            {lang === 'en' ? 'اردو' : 'English'}
          </button>
        </div>

        <div className="flex-1 max-w-md w-full mx-auto px-5 pb-10 flex flex-col justify-center">
          <div className="mb-6">
            <BrandEmblem size={58} />
            <h1 className="font-display text-3xl font-semibold text-[#183F32] mt-4">
              {t(lang, 'welcomeBack')}
            </h1>
            <p className="text-sm text-[#414B47] mt-1.5 leading-relaxed">
              {t(lang, 'signInSubtitle')}
            </p>
          </div>

          <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-4">
            <button
              type="button"
              onClick={onGoogleSignIn}
              disabled={authLoading}
              className="w-full h-10 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23] transition-colors disabled:opacity-60"
            >
              {authLoading
                ? lang === 'en'
                  ? 'Connecting…'
                  : 'رابطہ ہو رہا ہے…'
                : t(lang, 'googleSignIn')}
            </button>

            <div className="flex items-center gap-3 text-[11px] text-[#65716B]">
              <div className="h-px flex-1 bg-[#E6DFD1]" />
              <span>{lang === 'en' ? 'or sign in with email' : 'یا ای میل سے لاگ ان کریں'}</span>
              <div className="h-px flex-1 bg-[#E6DFD1]" />
            </div>

            <form onSubmit={handleLoginSubmit} className="space-y-3" noValidate>
              <div>
                <label className={LABEL_CLASS}>{t(lang, 'emailLabel')}</label>
                <input
                  type="email"
                  dir="ltr"
                  value={loginEmail}
                  onChange={(e) => {
                    setLoginEmail(e.target.value);
                    if (loginFormError) setLoginFormError('');
                  }}
                  placeholder="name@example.com"
                  className={FIELD_CLASS}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-semibold text-[#414B47]">
                    {t(lang, 'passwordLabel')}
                  </label>
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'forgot_password' })}
                    className="text-[11px] font-semibold text-[#183F32] hover:underline"
                  >
                    {t(lang, 'forgotPassword')}
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showLoginPw ? 'text' : 'password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className={`${FIELD_CLASS} pe-9`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPw((v) => !v)}
                    aria-label={showLoginPw ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 end-0 px-2.5 flex items-center text-[#65716B] hover:text-[#183F32]"
                  >
                    {showLoginPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {!isAccountHeld && (loginFormError || authError) && (
                <p className="text-xs text-[#9E2A2B] bg-[#9E2A2B]/5 border border-[#9E2A2B]/20 rounded-lg p-2.5">
                  {loginFormError || authError}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="submit"
                  disabled={authLoading || isAccountHeld}
                  className="w-full h-10 rounded-lg border border-[#183F32] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8]/60 transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {t(lang, 'login')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setContactError('');
                    setContactSent(false);
                    setShowContactAdminModal(true);
                  }}
                  className="w-full h-10 rounded-lg border border-[#D8C7A2] bg-[#F7F5EF] text-[#183F32] text-[11px] font-semibold hover:bg-[#EFE8D8] transition-colors px-2 flex items-center justify-center gap-1"
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {lang === 'en' ? 'Contact Administrator' : 'ایڈمن سے رابطہ کریں'}
                  </span>
                </button>
              </div>

              {/* Login Attempts 1 / 2 / 3 Tracker */}
              <div className="pt-1 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#414B47]">
                    {lang === 'en' ? 'Login Attempts' : 'لاگ ان کوششیں'}
                  </span>
                  <div className="flex items-center gap-1.5" aria-label="Login attempts">
                    {[1, 2, 3].map((step) => {
                      const failed = currentAttempt.count >= step;
                      return (
                        <span
                          key={step}
                          className={`w-6 h-6 rounded-md border text-[11px] font-bold flex items-center justify-center tabular-nums transition-colors ${
                            failed
                              ? 'bg-[#9E2A2B] border-[#9E2A2B] text-white'
                              : 'bg-[#F7F5EF] border-[#E6DFD1] text-[#65716B]'
                          }`}
                        >
                          {step}
                        </span>
                      );
                    })}
                  </div>
                </div>
                {isAccountHeld ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 p-2.5 text-xs font-semibold text-[#9E2A2B]"
                  >
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{holdMessage}</span>
                  </div>
                ) : currentAttempt.count > 0 ? (
                  <p className="text-[11px] text-[#9E2A2B] font-medium">
                    {lang === 'en'
                      ? `Attempt ${currentAttempt.count} of 3 failed. ${3 - currentAttempt.count} remaining before account hold.`
                      : `3 میں سے ${currentAttempt.count} کوشش ناکام ہو گئی۔ ہولڈ ہونے سے پہلے ${3 - currentAttempt.count} کوشش باقی ہے۔`}
                  </p>
                ) : (
                  <p className="text-[11px] text-[#65716B]">
                    {lang === 'en'
                      ? 'Up to 3 password attempts before account is placed on hold.'
                      : 'مسلسل 3 غلط پاس ورڈ پر اکاؤنٹ ہولڈ کر دیا جائے گا۔'}
                  </p>
                )}
              </div>
            </form>

            <div className="pt-2 border-t border-[#E6DFD1] flex flex-col gap-2 text-center">
              <p className="text-xs text-[#65716B]">
                {lang === 'en' ? 'New to Grave Care?' : 'کیا آپ کا اکاؤنٹ نہیں ہے؟'}{' '}
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'register' })}
                  className="font-semibold text-[#183F32] hover:underline"
                >
                  {t(lang, 'register')}
                </button>
              </p>
            </div>
          </div>
        </div>

        {/* Contact Administrator Popup Modal */}
        {renderContactAdminModal('login')}
      </div>
    );
  }

  // 5. REGISTRATION SCREEN
  if (route.name === 'register') {
    const strength = getPasswordStrength(regPassword);

    const handleRegSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      const errs: Record<string, string> = {};
      if (fullName.trim().length < 2) errs.fullName = lang === 'en' ? 'Enter your full name.' : 'اپنا پورا نام درج کریں۔';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail.trim()))
        errs.email = lang === 'en' ? 'Enter a valid email address.' : 'درست ای میل ایڈریس درج کریں۔';
      if (!countryCode.trim())
        errs.countryCode = lang === 'en' ? 'Select a country code.' : 'ملک کا کوڈ منتخب کریں۔';
      if (mobileNumber.replace(/\D/g, '').length < 7)
        errs.mobile = lang === 'en' ? 'Enter a valid phone number.' : 'درست فون نمبر درج کریں۔';
      if (whatsappNumber.replace(/\D/g, '').length < 7)
        errs.whatsapp = lang === 'en' ? 'Enter a valid WhatsApp number.' : 'درست واٹس ایپ نمبر درج کریں۔';
      if (!strength.isStrong) {
        errs.password =
          lang === 'en'
            ? 'Password is not strong. Please re-enter a strong password using uppercase, lowercase, numbers, and symbols (8+ characters).'
            : 'پاس ورڈ مضبوط نہیں ہے۔ براہِ کرم بڑے اور چھوٹے حروف، اعداد اور علامات (کم از کم 8 حروف) کے ساتھ مضبوط پاس ورڈ دوبارہ درج کریں۔';
      }
      if (regPassword !== confirmPassword)
        errs.confirm = lang === 'en' ? 'Passwords do not match.' : 'پاس ورڈ مماثل نہیں ہیں۔';

      setRegErrors(errs);
      if (Object.keys(errs).length > 0) return;

      await onEmailRegister({
        fullName: fullName.trim(),
        email: regEmail.trim(),
        countryCode: countryCode.trim(),
        mobileNumber: mobileNumber.trim(),
        internationalMobileNumber: internationalMobileNumber.trim(),
        whatsappNumber: whatsappNumber.trim(),
        countryOfResidence: countryOfResidence.trim(),
        preferredLanguage,
        password: regPassword,
      });
    };

    return (
      <div className="min-h-screen bg-[#F7F5EF] pb-12">
        <div className="max-w-lg w-full mx-auto px-4 py-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'welcome' })}
            className="min-w-[40px] min-h-[40px] -ms-2 rounded-lg flex items-center justify-center text-[#183F32] hover:bg-[#EFE8D8]"
            aria-label={t(lang, 'back')}
          >
            <BackArrow className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleLanguage}
            className="h-8 px-2.5 rounded-lg text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
          >
            {lang === 'en' ? 'اردو' : 'English'}
          </button>
        </div>

        <div className="max-w-lg w-full mx-auto px-4">
          <div className="grid grid-cols-2 gap-2 mb-3.5">
            {[
              { n: 1, en: 'Account Details', ur: 'اکاؤنٹ تفصیلات' },
              { n: 2, en: 'Verify Email', ur: 'ای میل تصدیق' },
            ].map((s) => (
              <div key={s.n} className="space-y-1">
                <div className={`h-1 rounded-full ${s.n === 1 ? 'bg-[#183F32]' : 'bg-[#E6DFD1]'}`} />
                <p className={`text-[11px] truncate ${s.n === 1 ? 'font-semibold text-[#183F32]' : 'text-[#65716B]'}`}>
                  {s.n}. {lang === 'en' ? s.en : s.ur}
                </p>
              </div>
            ))}
          </div>

          <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#183F32]">
            {t(lang, 'register')}
          </h1>
          <p className="text-xs text-[#414B47] mt-0.5 leading-relaxed">
            {lang === 'en'
              ? 'Create your customer registration record to manage graves and maintenance visits in Pakistan.'
              : 'پاکستان میں قبروں کی رجسٹریشن اور دیکھ بھال کے لیے اپنا کسٹمر اکاؤنٹ بنائیں۔'}
          </p>

          <div className="mt-4 bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-4">
            <button
              type="button"
              onClick={onGoogleSignIn}
              disabled={authLoading}
              className="w-full h-10 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23] transition-colors"
            >
              {t(lang, 'googleSignIn')}
            </button>

            <div className="flex items-center gap-3 text-[11px] text-[#65716B]">
              <div className="h-px flex-1 bg-[#E6DFD1]" />
              <span>{lang === 'en' ? 'or register with full details' : 'یا مکمل تفصیلات کے ساتھ رجسٹر کریں'}</span>
              <div className="h-px flex-1 bg-[#E6DFD1]" />
            </div>

            <form onSubmit={handleRegSubmit} className="space-y-3" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS}>{t(lang, 'fullNameLabel')} *</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={lang === 'en' ? 'e.g. Tariq Mahmood Khan' : 'مثلاً طارق محمود خان'}
                    className={FIELD_CLASS}
                  />
                  {regErrors.fullName && <p className="text-[11px] text-[#9E2A2B] mt-1">{regErrors.fullName}</p>}
                </div>

                <div>
                  <label className={LABEL_CLASS}>{t(lang, 'emailLabel')} *</label>
                  <input
                    type="email"
                    dir="ltr"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="name@example.com"
                    className={FIELD_CLASS}
                  />
                  {regErrors.email && <p className="text-[11px] text-[#9E2A2B] mt-1">{regErrors.email}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'Country Code' : 'ملک کا کوڈ'} *
                  </label>
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    required
                    className={FIELD_CLASS}
                  >
                    <option value="">{lang === 'en' ? 'Select code' : 'کوڈ منتخب کریں'}</option>
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  {regErrors.countryCode && <p className="text-[11px] text-[#9E2A2B] mt-1">{regErrors.countryCode}</p>}
                </div>
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>{t(lang, 'phoneLabel')} *</label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    placeholder="7700 900123"
                    required
                    className={`${FIELD_CLASS} tabular-nums`}
                  />
                  {regErrors.mobile && <p className="text-[11px] text-[#9E2A2B] mt-1">{regErrors.mobile}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS}>{t(lang, 'whatsappLabel')} *</label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder={`${countryCode || '+44'} 7700 900123`}
                    required
                    className={`${FIELD_CLASS} tabular-nums`}
                  />
                  {regErrors.whatsapp && <p className="text-[11px] text-[#9E2A2B] mt-1">{regErrors.whatsapp}</p>}
                </div>
                <div>
                  <label className={LABEL_CLASS}>
                    {t(lang, 'mobileLabel')}{' '}
                    <span className="font-normal text-[#65716B]">
                      ({lang === 'en' ? 'Optional' : 'اختیاری'})
                    </span>
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={internationalMobileNumber}
                    onChange={(e) => setInternationalMobileNumber(e.target.value)}
                    placeholder={lang === 'en' ? 'Optional alternative number' : 'اختیاری متبادل نمبر'}
                    className={`${FIELD_CLASS} tabular-nums`}
                  />
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>
                  {t(lang, 'countryResidenceLabel')}{' '}
                  <span className="font-normal text-[#65716B]">
                    ({lang === 'en' ? 'Optional' : 'اختیاری'})
                  </span>
                </label>
                <select
                  value={countryOfResidence}
                  onChange={(e) => setCountryOfResidence(e.target.value)}
                  className={FIELD_CLASS}
                >
                  <option value="">
                    {lang === 'en' ? 'Select country (Optional)' : 'ملک منتخب کریں (اختیاری)'}
                  </option>
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.country} value={c.country}>
                      {c.country}
                    </option>
                  ))}
                  <option value="Canada">Canada</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className={LABEL_CLASS}>{t(lang, 'preferredLanguageLabel')}</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPreferredLanguage('en');
                      onSetLanguage('en');
                    }}
                    className={`h-9 rounded-lg border text-xs font-semibold transition-colors ${
                      preferredLanguage === 'en'
                        ? 'bg-[#183F32] text-[#F7F5EF] border-[#183F32]'
                        : 'bg-[#F7F5EF]/80 text-[#414B47] border-[#D8C7A2]/85'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreferredLanguage('ur');
                      onSetLanguage('ur');
                    }}
                    className={`h-9 rounded-lg border text-xs font-semibold transition-colors ${
                      preferredLanguage === 'ur'
                        ? 'bg-[#183F32] text-[#F7F5EF] border-[#183F32]'
                        : 'bg-[#F7F5EF]/80 text-[#414B47] border-[#D8C7A2]/85'
                    }`}
                  >
                    اردو (Urdu)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                <div>
                  <label className={LABEL_CLASS}>{t(lang, 'passwordLabel')} *</label>
                  <div className="relative">
                    <input
                      type={showRegPw ? 'text' : 'password'}
                      value={regPassword}
                      onChange={(e) => {
                        setRegPassword(e.target.value);
                        if (regErrors.password) {
                          setRegErrors((prev) => {
                            const next = { ...prev };
                            delete next.password;
                            return next;
                          });
                        }
                      }}
                      placeholder="••••••••"
                      className={`${FIELD_CLASS} pe-9 ${regErrors.password ? 'border-[#9E2A2B] focus:border-[#9E2A2B]' : ''}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPw((v) => !v)}
                      aria-label={showRegPw ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 end-0 px-2.5 flex items-center text-[#65716B] hover:text-[#183F32]"
                    >
                      {showRegPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  {/* Password Strength Meter (Simple -> Strong) directly under Password */}
                  <div className="mt-2 space-y-1.5">
                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className="text-[#65716B] font-medium">
                        {lang === 'en' ? 'Simple' : 'سادہ'}
                      </span>
                      <span className={`font-bold ${strength.textClass}`}>
                        {lang === 'en' ? strength.levelEn : strength.levelUr}
                      </span>
                      <span className="text-[#65716B] font-medium">
                        {lang === 'en' ? 'Strong' : 'مضبوط'}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1" aria-label="Password strength">
                      {[1, 2, 3, 4].map((bar) => (
                        <div
                          key={bar}
                          className={`h-1.5 rounded-full transition-colors ${
                            strength.score >= bar ? strength.barClass : 'bg-[#E6DFD1]'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {[
                        { ok: strength.hasLength, en: '8+ chars', ur: '8+ حروف' },
                        { ok: strength.hasUpper, en: 'A-Z', ur: 'بڑے حرف' },
                        { ok: strength.hasLower, en: 'a-z', ur: 'چھوٹے حرف' },
                        { ok: strength.hasNumber, en: '0-9', ur: 'اعداد' },
                        { ok: strength.hasSymbol, en: 'Symbol !@#', ur: 'علامت !@#' },
                      ].map((rule) => (
                        <span
                          key={rule.en}
                          className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-medium border ${
                            rule.ok
                              ? 'border-emerald-200 bg-emerald-50 text-[#183F32]'
                              : 'border-[#E6DFD1] bg-[#F7F5EF] text-[#65716B]'
                          }`}
                        >
                          {rule.ok ? <CheckCircle2 className="w-2.5 h-2.5 shrink-0" /> : null}
                          {lang === 'en' ? rule.en : rule.ur}
                        </span>
                      ))}
                    </div>
                    {regPassword.length > 0 && strength.isStrong && (
                      <p className="text-[11px] font-semibold text-[#183F32] flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        {lang === 'en' ? 'Strong password accepted.' : 'مضبوط پاس ورڈ قبول کر لیا گیا۔'}
                      </p>
                    )}
                    {regPassword.length > 0 && !strength.isStrong && !regErrors.password && (
                      <p className="text-[11px] text-[#9E2A2B]">
                        {lang === 'en'
                          ? 'Re-enter a strong password mixing letters, numbers & symbols.'
                          : 'حروف، اعداد اور علامات ملا کر مضبوط پاس ورڈ درج کریں۔'}
                      </p>
                    )}
                  </div>

                  {regErrors.password && (
                    <p className="text-[11px] font-medium text-[#9E2A2B] mt-1.5">{regErrors.password}</p>
                  )}
                </div>
                <div>
                  <label className={LABEL_CLASS}>{t(lang, 'confirmPasswordLabel')} *</label>
                  <div className="relative">
                    <input
                      type={showConfirmPw ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className={`${FIELD_CLASS} pe-9`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw((v) => !v)}
                      aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute inset-y-0 end-0 px-2.5 flex items-center text-[#65716B] hover:text-[#183F32]"
                    >
                      {showConfirmPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  {regErrors.confirm && <p className="text-[11px] text-[#9E2A2B] mt-1">{regErrors.confirm}</p>}
                </div>
              </div>

              {authError && (
                <p className="text-xs text-[#9E2A2B] bg-[#9E2A2B]/5 border border-[#9E2A2B]/20 rounded-lg p-2.5">
                  {authError}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full h-10 rounded-lg bg-[#183F32] text-[#F7F5EF] text-[11px] sm:text-xs font-semibold hover:bg-[#112D23] transition-colors disabled:opacity-60 px-2"
                >
                  {lang === 'en' ? 'Continue to Verification' : 'تصدیق کے مرحلے پر جائیں'}
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenSupportModal('register')}
                  className="w-full h-10 rounded-lg border border-[#D8C7A2] bg-[#F7F5EF] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8] transition-colors px-2 flex items-center justify-center gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'en' ? 'Support' : 'سپورٹ'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Support Popup Modal */}
        {renderContactAdminModal('register')}
      </div>
    );
  }

  // 6. EMAIL VERIFICATION SCREEN
  if (route.name === 'email_verification') {
    const email = pendingProfile?.email || 'your email';
    const isVerified = Boolean(pendingProfile?.emailVerified);
    return (
      <div className="min-h-screen bg-[#F7F5EF] flex items-center justify-center p-5">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[#E6DFD1] p-6 space-y-5">
          <div className="grid grid-cols-2 gap-2">
            {[
              { n: 1, en: 'Account Details', ur: 'اکاؤنٹ تفصیلات' },
              { n: 2, en: 'Verify Email', ur: 'ای میل تصدیق' },
            ].map((s) => (
              <div key={s.n} className="space-y-1">
                <div className="h-1.5 rounded-full bg-[#183F32]" />
                <p className={`text-[11px] truncate ${s.n === 2 ? 'font-semibold text-[#183F32]' : 'text-[#65716B]'}`}>
                  {s.n}. {lang === 'en' ? s.en : s.ur}
                </p>
              </div>
            ))}
          </div>

          <div className="w-12 h-12 rounded-2xl bg-[#EFE8D8] flex items-center justify-center text-[#183F32]">
            <Mail className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#183F32]">
              {lang === 'en' ? 'Email Verification' : 'ای میل کی تصدیق'}
            </h1>
            <p className="text-sm text-[#414B47] mt-1.5 leading-relaxed">
              {lang === 'en'
                ? `Verification status for ${email}: ${isVerified ? 'Verified via Firebase Auth' : 'Not yet verified'}.`
                : `${email} کی تصدیق کی صورتحال: ${isVerified ? 'تصدیق شدہ' : 'ابھی تصدیق باقی ہے'}۔`}
            </p>
          </div>

          <div className="rounded-xl bg-[#F7F5EF] p-4 text-xs text-[#414B47] space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-[#183F32]">
              <Info className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'en'
                  ? 'Email Verification & Admin Approval'
                  : 'ای میل تصدیق اور ایڈمن منظوری'}
              </span>
            </div>
            <p className="leading-relaxed">
              {lang === 'en'
                ? 'Open the verification link in your email inbox (or continue with Google), then submit for Admin approval. Once approved, all messages and booking updates will appear in your in-app Notifications.'
                : 'اپنے ان باکس میں موجود تصدیقی لنک کھولیں (یا گوگل سے جاری رکھیں) اور پھر ایڈمن کی منظوری کے لیے جمع کروائیں۔ منظوری اور بکنگ کے تمام پیغامات ایپ کے نوٹیفیکیشنز میں ملیں گے۔'}
            </p>
          </div>

          {verifyFeedback && (
            <p className="text-xs text-[#183F32] bg-[#EFE8D8]/70 rounded-xl p-3">{verifyFeedback}</p>
          )}

          <div className="space-y-2.5">
            {!isVerified && onResendVerificationEmail && (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={async () => {
                    const msg = await onResendVerificationEmail();
                    setVerifyFeedback(msg);
                  }}
                  className="h-10 rounded-xl bg-[#EFE8D8] text-[#183F32] text-xs font-semibold hover:bg-[#E6DFD1] transition-colors"
                >
                  {lang === 'en' ? 'Resend Verification' : 'دوبارہ ای میل بھیجیں'}
                </button>
                {onCheckEmailVerification && (
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await onCheckEmailVerification();
                      setVerifyFeedback(
                        ok
                          ? lang === 'en'
                            ? 'Email verified successfully via Firebase Auth. Customer profile saved.'
                            : 'فائربیس کے ذریعے ای میل کی تصدیق مکمل ہو گئی اور کسٹمر پروفائل محفوظ ہو گیا۔'
                          : lang === 'en'
                            ? 'Not yet verified. Open the link in your inbox, then check again.'
                            : 'ابھی تصدیق نہیں ہوئی۔ اپنے ان باکس میں موجود لنک کھولیں۔',
                      );
                    }}
                    className="h-10 rounded-xl border border-[#D8C7A2] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8]/60 transition-colors"
                  >
                    {lang === 'en' ? 'Check Status' : 'اسٹیٹس چیک کریں'}
                  </button>
                )}
              </div>
            )}
            {!isVerified && (
              <button
                type="button"
                onClick={onGoogleSignIn}
                className="w-full h-11 rounded-xl bg-[#183F32] text-[#F7F5EF] text-sm font-semibold hover:bg-[#112D23] transition-colors"
              >
                {t(lang, 'googleSignIn')}
              </button>
            )}
            <button
              type="button"
              onClick={onProceedAfterVerification}
              className={`w-full h-11 rounded-xl text-sm font-semibold transition-colors flex items-center justify-center gap-2 ${
                isVerified
                  ? 'bg-[#183F32] text-[#F7F5EF] hover:bg-[#112D23]'
                  : 'border border-[#183F32] text-[#183F32] hover:bg-[#EFE8D8]/60'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {lang === 'en'
                  ? 'Submit for Admin Approval'
                  : 'ایڈمن کی منظوری کے لیے جمع کروائیں'}
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 7. MOBILE VERIFICATION SCREEN (Real Firebase Phone Auth OTP — Zero Fake OTPs)
  if (route.name === 'mobile_verification') {
    const rawCode = pendingProfile?.countryCode || '+44';
    const rawDigits = (pendingProfile?.mobileNumber || '').replace(/\D/g, '');
    const e164Phone = rawDigits ? `${rawCode}${rawDigits}` : '';
    const displayPhone = pendingProfile?.mobileNumber
      ? `${rawCode} ${pendingProfile.mobileNumber}`
      : lang === 'en'
        ? 'No mobile number provided'
        : 'موبائل نمبر درج نہیں';
    const isMobileVerified = Boolean(pendingProfile?.mobileVerified);

    const handleSendOtp = async () => {
      if (!e164Phone || rawDigits.length < 7) {
        setOtpFeedback(
          lang === 'en'
            ? 'Enter a valid international mobile number during registration to request an SMS OTP.'
            : 'ایس ایم ایس او ٹی پی کے لیے درست بین الاقوامی موبائل نمبر درکار ہے۔',
        );
        return;
      }
      if (!onSendMobileOtp) return;
      setOtpBusy(true);
      setOtpFeedback('');
      try {
        const res = await onSendMobileOtp(e164Phone);
        setOtpSent(res.sent);
        setOtpFeedback(res.message);
      } finally {
        setOtpBusy(false);
      }
    };

    const handleVerifyOtp = async (e: React.FormEvent) => {
      e.preventDefault();
      if (otpCode.replace(/\D/g, '').length !== 6) {
        setOtpFeedback(
          lang === 'en'
            ? 'Please enter the 6-digit SMS verification code.'
            : 'براہِ کرم 6 ہندسوں کا ایس ایم ایس کوڈ درج کریں۔',
        );
        return;
      }
      if (!onVerifyMobileOtp) return;
      setOtpBusy(true);
      setOtpFeedback('');
      try {
        const res = await onVerifyMobileOtp(otpCode.replace(/\D/g, ''));
        setOtpFeedback(res.message);
      } finally {
        setOtpBusy(false);
      }
    };

    return (
      <div className="min-h-screen bg-[#F7F5EF] flex items-center justify-center p-5">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[#E6DFD1] p-6 space-y-5">
          <div className="grid grid-cols-3 gap-2">
            {[
              { n: 1, en: 'Account', ur: 'اکاؤنٹ' },
              { n: 2, en: 'Email', ur: 'ای میل' },
              { n: 3, en: 'Mobile OTP', ur: 'موبائل' },
            ].map((s) => (
              <div key={s.n} className="space-y-1">
                <div className="h-1.5 rounded-full bg-[#183F32]" />
                <p className={`text-[11px] truncate ${s.n === 3 ? 'font-semibold text-[#183F32]' : 'text-[#65716B]'}`}>
                  {s.n}. {lang === 'en' ? s.en : s.ur}
                </p>
              </div>
            ))}
          </div>

          <div className="w-12 h-12 rounded-2xl bg-[#EFE8D8] flex items-center justify-center text-[#183F32]">
            <Smartphone className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#183F32]">
              {lang === 'en' ? 'Mobile Number Verification' : 'موبائل نمبر کی تصدیق'}
            </h1>
            <p className="text-sm text-[#414B47] mt-1.5 leading-relaxed">
              {lang === 'en' ? 'Registered international number: ' : 'درج کردہ بین الاقوامی نمبر: '}
              <span dir="ltr" className="inline-block font-semibold text-[#1F2623] tabular-nums">
                {displayPhone}
              </span>
            </p>
            <p className="text-xs mt-1 font-medium text-[#183F32]">
              {lang === 'en' ? 'Status: ' : 'اسٹیٹس: '}
              {isMobileVerified
                ? lang === 'en'
                  ? 'Verified via SMS OTP'
                  : 'ایس ایم ایس او ٹی پی سے تصدیق شدہ'
                : lang === 'en'
                  ? 'Unverified (Awaiting SMS OTP)'
                  : 'غیر تصدیق شدہ (او ٹی پی باقی ہے)'}
            </p>
          </div>

          <div id="recaptcha-container" />

          {!isMobileVerified && onSendMobileOtp && (
            <div className="space-y-3">
              <button
                type="button"
                disabled={otpBusy || !e164Phone}
                onClick={handleSendOtp}
                className="w-full h-11 rounded-xl border border-[#183F32] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8]/60 transition-colors disabled:opacity-50"
              >
                {otpBusy
                  ? lang === 'en'
                    ? 'Sending SMS OTP…'
                    : 'او ٹی پی بھیجا جا رہا ہے…'
                  : otpSent
                    ? lang === 'en'
                      ? 'Resend SMS OTP'
                      : 'دوبارہ او ٹی پی بھیجیں'
                    : lang === 'en'
                      ? 'Send Live SMS OTP'
                      : 'لائیو ایس ایم ایس او ٹی پی بھیجیں'}
              </button>

              {otpSent && (
                <form onSubmit={handleVerifyOtp} className="space-y-2">
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'Enter 6-Digit OTP Code' : '6 ہندسوں کا او ٹی پی کوڈ درج کریں'}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      dir="ltr"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="123456"
                      className={`${FIELD_CLASS} flex-1 tracking-[0.25em] font-mono text-center`}
                    />
                    <button
                      type="submit"
                      disabled={otpBusy}
                      className="h-9 px-4 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23] disabled:opacity-60"
                    >
                      {lang === 'en' ? 'Verify' : 'تصدیق'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {otpFeedback && (
            <p className="text-xs text-[#183F32] bg-[#EFE8D8]/70 rounded-xl p-3 leading-relaxed">
              {otpFeedback}
            </p>
          )}

          <div className="rounded-xl bg-[#F7F5EF] p-4 text-xs text-[#414B47] space-y-2">
            <div className="flex items-center gap-2 font-semibold text-[#183F32]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'en'
                  ? 'Admin Approval Before Booking'
                  : 'بکنگ سے پہلے ایڈمن کی منظوری'}
              </span>
            </div>
            <p className="leading-relaxed">
              {lang === 'en'
                ? 'After email and mobile OTP verification, your new account request is sent to the Admin team for approval. Once approved, you will receive a message that your account is successfully approved and ready to book.'
                : 'ای میل اور موبائل او ٹی پی کی تصدیق کے بعد آپ کے نئے اکاؤنٹ کی درخواست منظوری کے لیے ایڈمن کو بھیجی جاتی ہے۔ منظوری کے بعد آپ کو پیغام ملے گا اور آپ بکنگ کر سکیں گے۔'}
            </p>
          </div>

          <button
            type="button"
            onClick={onProceedAfterVerification}
            className="w-full h-12 rounded-xl bg-[#183F32] text-[#F7F5EF] text-sm font-semibold hover:bg-[#112D23] transition-colors flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {lang === 'en'
                ? 'Submit for Admin Approval'
                : 'ایڈمن کی منظوری کے لیے جمع کروائیں'}
            </span>
          </button>
        </div>
      </div>
    );
  }

  // 8. FORGOT PASSWORD SCREEN
  if (route.name === 'forgot_password') {
    const handleReset = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetEmail.trim())) {
        setResetFeedback(
          lang === 'en' ? 'Please enter a valid email address.' : 'درست ای میل ایڈریس درج کریں۔',
        );
        return;
      }
      const msg = await onResetPassword(resetEmail.trim());
      setResetFeedback(msg);
    };

    return (
      <div className="min-h-screen bg-[#F7F5EF] flex items-center justify-center p-5">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[#E6DFD1] p-6 space-y-5">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'login' })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#183F32]"
          >
            <BackArrow className="w-4 h-4" />
            <span>{t(lang, 'back')}</span>
          </button>

          <div>
            <h1 className="font-display text-2xl font-semibold text-[#183F32]">
              {lang === 'en' ? 'Account Recovery' : 'اکاؤنٹ کی بحالی'}
            </h1>
            <p className="text-sm text-[#414B47] mt-1">
              {lang === 'en'
                ? 'Enter the email address associated with your Grave Care account to receive a password reset link.'
                : 'پاس ورڈ ری سیٹ لنک حاصل کرنے کے لیے اپنا رجسٹرڈ ای میل ایڈریس درج کریں۔'}
            </p>
          </div>

          <form onSubmit={handleReset} className="space-y-3">
            <div>
              <label className={LABEL_CLASS}>{t(lang, 'emailLabel')}</label>
              <input
                type="email"
                dir="ltr"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="name@example.com"
                className={FIELD_CLASS}
              />
            </div>

            {resetFeedback && (
              <p className="text-xs text-[#183F32] bg-[#EFE8D8]/70 rounded-lg p-2.5">{resetFeedback}</p>
            )}

            <button
              type="submit"
              className="w-full h-10 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23] transition-colors"
            >
              {lang === 'en' ? 'Send Reset Email' : 'ری سیٹ ای میل بھیجیں'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return null;
}
