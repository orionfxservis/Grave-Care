import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  Globe,
  Headset,
  Lock,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  MessageSquareQuote,
  Play,
  RefreshCw,
  Share,
  ShieldCheck,
  Smartphone,
  Star,
  UserCheck,
  X,
} from 'lucide-react';
import { BrandEmblem } from '../components/BrandEmblem';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  DEFAULT_PUBLIC_SITE_CONFIG,
  fetchPublicAdditionalCharges,
  fetchPublicPublishedServices,
  fetchPublicReviews,
  fetchPublicSiteConfig,
  fetchPublicUpcomingSessions,
  fetchPublicWorkProgress,
  LANDING_ABOUT_IMAGE,
  LANDING_HERO_IMAGE,
  LANDING_PROGRESS_IMAGE,
  sanitizeSafeHref,
  submitPublicContactForm,
  submitPublicCustomerReview,
} from '../lib/landingContentService';
import { submitGuestSupportTicket } from '../lib/firestoreService';
import {
  CareService,
  Language,
  PublicCustomerReview,
  PublicSiteConfig,
  PublicWorkProgressItem,
  VisitingSession,
  WorkProgressStage,
} from '../types/app';
import {
  type AdditionalChargeConfig,
  CanonicalServiceCategory,
  LAUNCH_PACKAGES_DISCLAIMER,
  normalizeServiceCategory,
  RECOMMENDED_ADDITIONAL_CHARGES,
  RECOMMENDED_LAUNCH_PACKAGES,
  SERVICE_CATEGORIES,
} from '../data/servicesCatalog';

interface LandingPageProps {
  onOpenCustomerApp: () => void;
  onOpenAdminLogin: () => void;
}

type PolicyKey = 'privacy' | 'terms' | 'provider' | 'cancellation';

const NAV_LINKS = [
  { id: 'home', label: 'Home', labelUr: 'ہوم' },
  { id: 'about', label: 'About Us', labelUr: 'ہمارے بارے میں' },
  { id: 'services', label: 'Our Services', labelUr: 'ہماری خدمات' },
  { id: 'how-it-works', label: 'How It Works', labelUr: 'طریقہ کار' },
  { id: 'work-progress', label: 'Work Progress', labelUr: 'کام کی جھلکیاں' },
  { id: 'sessions', label: 'Visiting Sessions', labelUr: 'وزٹ شیڈول' },
  { id: 'reviews', label: 'Reviews', labelUr: 'آراء' },
  { id: 'contact', label: 'Contact', labelUr: 'رابطہ' },
] as const;

const LAUNCH_PACKAGE_UR: Record<
  string,
  { tierLabel?: string; title: string; description: string }
> = {
  launch_basic_grave_care: {
    tierLabel: 'ابتدائی پیکج',
    title: 'بنیادی قبر کی دیکھ بھال',
    description: 'بنیادی صفائی اور تکمیل کی تصاویر۔',
  },
  launch_cleaning_washing: {
    title: 'صفائی اور دھلائی',
    description: 'مکمل صفائی اور احتیاط سے قبر کی دھلائی۔',
  },
  launch_flowers_care: {
    title: 'پھول اور دیکھ بھال',
    description: 'بنیادی صفائی اور تازہ پھولوں کی چادر، موسمی دستیابی کے مطابق۔',
  },
  launch_documented_visit: {
    title: 'دستاویزی وزٹ',
    description: 'طے شدہ حاضری، تصاویر اور تحریری رپورٹ۔',
  },
  launch_monthly_care: {
    title: 'ماہانہ دیکھ بھال',
    description: 'ماہانہ چار طے شدہ دیکھ بھال کے دورے۔',
  },
  launch_annual_care: {
    tierLabel: 'پریمیم پیکج',
    title: 'سالانہ دیکھ بھال',
    description: 'مکمل دستاویزات کے ساتھ سالانہ 48 طے شدہ دورے۔',
  },
};

const HOW_IT_WORKS_STEPS = [
  {
    num: '01',
    title: 'Create an account',
    titleUr: 'اکاؤنٹ بنائیں',
    desc: 'Register with your email and international or Pakistani contact details so our team can verify your profile and keep you updated.',
    descUr: 'اپنے ای میل اور پاکستانی یا بین الاقوامی رابطہ تفصیلات کے ساتھ رجسٹر ہوں تاکہ ہماری ٹیم آپ کے اکاؤنٹ کی تصدیق کر سکے۔',
  },
  {
    num: '02',
    title: 'Register a grave and submit supporting documents',
    titleUr: 'قبر رجسٹر کریں اور دستاویزات جمع کروائیں',
    desc: 'Add your loved one’s cemetery details and upload supporting allotment or burial documentation for administrative verification.',
    descUr: 'قبرستان کی تفصیلات درج کریں اور تصدیق کے لیے قبر کی پرچی یا تدفین کی دستاویزات اپ لوڈ کریں۔',
  },
  {
    num: '03',
    title: 'Select a service and available visiting session',
    titleUr: 'سروس اور دستیاب وزٹ سیشن منتخب کریں',
    desc: 'Choose from published care services and reserve an open time slot within an announced cemetery visiting session.',
    descUr: 'شائع شدہ خدمات میں سے انتخاب کریں اور اعلان کردہ قبرستان وزٹ سیشن میں دستیاب وقت محفوظ کریں۔',
  },
  {
    num: '04',
    title: 'Complete secure payment',
    titleUr: 'محفوظ ادائیگی مکمل کریں',
    desc: 'Review the transparent itemized breakdown and confirm your booking through verified payment checkout with an official invoice.',
    descUr: 'شفاف قیمت کی تفصیل دیکھیں اور مستند رسید کے ساتھ محفوظ ادائیگی کے ذریعے اپنی بکنگ کی تصدیق کریں۔',
  },
  {
    num: '05',
    title: 'Receive service completion updates and photographs/videos',
    titleUr: 'کام کی تکمیل کی اپ ڈیٹس اور تصاویر/ویڈیوز حاصل کریں',
    desc: 'Follow each stage of the visit and view private before-and-after photographs and video documentation inside your account.',
    descUr: 'وزٹ کے ہر مرحلے سے باخبر رہیں اور اپنے نجی اکاؤنٹ میں کام سے پہلے اور بعد کی تصاویر و ویڈیوز دیکھیں۔',
  },
] as const;

const TRUST_PILLARS = [
  {
    title: 'Customer Account Verification',
    titleUr: 'صارف اکاؤنٹ کی تصدیق',
    desc: 'Every registered customer profile is reviewed and verified before sensitive grave documentation and visit requests are processed.',
    descUr: 'ہر رجسٹرڈ صارف کے اکاؤنٹ کا جائزہ اور تصدیق کی جاتی ہے تاکہ حساس دستاویزات اور وزٹ کی درخواستیں محفوظ رہیں۔',
    icon: UserCheck,
  },
  {
    title: 'Grave Certificate Verification',
    titleUr: 'قبر کی دستاویزات کی تصدیق',
    desc: 'Supporting allotment certificates and burial records are checked independently to ensure care is performed at the exact verified resting place.',
    descUr: 'الٹمنٹ سرٹیفکیٹ اور تدفین کے ریکارڈ کی آزادانہ جانچ کی جاتی ہے تاکہ خدمت بالکل درست قبر پر انجام دی جائے۔',
    icon: FileCheck2,
  },
  {
    title: 'Secure Payments',
    titleUr: 'محفوظ ادائیگیاں',
    desc: 'Itemized pricing is confirmed before checkout, payment records are verified without exposing raw card details, and official invoices are retained.',
    descUr: 'ادائیگی سے قبل مکمل تفصیل دکھائی جاتی ہے، کارڈ کی تفصیلات محفوظ رہتی ہیں اور باضابطہ رسید فراہم کی جاتی ہے۔',
    icon: Lock,
  },
  {
    title: 'Private Customer Photographs & Videos',
    titleUr: 'نجی تصاویر اور ویڈیوز',
    desc: 'Before-and-after photos and walkthrough videos are stored privately for the account holder and are never made public without explicit approval.',
    descUr: 'کام سے پہلے اور بعد کی تصاویر اور ویڈیوز صرف اکاؤنٹ مالک کے لیے محفوظ رکھی جاتی ہیں اور بغیر اجازت شائع نہیں کی جاتیں۔',
    icon: ShieldCheck,
  },
  {
    title: 'Scheduled Visiting Sessions',
    titleUr: 'طے شدہ وزٹ سیشنز',
    desc: 'Cemetery visits are announced in advance with clear dates, time windows, and live slot capacity so families know when work takes place.',
    descUr: 'قبرستان کے دوروں کا اعلان پیشگی تاریخ، وقت اور دستیاب سلاٹس کے ساتھ کیا جاتا ہے تاکہ اہلِ خانہ باخبر رہیں۔',
    icon: Calendar,
  },
  {
    title: 'Transparent Service Pricing',
    titleUr: 'شفاف اور واضح نرخ',
    desc: 'Published service rates, logistics charges, and applicable taxes are displayed clearly upfront, and confirmed bookings keep their original price.',
    descUr: 'سروس کے نرخ اور اضافی اخراجات پہلے سے واضح دکھائے جاتے ہیں اور تصدیق شدہ بکنگ کی قیمت برقرار رہتی ہے۔',
    icon: CheckCircle2,
  },
  {
    title: 'Dedicated Customer Support',
    titleUr: 'مخصوص کسٹمر سپورٹ',
    desc: 'Reach our support team via WhatsApp, email, or in-app support tickets whenever you need assistance with registration, bookings, or visits.',
    descUr: 'رجسٹریشن، بکنگ یا وزٹ میں مدد کے لیے واٹس ایپ، ای میل یا ایپ سپورٹ کے ذریعے کسی بھی وقت رابطہ کریں۔',
    icon: MessageCircle,
  },
] as const;

const POLICY_COPY: Record<PolicyKey, { title: string; paragraphs: string[] }> = {
  privacy: {
    title: 'Privacy Policy',
    paragraphs: [
      'Grave Care collects only the personal, contact, and grave documentation details needed to verify your identity, locate the registered grave accurately, coordinate cemetery visits, and deliver private service updates.',
      'Grave certificates, burial receipts, customer phone numbers, booking identifiers, and private before-and-after visit media are strictly restricted to the verified account owner and authorized Grave Care staff.',
      'No private customer photograph, video, or grave record is published on the public website unless explicitly anonymized and approved for public display.',
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    paragraphs: [
      'Use of the Grave Care platform requires accurate registration information and valid supporting documentation for each grave registered for maintenance.',
      'Bookings are subject to published visiting session availability and cemetery operating hours. Confirmed bookings retain the exact published service pricing captured at checkout.',
      'Customers agree to provide respectful instructions and valid contact information for visit confirmations and completion notices.',
    ],
  },
  provider: {
    title: 'Service Provider Agreement',
    paragraphs: [
      'Grave Care coordinates assigned local caretakers to carry out cleaning, washing, flower placement, minor maintenance, and visual documentation in accordance with cemetery rules and local etiquette.',
      'Assignments are executed within the confirmed visiting session window whenever cemetery access and weather conditions safely permit. If access is disrupted, customers are notified promptly regarding rescheduling.',
    ],
  },
  cancellation: {
    title: 'Cancellation & Refund Policy',
    paragraphs: [
      'Bookings may be cancelled or rescheduled prior to the commencement of the scheduled visiting session in accordance with the booking notice window shown at checkout.',
      'When an administrator cancels a visiting session, affected bookings are updated automatically and eligible verified payments are processed strictly through the authorized payment gateway refund workflow.',
    ],
  },
};

function formatPricePkr(amount: number, currency = 'PKR'): string {
  return `${currency} ${Math.round(amount).toLocaleString('en-PK')}`;
}

function buildWhatsappHref(rawNumber: string, text: string): string {
  const digits = (rawNumber || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

const ResilientImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  loading?: 'eager' | 'lazy';
}> = ({ src, alt, className = '', fallbackLabel = 'Grave Care', loading = 'lazy' }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#183F32] via-[#214F3F] to-[#112D23] p-6 text-center text-[#F7F5EF] ${className}`}
        role="img"
        aria-label={alt}
      >
        <BrandEmblem size={64} inverted />
        <span className="mt-3 font-display text-lg font-semibold tracking-wide text-[#EFE8D8]">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export const LandingPage: React.FC<LandingPageProps> = ({
  onOpenCustomerApp,
  onOpenAdminLogin,
}) => {
  const [siteConfig, setSiteConfig] = useState<PublicSiteConfig>(DEFAULT_PUBLIC_SITE_CONFIG);
  const [services, setServices] = useState<CareService[]>([]);
  const [additionalCharges, setAdditionalCharges] = useState<AdditionalChargeConfig[]>(
    RECOMMENDED_ADDITIONAL_CHARGES,
  );
  const [sessions, setSessions] = useState<VisitingSession[]>([]);
  const [workProgress, setWorkProgress] = useState<PublicWorkProgressItem[]>([]);
  const [reviews, setReviews] = useState<PublicCustomerReview[]>([]);

  const [lang, setLang] = useState<Language>(() => {
    try {
      return window.localStorage.getItem('grave_care_lang') === 'ur' ? 'ur' : 'en';
    } catch {
      return 'en';
    }
  });
  const isUr = lang === 'ur';

  const handleSetLang = useCallback((next: Language) => {
    setLang(next);
    try {
      window.localStorage.setItem('grave_care_lang', next);
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showFullCatalog, setShowFullCatalog] = useState(false);
  const [serviceCategoryFilter, setServiceCategoryFilter] = useState<'all' | CanonicalServiceCategory>('cleaning');
  const [stageFilter, setStageFilter] = useState<'all' | WorkProgressStage>('all');

  // Interactive modals
  const [activeMedia, setActiveMedia] = useState<PublicWorkProgressItem | null>(null);
  const [activeSession, setActiveSession] = useState<VisitingSession | null>(null);
  const [showOnlineSupportModal, setShowOnlineSupportModal] = useState(false);
  const [osName, setOsName] = useState('');
  const [osWhatsapp, setOsWhatsapp] = useState('');
  const [osEmail, setOsEmail] = useState('');
  const [osMessage, setOsMessage] = useState('');
  const [osSubmitting, setOsSubmitting] = useState(false);
  const [osError, setOsError] = useState('');
  const [osSent, setOsSent] = useState(false);

  const handleCloseOnlineSupport = () => {
    if (osSubmitting) return;
    setShowOnlineSupportModal(false);
    setOsError('');
    if (osSent) {
      setOsName('');
      setOsWhatsapp('');
      setOsEmail('');
      setOsMessage('');
      setOsSent(false);
    }
  };

  const handleOnlineSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOsError('');
    if (osName.trim().length < 2) {
      setOsError(isUr ? 'براہِ کرم اپنا نام درج کریں۔' : 'Please enter your name.');
      return;
    }
    if (osWhatsapp.replace(/\D/g, '').length < 6) {
      setOsError(isUr ? 'براہِ کرم درست واٹس ایپ نمبر درج کریں۔' : 'Please enter a valid WhatsApp number.');
      return;
    }
    if (osMessage.trim().length < 5) {
      setOsError(
        isUr
          ? 'براہِ کرم اپنا پیغام درج کریں (کم از کم 5 حروف)۔'
          : 'Please enter your message (at least 5 characters).',
      );
      return;
    }
    setOsSubmitting(true);
    try {
      await submitGuestSupportTicket({
        userName: osName.trim(),
        whatsappNumber: osWhatsapp.trim(),
        email: osEmail.trim() || undefined,
        message: osMessage.trim(),
        sourceLabel: 'Online Support',
      });
      setOsSent(true);
    } catch (err) {
      setOsError(
        err instanceof Error && err.message
          ? err.message
          : isUr
            ? 'پیغام ارسال نہیں ہو سکا۔ براہِ کرم دوبارہ کوشش کریں۔'
            : 'Could not send your support request. Please try again.',
      );
    } finally {
      setOsSubmitting(false);
    }
  };

  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 300);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!activeSession && !showOnlineSupportModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [activeSession, showOnlineSupportModal]);
  const [activePolicy, setActivePolicy] = useState<PolicyKey | null>(null);
  const [bookingNotice, setBookingNotice] = useState<{
    title: string;
    priceLabel: string;
    messageEn?: string;
    messageUr?: string;
  } | null>(null);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showInstallModal, setShowInstallModal] = useState(false);

  // Customer Review submission popup modal
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [revName, setRevName] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revDate, setRevDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [revCategory, setRevCategory] = useState(
    `${SERVICE_CATEGORIES[0].code}. ${SERVICE_CATEGORIES[0].labelEn}`,
  );
  const [revText, setRevText] = useState('');
  const [revConsent, setRevConsent] = useState(false);
  const [revSubmitting, setRevSubmitting] = useState(false);
  const [revError, setRevError] = useState('');
  const [revSubmitted, setRevSubmitted] = useState(false);

  const openCustomerReviewModal = useCallback(() => {
    setRevError('');
    setRevSubmitted(false);
    setRevDate(new Date().toISOString().slice(0, 10));
    setShowReviewModal(true);
  }, []);

  const handleSubmitCustomerReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevError('');
    if (revName.trim().length < 2) {
      setRevError(
        isUr
          ? 'براہِ کرم اپنا نام درج کریں (کم از کم 2 حروف)۔'
          : 'Please enter your display name (at least 2 characters).',
      );
      return;
    }
    if (revText.trim().length < 10) {
      setRevError(
        isUr
          ? 'براہِ کرم اپنی رائے میں کم از کم 10 حروف لکھیں۔'
          : 'Please write at least 10 characters in your review.',
      );
      return;
    }
    if (!revConsent) {
      setRevError(
        isUr
          ? 'براہِ کرم تصدیق کریں کہ یہ آپ کی حقیقی رائے ہے اور منظوری کے بعد شائع کی جا سکتی ہے۔'
          : 'Please confirm this is genuine feedback approved for public display after Admin review.',
      );
      return;
    }
    setRevSubmitting(true);
    try {
      await submitPublicCustomerReview({
        displayName: revName.trim(),
        rating: revRating,
        reviewDate: revDate || new Date().toISOString().slice(0, 10),
        serviceCategory: revCategory.trim() || 'Basic Grave Cleaning',
        reviewText: revText.trim(),
      });
      setRevSubmitted(true);
      setRevName('');
      setRevRating(5);
      setRevCategory(`${SERVICE_CATEGORIES[0].code}. ${SERVICE_CATEGORIES[0].labelEn}`);
      setRevText('');
      setRevConsent(false);
    } catch (err) {
      setRevError(
        err instanceof Error && err.message
          ? err.message
          : isUr
            ? 'رائے محفوظ نہیں ہو سکی۔ براہِ کرم دوبارہ کوشش کریں۔'
            : 'Could not submit your review right now. Please try again.',
      );
    } finally {
      setRevSubmitting(false);
    }
  };
  const [copiedAppLink, setCopiedAppLink] = useState(false);

  const handleDownloadMobileApp = useCallback(async () => {
    if (isInstalled) {
      onOpenCustomerApp();
      return;
    }
    if (isInstallable) {
      await install();
      return;
    }
    setShowInstallModal(true);
  }, [install, isInstallable, isInstalled, onOpenCustomerApp]);

  const handleCopyAppLink = useCallback(async () => {
    const appUrl = new URL('./?view=customer', window.location.href).toString();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(appUrl);
      } else {
        const temp = document.createElement('textarea');
        temp.value = appUrl;
        temp.setAttribute('readonly', '');
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
      }
      setCopiedAppLink(true);
      window.setTimeout(() => setCopiedAppLink(false), 2500);
    } catch {
      setCopiedAppLink(false);
    }
  }, []);

  // Contact form state
  const formLoadedAtRef = useRef<number>(Date.now());
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactTopic, setContactTopic] = useState('Service & Pricing Inquiry');
  const [contactMessage, setContactMessage] = useState('');
  const [honeypotWebsite, setHoneypotWebsite] = useState('');
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactError, setContactError] = useState('');
  const [contactSuccessRef, setContactSuccessRef] = useState('');

  const loadAllPublicData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [cfgRes, srvRes, addRes, sessRes, wpRes, revRes] = await Promise.allSettled([
        fetchPublicSiteConfig(),
        fetchPublicPublishedServices(),
        fetchPublicAdditionalCharges(),
        fetchPublicUpcomingSessions(),
        fetchPublicWorkProgress(),
        fetchPublicReviews(),
      ]);

      if (cfgRes.status === 'fulfilled') setSiteConfig(cfgRes.value);
      if (srvRes.status === 'fulfilled') setServices(srvRes.value);
      if (addRes.status === 'fulfilled' && addRes.value.length > 0) {
        setAdditionalCharges(addRes.value);
      }
      if (sessRes.status === 'fulfilled') setSessions(sessRes.value);
      if (wpRes.status === 'fulfilled') setWorkProgress(wpRes.value);
      if (revRes.status === 'fulfilled') setReviews(revRes.value);

      if (srvRes.status === 'rejected' && sessRes.status === 'rejected') {
        setLoadError('Unable to load live services and visiting sessions right now.');
      }
    } catch {
      setLoadError('Unable to load live website data. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllPublicData();
  }, [loadAllPublicData]);

  // Sync document language and text direction (LTR for English, RTL for Urdu)
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
  }, [lang]);

  // Dynamic SEO, OpenGraph, Twitter Card, Canonical URL & JSON-LD structured data
  useEffect(() => {
    const canonical =
      siteConfig.seoCanonicalUrl ||
      `${window.location.origin}${window.location.pathname}`;
    const pageTitle = siteConfig.seoPageTitle || DEFAULT_PUBLIC_SITE_CONFIG.seoPageTitle;
    const metaDesc =
      siteConfig.seoMetaDescription || DEFAULT_PUBLIC_SITE_CONFIG.seoMetaDescription;
    const ogTitle = siteConfig.seoOgTitle || pageTitle;
    const ogDesc = siteConfig.seoOgDescription || metaDesc;
    const ogImage = siteConfig.seoOgImageUrl || DEFAULT_PUBLIC_SITE_CONFIG.seoOgImageUrl;
    const absoluteOgImage = ogImage.startsWith('http')
      ? ogImage
      : new URL(ogImage, window.location.href).toString();

    document.title = pageTitle;

    const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
      if (!content) return;
      let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    upsertMeta('name', 'description', metaDesc);
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:site_name', 'Grave Care');
    upsertMeta('property', 'og:title', ogTitle);
    upsertMeta('property', 'og:description', ogDesc);
    upsertMeta('property', 'og:url', canonical);
    upsertMeta('property', 'og:image', absoluteOgImage);
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', ogTitle);
    upsertMeta('name', 'twitter:description', ogDesc);
    upsertMeta('name', 'twitter:image', absoluteOgImage);

    let canonicalLink = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', canonical);

    if (siteConfig.seoFaviconUrl) {
      let iconLink = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
      if (!iconLink) {
        iconLink = document.createElement('link');
        iconLink.setAttribute('rel', 'icon');
        document.head.appendChild(iconLink);
      }
      iconLink.setAttribute('href', siteConfig.seoFaviconUrl);
    }

    // Honest Organization + Service JSON-LD (only real configured contact & live published services)
    const ldJson: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'Grave Care Pakistan',
      url: canonical,
      description: metaDesc,
      areaServed: {
        '@type': 'Country',
        name: 'Pakistan',
      },
      ...(siteConfig.contactEmail ? { email: siteConfig.contactEmail } : {}),
      ...(siteConfig.contactWhatsapp ? { telephone: siteConfig.contactWhatsapp } : {}),
      ...(services.length > 0
        ? {
            hasOfferCatalog: {
              '@type': 'OfferCatalog',
              name: 'Grave Care Services',
              itemListElement: services.slice(0, 12).map((s) => ({
                '@type': 'Offer',
                itemOffered: {
                  '@type': 'Service',
                  name: s.titleEn,
                  description: s.shortEn,
                },
                price: String(s.pricePkr),
                priceCurrency: s.currency || 'PKR',
              })),
            },
          }
        : {}),
    };

    const scriptId = 'gravecare-structured-data';
    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(ldJson);

    return () => {
      const existing = document.getElementById(scriptId);
      if (existing) existing.remove();
    };
  }, [siteConfig, services]);

  const serviceNameById = useMemo(
    () => new Map(services.map((s) => [s.id, s.titleEn])),
    [services],
  );

  const servicesByCategory = useMemo(() => {
    const grouped = new Map<CanonicalServiceCategory, CareService[]>();
    for (const cat of SERVICE_CATEGORIES) {
      grouped.set(cat.id, []);
    }
    for (const srv of services) {
      const cat = normalizeServiceCategory(srv.category);
      const list = grouped.get(cat) || [];
      list.push(srv);
      grouped.set(cat, list);
    }
    return grouped;
  }, [services]);

  const visibleServiceGroups = useMemo(() => {
    const allNonEmpty = SERVICE_CATEGORIES.map((meta) => ({
      meta,
      items: servicesByCategory.get(meta.id) || [],
    })).filter((group) => group.items.length > 0);
    if (serviceCategoryFilter === 'all') return allNonEmpty;
    const selected = allNonEmpty.filter((g) => g.meta.id === serviceCategoryFilter);
    return selected.length > 0 ? selected : allNonEmpty.slice(0, 1);
  }, [serviceCategoryFilter, servicesByCategory]);

  const filteredWorkProgress = useMemo(() => {
    if (stageFilter === 'all') return workProgress;
    return workProgress.filter((item) => item.stage === stageFilter);
  }, [workProgress, stageFilter]);

  const scrollToSection = (sectionId: string) => {
    setMobileMenuOpen(false);
    const cleanId = sectionId.replace(/^#/, '');
    const target = document.getElementById(cleanId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleCtaLink = (href: string, fallbackAction: () => void) => {
    const safe = sanitizeSafeHref(href);
    if (!safe) {
      fallbackAction();
      return;
    }
    if (safe.startsWith('#')) {
      scrollToSection(safe);
      return;
    }
    if (safe === '?view=customer' || safe === '#customer') {
      onOpenCustomerApp();
      return;
    }
    if (safe.startsWith('http://') || safe.startsWith('https://')) {
      window.location.href = safe;
      return;
    }
    fallbackAction();
  };

  const handleOpenPolicy = (key: PolicyKey, configuredUrl?: string) => {
    const safe = sanitizeSafeHref(configuredUrl);
    if (
      safe &&
      (safe.startsWith('https://') || safe.startsWith('http://') || safe.startsWith('/'))
    ) {
      window.location.href = safe;
      return;
    }
    setActivePolicy(key);
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError('');
    setContactSuccessRef('');

    const name = contactName.trim();
    const email = contactEmail.trim();
    const phone = contactPhone.trim();
    const message = contactMessage.trim();

    if (name.length < 2) {
      setContactError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      setContactError('Please enter a valid email address.');
      return;
    }
    if (phone && !/^[+\d\s\-()]{7,32}$/.test(phone)) {
      setContactError('Please enter a valid phone or WhatsApp number.');
      return;
    }
    if (message.length < 15) {
      setContactError('Please describe your question or request (at least 15 characters).');
      return;
    }

    setContactSubmitting(true);
    try {
      const res = await submitPublicContactForm({
        fullName: name,
        email,
        phone,
        topic: contactTopic,
        message,
        website: honeypotWebsite,
        startedAt: formLoadedAtRef.current,
      });
      setContactSuccessRef(res.inquiryRef);
      setContactName('');
      setContactEmail('');
      setContactPhone('');
      setContactMessage('');
      formLoadedAtRef.current = Date.now();
    } catch (err) {
      setContactError(
        err instanceof Error ? err.message : 'Unable to send your message right now.',
      );
    } finally {
      setContactSubmitting(false);
    }
  };

  const whatsappHref = buildWhatsappHref(
    siteConfig.contactWhatsapp,
    'Assalamu Alaikum, I would like information about Grave Care services in Pakistan.',
  );

  const primarySocialLinks = [
    {
      id: 'facebook',
      label: 'Facebook',
      url: sanitizeSafeHref(siteConfig.socialFacebook) || 'https://www.facebook.com',
    },
    {
      id: 'tiktok',
      label: 'TikTok',
      url: sanitizeSafeHref(siteConfig.socialTiktok) || 'https://www.tiktok.com',
    },
    {
      id: 'instagram',
      label: 'Instagram',
      url: sanitizeSafeHref(siteConfig.socialInstagram) || 'https://www.instagram.com',
    },
  ] as const;

  const extraSocialLinks = [
    { label: 'YouTube', url: sanitizeSafeHref(siteConfig.socialYoutube) },
    { label: 'LinkedIn', url: sanitizeSafeHref(siteConfig.socialLinkedin) },
  ].filter((item) => Boolean(item.url));

  const stageLabels: Record<WorkProgressStage, string> = isUr
    ? {
        before: 'خدمت سے پہلے',
        during: 'کام جاری ہے',
        after: 'خدمت کے بعد',
      }
    : {
        before: 'Before Service',
        during: 'Work in Progress',
        after: 'After Service',
      };

  return (
    <div dir={isUr ? 'rtl' : 'ltr'} className="min-h-screen bg-[#F7F5EF] text-[#414B47]">
      {/* Sticky Navigation Header */}
      <header className="sticky top-0 z-40 border-b border-[#E6DFD1] bg-[#F7F5EF]/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Mobile Two-Line Header */}
          <div className="flex flex-col gap-2 py-2 md:hidden">
            <div className="flex items-center justify-between gap-2">
              <a
                href="#home"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('home');
                }}
                className="flex shrink-0 items-center gap-2 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#183F32]"
              >
                <BrandEmblem size={36} />
                <span className="font-display text-xl font-bold tracking-tight text-[#183F32]">
                  {isUr ? 'گریو کیئر' : 'Grave Care'}
                </span>
              </a>

              <div
                role="group"
                aria-label="Language switcher"
                className="inline-flex h-9 shrink-0 items-center rounded-xl border border-[#D8C7A2] bg-white p-0.5 text-xs font-semibold"
              >
                <Globe className="mx-1.5 h-3.5 w-3.5 text-[#183F32]" />
                <button
                  type="button"
                  onClick={() => handleSetLang('en')}
                  aria-pressed={lang === 'en'}
                  className={`h-8 whitespace-nowrap rounded-lg px-2.5 transition-colors ${
                    lang === 'en'
                      ? 'bg-[#183F32] text-[#F7F5EF]'
                      : 'text-[#414B47] hover:text-[#183F32]'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => handleSetLang('ur')}
                  aria-pressed={lang === 'ur'}
                  className={`h-8 whitespace-nowrap rounded-lg px-2.5 transition-colors ${
                    lang === 'ur'
                      ? 'bg-[#183F32] text-[#F7F5EF]'
                      : 'text-[#414B47] hover:text-[#183F32]'
                  }`}
                >
                  اردو
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleDownloadMobileApp()}
                className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#183F32] px-3 py-1.5 text-center text-xs font-semibold leading-tight text-[#F7F5EF] transition-colors hover:bg-[#112D23] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#183F32] focus-visible:ring-offset-2"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {isUr
                    ? 'لاگ ان / رجسٹر کے لیے موبائل ایپ ڈاؤن لوڈ کریں'
                    : 'For Login / Register download Mobile App'}
                </span>
              </button>
              <button
                type="button"
                aria-label="Toggle navigation menu"
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E6DFD1] bg-white text-[#183F32]"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {/* Tablet / Desktop Single-Line Header */}
          <div className="hidden h-16 items-center justify-between gap-4 md:flex">
            <a
              href="#home"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('home');
              }}
              className="flex shrink-0 items-center gap-2.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#183F32]"
            >
              <BrandEmblem size={42} />
              <span className="font-display text-2xl font-bold tracking-tight text-[#183F32]">
                {isUr ? 'گریو کیئر' : 'Grave Care'}
              </span>
            </a>

            <nav
              aria-label="Primary navigation"
              className="hidden items-center gap-3.5 xl:flex 2xl:gap-5"
            >
              {NAV_LINKS.map((link) => (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(link.id);
                  }}
                  className="shrink-0 whitespace-nowrap text-[13px] font-medium text-[#414B47] transition-colors hover:text-[#183F32] hover:underline hover:underline-offset-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#183F32] 2xl:text-sm"
                >
                  {isUr ? link.labelUr : link.label}
                </a>
              ))}
            </nav>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              {/* Always-Visible EN | اردو Language Toggle */}
              <div
                role="group"
                aria-label="Language switcher"
                className="inline-flex h-9 shrink-0 items-center rounded-xl border border-[#D8C7A2] bg-white p-0.5 text-xs font-semibold"
              >
                <Globe className="mx-1.5 hidden h-3.5 w-3.5 text-[#183F32] sm:block" />
                <button
                  type="button"
                  onClick={() => handleSetLang('en')}
                  aria-pressed={lang === 'en'}
                  className={`h-8 whitespace-nowrap rounded-lg px-2.5 transition-colors ${
                    lang === 'en'
                      ? 'bg-[#183F32] text-[#F7F5EF]'
                      : 'text-[#414B47] hover:text-[#183F32]'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => handleSetLang('ur')}
                  aria-pressed={lang === 'ur'}
                  className={`h-8 whitespace-nowrap rounded-lg px-2.5 transition-colors ${
                    lang === 'ur'
                      ? 'bg-[#183F32] text-[#F7F5EF]'
                      : 'text-[#414B47] hover:text-[#183F32]'
                  }`}
                >
                  اردو
                </button>
              </div>

              <button
                type="button"
                onClick={() => void handleDownloadMobileApp()}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#183F32] px-3.5 py-1.5 text-center text-xs font-semibold leading-tight text-[#F7F5EF] transition-colors hover:bg-[#112D23] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#183F32] focus-visible:ring-offset-2 xl:max-w-[215px] 2xl:max-w-none 2xl:whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {isUr
                    ? 'لاگ ان / رجسٹر کے لیے موبائل ایپ ڈاؤن لوڈ کریں'
                    : 'For Login / Register download Mobile App'}
                </span>
              </button>
              <button
                type="button"
                aria-label="Toggle navigation menu"
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6DFD1] bg-white text-[#183F32] xl:hidden"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile / Tablet Navigation Drawer */}
        {mobileMenuOpen ? (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-[#E6DFD1] bg-white px-4 py-4 shadow-sm xl:hidden"
          >
            <div className="mx-auto grid max-w-7xl grid-cols-2 gap-2 sm:grid-cols-4">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(link.id);
                  }}
                  className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[#414B47] hover:bg-[#F7F5EF] hover:text-[#183F32]"
                >
                  {isUr ? link.labelUr : link.label}
                </a>
              ))}
            </div>
            <div className="mx-auto mt-3 flex flex-wrap max-w-7xl items-center justify-end gap-3 border-t border-[#E6DFD1] pt-3">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenCustomerApp();
                }}
                className="rounded-lg bg-[#183F32] px-4 py-2 text-xs font-semibold text-[#F7F5EF]"
              >
                {isUr ? 'کسٹمر ایپ کھولیں' : 'Open Customer App'}
              </button>
            </div>
          </nav>
        ) : null}
      </header>

      <main>
        {/* SECTION A: HERO */}
        <section id="home" className="border-b border-[#E6DFD1] bg-[#F7F5EF] py-12 sm:py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="flex flex-col justify-center lg:col-span-6">
                <p className="text-sm font-medium text-[#183F32]">
                  {isUr
                    ? 'گریو کیئر پاکستان · طے شدہ قبرستان دیکھ بھال'
                    : 'Grave Care Pakistan · Scheduled Cemetery Care'}
                </p>
                <h1
                  className="mt-4 font-display font-bold leading-[1.15] tracking-tight text-[#183F32]"
                  style={{
                    fontSize: 'clamp(2.25rem, 4vw, 3.55rem)',
                    textWrap: 'balance',
                  }}
                >
                  {isUr
                    ? 'پاکستان میں اپنے پیاروں کی قبروں کی باادب اور بااعتماد دیکھ بھال'
                    : siteConfig.heroHeadline}
                </h1>
                <p className="mt-6 max-w-xl text-base leading-relaxed text-[#414B47] sm:text-[17px]">
                  {isUr
                    ? 'بیرونِ ملک اور مقامی خاندانوں کے لیے طے شدہ قبرستان وزٹ، صفائی، تازہ پھولوں کی چادر اور قبل از وقت و تکمیل کی نجی تصاویر اور ویڈیوز۔'
                    : siteConfig.heroDescription}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() =>
                      setBookingNotice({
                        title: isUr ? 'سروس بک کریں' : 'Book a Service',
                        priceLabel: isUr ? 'گریو کیئر موبائل ایپ' : 'Grave Care Mobile App',
                      })
                    }
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#183F32] px-6 py-3 text-sm font-semibold text-[#F7F5EF] transition-colors hover:bg-[#112D23] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#183F32] focus-visible:ring-offset-2"
                  >
                    <span>
                      {isUr ? 'سروس بک کریں' : siteConfig.heroPrimaryCtaText || 'Book a Service'}
                    </span>
                    <ArrowRight className={`h-4 w-4 ${isUr ? 'rotate-180' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleCtaLink(siteConfig.heroSecondaryCtaLink, () =>
                        scrollToSection('services'),
                      )
                    }
                    className="inline-flex min-h-[48px] items-center justify-center whitespace-nowrap rounded-xl border border-[#D8C7A2] bg-white px-6 py-3 text-sm font-semibold text-[#183F32] transition-colors hover:bg-[#EFE8D8]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#183F32] focus-visible:ring-offset-2"
                  >
                    {isUr
                      ? 'ہماری خدمات دیکھیں'
                      : siteConfig.heroSecondaryCtaText || 'Explore Our Services'}
                  </button>
                </div>

                <div className="mt-10 border-t border-[#E6DFD1] pt-6">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#65716B]">
                    <span>{isUr ? 'مصدقہ قبر دستاویزات' : 'Verified grave documentation'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{isUr ? 'طے شدہ وزٹ سیشنز' : 'Announced visiting sessions'}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {isUr
                        ? 'قبل اور بعد کی نجی تصاویر'
                        : 'Private before & after photo updates'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative h-full min-h-[300px] overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white shadow-sm lg:min-h-[460px]">
                  <ResilientImage
                    src={siteConfig.heroImageUrl || LANDING_HERO_IMAGE}
                    alt="Peaceful tended Pakistani memorial garden walkway with rose petals and jasmine blossoms"
                    loading="eager"
                    fallbackLabel="Grave Care Pakistan"
                    className="h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#112D23]/80 via-[#112D23]/30 to-transparent p-6">
                    <p className="text-sm font-medium text-[#F7F5EF]">
                      {isUr
                        ? 'بیرونِ ملک اور مقامی خاندانوں کے لیے کراچی بھر میں باادب اور دستاویزی قبرستان دیکھ بھال۔'
                        : 'Respectful, documented cemetery maintenance across Karachi for overseas and local families.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION B: ABOUT US */}
        <section id="about" className="scroll-mt-20 border-b border-[#E6DFD1] bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-14">
              <div className="lg:col-span-5">
                <div className="h-full min-h-[280px] overflow-hidden rounded-2xl border border-[#E6DFD1] bg-[#F7F5EF]">
                  <ResilientImage
                    src={siteConfig.aboutImageUrl || LANDING_ABOUT_IMAGE}
                    alt="Cleanly washed white marble memorial border with fresh rose petals and white jasmine"
                    fallbackLabel="Respectful Care"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>

              <div className="flex flex-col justify-center lg:col-span-7">
                <p className="text-sm font-medium text-[#65716B]">
                  {isUr ? 'گریو کیئر کے بارے میں' : 'About Grave Care'}
                </p>
                <h2
                  className="mt-2 font-display text-3xl font-bold leading-tight text-[#183F32] sm:text-4xl"
                  style={{ textWrap: 'balance' }}
                >
                  {isUr
                    ? 'فاصلے کے باوجود اپنے پیاروں کی یاد کا احترام'
                    : siteConfig.aboutHeading}
                </h2>
                <p className="mt-5 text-base leading-relaxed text-[#414B47]">
                  {isUr
                    ? 'گریو کیئر بیرونِ ملک اور مقامی پاکستانی خاندانوں کو ایک بااعتماد، منظم اور باادب نظام فراہم کرتا ہے جس کے ذریعے وہ اپنے پیاروں کی قبروں کی صفائی، تازہ پھولوں کی چادر اور باقاعدہ دیکھ بھال کرا سکتے ہیں۔'
                    : siteConfig.aboutDescription}
                </p>

                <div className="mt-8 grid grid-cols-1 gap-6 border-t border-[#E6DFD1] pt-7 sm:grid-cols-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#183F32]">
                      {isUr
                        ? 'بیرونِ ملک پاکستانی خاندانوں کے لیے'
                        : 'Built for Overseas Pakistani Families'}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#65716B]">
                      {isUr
                        ? 'غیر رسمی ذرائع پر انحصار کیے بغیر بیرونِ ملک سے باقاعدہ صفائی، موسمی دورے اور تازہ پھولوں کا اہتمام کریں۔'
                        : 'Coordinate regular upkeep, seasonal visits, and floral offerings from abroad without relying on informal arrangements.'}
                    </p>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#183F32]">
                      {isUr ? 'طے شدہ اور دستاویزی دورے' : 'Scheduled & Documented Visits'}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#65716B]">
                      {isUr
                        ? 'ہر دورہ اعلان کردہ قبرستان سیشن میں انجام پاتا ہے اور نجی تصاویر و رپورٹ کے ساتھ مکمل ہوتا ہے۔'
                        : 'Every visit takes place within an announced cemetery session and concludes with private arrival and completion documentation.'}
                    </p>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#183F32]">
                      {isUr ? 'شفاف اور شائع شدہ نرخ' : 'Transparent Published Pricing'}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#65716B]">
                      {isUr
                        ? 'تمام خدمات، شمولیتیں اور اضافی سامان کے اخراجات بکنگ سے پہلے واضح طور پر دکھائے جاتے ہیں۔'
                        : 'All services, inclusions, and additional material charges are published clearly upfront before you confirm any booking.'}
                    </p>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#183F32]">
                      {isUr
                        ? 'ہر خدمت کی باادب انجام دہی'
                        : 'Respectful Handling of Every Assignment'}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#65716B]">
                      {isUr
                        ? 'مقامی نگہبان قبرستان کے آداب، احتیاط سے صفائی اور مصدقہ قبر کی شناخت کو یقینی بناتے ہیں۔'
                        : 'Assigned local caretakers follow quiet cemetery etiquette, careful marble cleaning methods, and verified grave identification.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION C: OUR SERVICES (FEATURED LAUNCH PACKAGES + FULL 31-SERVICE DIRECTORY + ADDITIONAL CHARGES) */}
        <section id="services" className="scroll-mt-20 border-b border-[#E6DFD1] bg-[#F7F5EF] py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-[#65716B]">
                  {isUr ? 'تجویز کردہ ابتدائی پیکجز' : 'Recommended Launch Packages'}
                </p>
                <h2 className="mt-2 font-display text-3xl font-bold text-[#183F32] sm:text-4xl">
                  {isUr ? 'ہماری قبر کی دیکھ بھال کی خدمات' : 'Our Grave Care Services'}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#414B47] sm:text-base">
                  {isUr
                    ? 'ذیل میں ہمارے چھ بنیادی پیکجز میں سے انتخاب کریں یا صفائی، تازہ پھول، دستاویزی ریکارڈ، شناخت، مرمت اور سبسکرپشن پلانز پر مشتمل مکمل 31 خدمات کی فہرست دیکھیں۔'
                    : 'Start with one of our six core care offerings below, or explore our full 31-service directory across cleaning, floral care, documentation, verification assistance, restoration, and subscription plans.'}
                </p>
              </div>
              <button
                type="button"
                onClick={loadAllPublicData}
                disabled={loading}
                className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-xl border border-[#D8C7A2] bg-white px-4 py-2 text-xs font-semibold text-[#183F32] transition-colors hover:bg-[#EFE8D8]/60 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                {isUr ? 'نرخ تازہ کریں' : 'Refresh Prices'}
              </button>
            </div>

            {/* 6 Highlighted Launch Packages */}
            <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {RECOMMENDED_LAUNCH_PACKAGES.map((pkg) => {
                const urPkg = LAUNCH_PACKAGE_UR[pkg.id];
                const displayTitle = isUr && urPkg ? urPkg.title : pkg.title;
                const displayDesc = isUr && urPkg ? urPkg.description : pkg.description;
                const displayTier = isUr
                  ? urPkg?.tierLabel || 'کیئر پیکج'
                  : pkg.tierLabel || 'Care Package';
                return (
                  <article
                    key={pkg.id}
                    className={`flex flex-col justify-between rounded-2xl border bg-white p-6 transition-shadow hover:shadow-md ${
                      pkg.featured
                        ? 'border-[#183F32] ring-1 ring-[#183F32]/15'
                        : 'border-[#E6DFD1]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-[#65716B]">
                          {displayTier}
                        </span>
                        {pkg.featured ? (
                          <span className="text-[11px] font-semibold text-[#183F32]">
                            {isUr ? 'سال بھر کی بہترین دیکھ بھال' : 'Best Year-Round Care'}
                          </span>
                        ) : null}
                      </div>
                      <h3 className="mt-2 font-display text-2xl font-bold text-[#183F32]">
                        {displayTitle}
                      </h3>
                      <p className="mt-2 text-2xl font-bold text-[#183F32] tabular-nums">
                        {pkg.priceLabel}
                      </p>
                      <p className="mt-3 text-sm leading-relaxed text-[#414B47]">
                        {displayDesc}
                      </p>
                    </div>
                    <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#E6DFD1] pt-4">
                      <span className="text-[11px] text-[#65716B]">
                        {isUr ? 'تجویز کردہ ابتدائی نرخ' : 'Proposed launch rate'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setBookingNotice({
                            title: displayTitle,
                            priceLabel: pkg.priceLabel,
                          })
                        }
                        className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                          pkg.featured
                            ? 'bg-[#183F32] text-[#F7F5EF] hover:bg-[#112D23]'
                            : 'border border-[#183F32] bg-white text-[#183F32] hover:bg-[#183F32] hover:text-[#F7F5EF]'
                        }`}
                      >
                        <span>{isUr ? 'پیکج بک کریں' : 'Book Package'}</span>
                        <ArrowRight className={`h-3.5 w-3.5 ${isUr ? 'rotate-180' : ''}`} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#65716B]">
              {isUr
                ? 'یہ مجوزہ تعارفی پیکج کی قیمتیں ہیں، حتمی کوٹیشن نہیں۔ بکنگ سے پہلے شامل خدمات اور اخراجات کی تصدیق کی جائے گی۔'
                : LAUNCH_PACKAGES_DISCLAIMER}
            </p>

            {/* Full 31-Service Directory (Categories A–F) */}
            <div className="mt-10 rounded-2xl border border-[#E6DFD1] bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#65716B]">
                    {isUr ? 'مکمل سروس کیٹلاگ' : 'Complete Service Catalog'}
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-bold text-[#183F32]">
                    {isUr
                      ? `تمام ${services.length || 31} انفرادی خدمات دیکھیں (زمرہ جات A–F)`
                      : `Browse All ${services.length || 31} Individual Services (Categories A–F)`}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#65716B]">
                    {isUr
                      ? 'تفصیلی وضاحت، شمولیت اور متوقع نرخ دیکھنے کے لیے ذیل میں سے کسی بھی زمرے کا انتخاب کریں۔'
                      : 'Select any category below to view detailed descriptions, inclusions, and estimated PKR charge ranges.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFullCatalog((v) => !v)}
                  className="inline-flex min-h-[42px] items-center justify-center whitespace-nowrap rounded-xl border border-[#183F32] bg-[#183F32] px-4 py-2 text-xs font-semibold text-[#F7F5EF] transition-colors hover:bg-[#112D23]"
                >
                  {showFullCatalog
                    ? isUr
                      ? 'مکمل فہرست چھپائیں'
                      : 'Hide Full Directory'
                    : isUr
                      ? `تمام ${services.length || 31} خدمات دیکھیں`
                      : `Explore All ${services.length || 31} Services`}
                </button>
              </div>

              {/* Interactive Category Filter Bar (A–F + All) */}
              {!loading && services.length > 0 ? (
                <div className="mt-5 overflow-x-auto pb-1">
                  <div
                    role="group"
                    aria-label="Filter services by category"
                    className="inline-flex items-center gap-1 rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/70 p-1"
                  >
                    {SERVICE_CATEGORIES.map((cat) => {
                      const count = (servicesByCategory.get(cat.id) || []).length;
                      if (count === 0) return null;
                      const active = showFullCatalog && serviceCategoryFilter === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setServiceCategoryFilter(cat.id);
                            setShowFullCatalog(true);
                          }}
                          className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                            active
                              ? 'bg-[#183F32] text-[#F7F5EF]'
                              : 'text-[#414B47] hover:bg-white hover:text-[#183F32]'
                          }`}
                        >
                          {cat.code}. {isUr ? cat.shortUr : cat.shortEn}{' '}
                          <span className={active ? 'text-[#D8C7A2]' : 'text-[#65716B]'}>
                            ({count})
                          </span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        setServiceCategoryFilter('all');
                        setShowFullCatalog(true);
                      }}
                      className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                        showFullCatalog && serviceCategoryFilter === 'all'
                          ? 'bg-[#183F32] text-[#F7F5EF]'
                          : 'text-[#414B47] hover:bg-white hover:text-[#183F32]'
                      }`}
                    >
                      {isUr ? `تمام (${services.length})` : `View All (${services.length})`}
                    </button>
                  </div>
                </div>
              ) : null}

              {loading ? (
                <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {[0, 1, 2].map((idx) => (
                    <div
                      key={idx}
                      className="overflow-hidden rounded-2xl border border-[#E6DFD1] bg-[#F7F5EF]/40 p-5"
                    >
                      <div className="h-5 w-2/3 animate-pulse rounded bg-[#EFE8D8]/80" />
                      <div className="mt-2 h-4 w-full animate-pulse rounded bg-[#EFE8D8]/50" />
                      <div className="mt-6 h-10 w-full animate-pulse rounded-xl bg-[#EFE8D8]/70" />
                    </div>
                  ))}
                </div>
              ) : loadError && services.length === 0 ? (
                <div className="mt-6 rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/60 p-8 text-center">
                  <p className="text-base font-semibold text-[#183F32]">
                    {isUr ? 'خدمات لوڈ نہیں ہو سکیں' : 'Unable to load services'}
                  </p>
                  <p className="mt-1.5 text-sm text-[#65716B]">{loadError}</p>
                  <button
                    type="button"
                    onClick={loadAllPublicData}
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#183F32] px-5 py-2.5 text-sm font-semibold text-[#F7F5EF]"
                  >
                    <RefreshCw className="h-4 w-4" /> {isUr ? 'دوبارہ کوشش کریں' : 'Retry'}
                  </button>
                </div>
              ) : showFullCatalog && services.length > 0 ? (
                <div className="mt-6 space-y-8 border-t border-[#E6DFD1] pt-6">
                  {visibleServiceGroups.map(({ meta, items }) => (
                    <div key={meta.id} className="space-y-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E6DFD1] pb-3">
                        <div>
                          <h4 className="font-display text-2xl font-bold text-[#183F32]">
                            {meta.code}. {isUr ? meta.labelUr : meta.labelEn}
                          </h4>
                          <p className="mt-1 text-xs leading-relaxed text-[#65716B]">
                            {meta.descriptionEn}
                          </p>
                        </div>
                        <span className="text-xs font-medium text-[#65716B] tabular-nums">
                          {isUr
                            ? `${items.length} ${meta.id === 'packages' ? 'پیکجز' : 'خدمات'}`
                            : `${items.length} ${meta.id === 'packages' ? 'package' : 'service'}${items.length === 1 ? '' : 's'}`}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                        {items.map((service) => {
                          const isCustomQuote =
                            service.pricePkr === 0 ||
                            (service.estimatedRangePkr || '').toLowerCase().includes('custom');
                          const maxInclusions = meta.id === 'packages' ? 5 : 2;
                          const displayServiceTitle = isUr
                            ? service.titleUr || service.titleEn
                            : service.titleEn;
                          const displayServiceShort = isUr
                            ? service.shortUr || service.shortEn
                            : service.shortEn;
                          const inclusionsList =
                            isUr && service.inclusionsUr.length > 0
                              ? service.inclusionsUr
                              : service.inclusionsEn;
                          return (
                            <article
                              key={service.id}
                              className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E6DFD1] bg-[#F7F5EF]/35 p-6 transition-shadow hover:bg-white hover:shadow-md"
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2 text-xs text-[#65716B]">
                                  <span className="font-mono text-[11px] font-medium text-[#183F32]">
                                    {service.serviceCode}
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <span className="capitalize">
                                      {service.availabilityStatus === 'available'
                                        ? isUr
                                          ? 'دستیاب'
                                          : 'Available'
                                        : service.availabilityStatus === 'seasonal'
                                          ? isUr
                                            ? 'موسمی'
                                            : 'Seasonal'
                                          : isUr
                                            ? 'غیر دستیاب'
                                            : 'Unavailable'}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="tabular-nums">
                                      ~{service.durationMinutes} {isUr ? 'منٹ' : 'min'}
                                    </span>
                                  </div>
                                </div>

                                <h5 className="mt-2.5 font-display text-xl font-bold leading-snug text-[#183F32]">
                                  {displayServiceTitle}
                                </h5>
                                <p className="mt-2 text-sm leading-relaxed text-[#414B47]">
                                  {displayServiceShort}
                                </p>

                                {inclusionsList.length > 0 ? (
                                  <ul className="mt-3.5 space-y-1 text-xs text-[#65716B]">
                                    {inclusionsList.slice(0, maxInclusions).map((inc, idx) => (
                                      <li key={idx} className="flex items-start gap-1.5">
                                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#183F32]" />
                                        <span>{inc}</span>
                                      </li>
                                    ))}
                                  </ul>
                                ) : null}
                              </div>

                              <div className="mt-5 flex items-end justify-between gap-4 border-t border-[#E6DFD1] pt-4">
                                <div className="min-w-0">
                                  <p className="text-[11px] text-[#65716B]">
                                    {service.estimatedRangePkr || service.samplePricing
                                      ? isUr
                                        ? 'متوقع چارجز'
                                        : 'Estimated charge'
                                      : isUr
                                        ? 'شائع شدہ نرخ'
                                        : 'Published rate'}
                                  </p>
                                  <p className="mt-0.5 text-lg font-bold text-[#183F32] tabular-nums">
                                    {service.estimatedRangePkr ||
                                      formatPricePkr(service.pricePkr, service.currency)}
                                  </p>
                                  {service.additionalChargePkr > 0 ? (
                                    <p className="mt-0.5 text-[11px] leading-snug text-[#65716B] tabular-nums">
                                      {isUr ? 'سروس:' : 'Service:'}{' '}
                                      {formatPricePkr(service.pricePkr, service.currency)} +{' '}
                                      {formatPricePkr(service.additionalChargePkr, service.currency)}{' '}
                                      {isUr
                                        ? service.additionalChargeLabelUr || 'سامان'
                                        : service.additionalChargeLabelEn || 'materials'}
                                    </p>
                                  ) : isCustomQuote ? (
                                    <p className="text-[11px] text-[#65716B]">
                                      {isUr
                                        ? 'قبروں کی تعداد اور دوروں کے مطابق'
                                        : 'Based on grave count, frequency & travel'}
                                    </p>
                                  ) : service.estimatedRangePkr && service.pricePkr > 0 ? (
                                    <p className="text-[11px] text-[#65716B] tabular-nums">
                                      {isUr ? 'معیاری بکنگ:' : 'Standard booking:'}{' '}
                                      {formatPricePkr(service.pricePkr, service.currency)}
                                    </p>
                                  ) : null}
                                </div>
                                {isCustomQuote ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setContactTopic('Service & Pricing Inquiry');
                                      setContactMessage(
                                        'Assalamu Alaikum, I would like a custom quotation for the Multiple Graves Family Package.',
                                      );
                                      scrollToSection('contact');
                                    }}
                                    className="inline-flex min-h-[40px] shrink-0 items-center justify-center whitespace-nowrap rounded-xl border border-[#183F32] bg-white px-4 py-2 text-xs font-semibold text-[#183F32] transition-colors hover:bg-[#183F32] hover:text-[#F7F5EF]"
                                  >
                                    {isUr ? 'کوٹیشن حاصل کریں' : 'Request Quote'}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setBookingNotice({
                                        title: displayServiceTitle,
                                        priceLabel:
                                          service.estimatedRangePkr ||
                                          formatPricePkr(service.pricePkr, service.currency),
                                      })
                                    }
                                    className="inline-flex min-h-[40px] shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-[#183F32] px-4 py-2 text-xs font-semibold text-[#F7F5EF] transition-colors hover:bg-[#112D23]"
                                  >
                                    {isUr ? 'پیکج بک کریں' : 'Book Package'}
                                  </button>
                                )}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Transparent Additional Charges Schedule (Configured Separately in Admin Dashboard) */}
            {additionalCharges.length > 0 ? (
              <div className="mt-8 overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white">
                <div className="border-b border-[#E6DFD1] px-5 py-4 sm:px-6">
                  <h3 className="font-display text-xl font-bold text-[#183F32]">
                    {isUr
                      ? 'اختیاری اضافی اخراجات اور سامان کی الگ قیمتیں'
                      : 'Optional Additional Charges & Separate Material Quotations'}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#65716B]">
                    {isUr
                      ? 'اضافی اشیاء، طویل فاصلے کا سفر اور مرمت یا کتبے کا سامان سروس چارجز میں چھپانے کے بجائے الگ سے ظاہر کیا جاتا ہے۔'
                      : 'Additional items, long-distance travel, and repair or nameplate materials are listed separately rather than hidden inside service prices.'}
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[540px] text-start text-sm">
                    <thead>
                      <tr className="border-b border-[#E6DFD1] bg-[#F7F5EF]/70 text-xs font-semibold text-[#65716B]">
                        <th className="px-5 py-3 text-start sm:px-6">
                          {isUr ? 'اضافی آئٹم' : 'Additional Item'}
                        </th>
                        <th className="px-5 py-3 text-end sm:px-6">
                          {isUr ? 'تجویز کردہ چارج' : 'Suggested Charge'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6DFD1]/70">
                      {additionalCharges.map((charge) => (
                        <tr key={charge.id} className="hover:bg-[#F7F5EF]/40">
                          <td className="px-5 py-3 sm:px-6">
                            <p className="font-medium text-[#1F2623]">
                              {isUr ? charge.nameUr || charge.nameEn : charge.nameEn}
                            </p>
                            {charge.notesEn && !isUr ? (
                              <p className="mt-0.5 text-xs text-[#65716B]">{charge.notesEn}</p>
                            ) : null}
                          </td>
                          <td className="px-5 py-3 text-end font-semibold whitespace-nowrap text-[#183F32] tabular-nums sm:px-6">
                            {charge.suggestedChargeLabel}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {/* SECTION D: HOW IT WORKS */}
        <section id="how-it-works" className="scroll-mt-20 border-b border-[#E6DFD1] bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[#65716B]">
                {isUr ? 'آسان اور منظم طریقہ کار' : 'Simple Guided Process'}
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold text-[#183F32] sm:text-4xl">
                {isUr ? 'گریو کیئر کیسے کام کرتا ہے' : 'How Grave Care Works'}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#414B47] sm:text-base">
                {isUr
                  ? 'رجسٹریشن سے لے کر خدمت کی تکمیل کے نجی تصویری ثبوت تک پانچ واضح مراحل۔'
                  : 'Five structured steps from registration to private visual proof of completed care.'}
              </p>
            </div>

            <ol className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-5">
              {HOW_IT_WORKS_STEPS.map((step) => (
                <li
                  key={step.num}
                  className="flex flex-col rounded-2xl border border-[#E6DFD1] bg-[#F7F5EF]/60 p-6"
                >
                  <span className="font-display text-3xl font-bold text-[#183F32] tabular-nums">
                    {step.num}.
                  </span>
                  <h3 className="mt-3 text-base font-semibold leading-snug text-[#183F32]">
                    {isUr ? step.titleUr : step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#65716B]">
                    {isUr ? step.descUr : step.desc}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* SECTION E: WORK PROGRESS GALLERY */}
        <section id="work-progress" className="scroll-mt-20 border-b border-[#E6DFD1] bg-[#F7F5EF] py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-[#65716B]">
                  {isUr ? 'دستاویزی فیلڈ کیئر' : 'Documented Field Care'}
                </p>
                <h2 className="mt-2 font-display text-3xl font-bold text-[#183F32] sm:text-4xl">
                  {isUr ? 'کام کی جھلکیاں' : 'Work Progress Gallery'}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#414B47] sm:text-base">
                  {isUr
                    ? 'عوام کے لیے منظور شدہ پہلے، دوران اور بعد کی مثالیں۔ صارفین کی نجی قبریں اور ذاتی ریکارڈ کبھی عام نہیں کیے جاتے۔'
                    : 'Publicly approved before, during, and after examples of completed cemetery care. Private customer graves, identifiers, and personal records are never shown publicly.'}
                </p>
              </div>

              {/* Interactive Filter Controls */}
              <div
                role="group"
                aria-label="Filter work progress by stage"
                className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E6DFD1] bg-white p-1"
              >
                {(
                  [
                    { id: 'all', label: isUr ? 'تمام مراحل' : 'All Stages' },
                    { id: 'before', label: stageLabels.before },
                    { id: 'during', label: stageLabels.during },
                    { id: 'after', label: stageLabels.after },
                  ] as const
                ).map((tab) => {
                  const active = stageFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStageFilter(tab.id)}
                      className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-[#183F32] text-[#F7F5EF]'
                          : 'text-[#414B47] hover:bg-[#F7F5EF] hover:text-[#183F32]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredWorkProgress.length === 0 ? (
              <div className="mt-10 grid grid-cols-1 items-center gap-8 rounded-2xl border border-[#E6DFD1] bg-white p-8 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <div className="aspect-[4/3] overflow-hidden rounded-xl border border-[#E6DFD1]">
                    <ResilientImage
                      src={LANDING_PROGRESS_IMAGE}
                      alt="Tended cemetery garden pathway with clean maintenance tools"
                      fallbackLabel="Work Progress"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>
                <div className="lg:col-span-7">
                  <h3 className="font-display text-2xl font-bold text-[#183F32]">
                    {workProgress.length === 0
                      ? 'Publicly approved showcase media will appear here'
                      : 'No approved entries in this stage yet'}
                  </h3>
                  <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-[#65716B]">
                    To protect family privacy, Grave Care only publishes before, during, and after media that has been explicitly reviewed and approved for public display by an administrator. Registered customers receive their private visit photos and videos directly inside their account.
                  </p>
                  {stageFilter !== 'all' ? (
                    <button
                      type="button"
                      onClick={() => setStageFilter('all')}
                      className="mt-5 rounded-xl border border-[#D8C7A2] bg-white px-4 py-2 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8]/60"
                    >
                      View All Stages
                    </button>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {filteredWorkProgress.map((item) => (
                  <article
                    key={item.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveMedia(item)}
                      className="group relative aspect-[4/3] w-full overflow-hidden bg-[#112D23] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#183F32]"
                    >
                      <ResilientImage
                        src={
                          item.mediaType === 'video'
                            ? item.thumbnailUrl || LANDING_PROGRESS_IMAGE
                            : item.mediaUrl
                        }
                        alt={`${stageLabels[item.stage]} — ${item.title} in ${item.cemeteryName}, ${item.city}`}
                        fallbackLabel={item.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#112D23]/75 via-transparent to-transparent" />
                      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs font-medium text-[#F7F5EF]">
                        <span>{stageLabels[item.stage]}</span>
                        <span className="inline-flex items-center gap-1">
                          {item.mediaType === 'video' ? (
                            <>
                              <Play className="h-3.5 w-3.5" /> Play Video
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" /> View Photo
                            </>
                          )}
                        </span>
                      </div>
                    </button>
                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#65716B]">
                        <span>{item.city}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.cemeteryName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{item.completionDate}</span>
                      </div>
                      <h3 className="mt-2 text-base font-semibold text-[#183F32]">{item.title}</h3>
                      {item.caption ? (
                        <p className="mt-1.5 flex-1 text-sm leading-relaxed text-[#414B47]">
                          {item.caption}
                        </p>
                      ) : null}
                      <p className="mt-3 border-t border-[#E6DFD1] pt-3 text-xs text-[#65716B]">
                        Service: <span className="font-medium text-[#183F32]">{item.serviceName}</span>
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* SECTION F: UPCOMING VISITING SESSIONS */}
        <section id="sessions" className="scroll-mt-20 border-b border-[#E6DFD1] bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-[#65716B]">
                  {isUr ? 'اعلان کردہ قبرستان شیڈول' : 'Announced Cemetery Schedule'}
                </p>
                <h2 className="mt-2 font-display text-3xl font-bold text-[#183F32] sm:text-4xl">
                  {isUr ? 'آئندہ وزٹ سیشنز' : 'Upcoming Visiting Sessions'}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#414B47] sm:text-base">
                  {isUr
                    ? 'ذیل میں صرف شائع شدہ اور بکنگ کے لیے کھلے آئندہ وزٹ سیشنز دکھائے گئے ہیں۔'
                    : 'Only published, upcoming sessions open for scheduling are displayed below. Select a session to review slot windows and book through your customer account.'}
                </p>
              </div>
            </div>

            {loading ? (
              <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="h-52 animate-pulse rounded-2xl border border-[#E6DFD1] bg-[#F7F5EF]"
                  />
                ))}
              </div>
            ) : sessions.length === 0 ? (
              <div className="mt-10 rounded-2xl border border-[#E6DFD1] bg-[#F7F5EF] p-10 text-center">
                <p className="text-base font-semibold text-[#183F32]">
                  {isUr
                    ? 'فی الحال کوئی آئندہ وزٹ سیشن کھلا نہیں ہے'
                    : 'No upcoming visiting sessions currently open'}
                </p>
                <p className="mt-1.5 text-sm text-[#65716B]">
                  {isUr
                    ? 'نئی تاریخوں کا اعلان باقاعدگی سے کیا جاتا ہے۔ اگلے سیشن کی اطلاع پانے کے لیے اکاؤنٹ بنائیں۔'
                    : 'New cemetery visiting dates are announced regularly. Create an account to receive alerts when the next session opens.'}
                </p>
                <button
                  type="button"
                  onClick={onOpenCustomerApp}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#183F32] px-5 py-2.5 text-sm font-semibold text-[#F7F5EF]"
                >
                  {isUr ? 'اکاؤنٹ بنائیں' : 'Create an Account'}
                </button>
              </div>
            ) : (
              <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
                {sessions.map((session) => {
                  const isFull = session.status === 'full' || session.slotsRemaining <= 0;
                  const resolvedServices =
                    session.availableServiceIds && session.availableServiceIds.length > 0
                      ? session.availableServiceIds
                          .map((id) => serviceNameById.get(id) || id.replace(/_/g, ' '))
                          .slice(0, 4)
                      : services.slice(0, 4).map((s) => (isUr ? s.titleUr || s.titleEn : s.titleEn));

                  return (
                    <article
                      key={session.id}
                      className="flex flex-col justify-between rounded-2xl border border-[#E6DFD1] bg-[#F7F5EF]/55 p-6"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="flex items-center gap-1.5 font-medium text-[#65716B]">
                            <MapPin className="h-3.5 w-3.5 text-[#183F32]" />
                            {session.city}
                          </span>
                          <span
                            className={`font-semibold ${
                              isFull ? 'text-amber-800' : 'text-[#183F32]'
                            }`}
                          >
                            {isFull
                              ? isUr
                                ? 'تمام سلاٹس مکمل (ویٹ لسٹ)'
                                : 'All Slots Reserved (Waitlist)'
                              : isUr
                                ? `بکنگ کھلی ہے · ${session.slotsRemaining} سلاٹس باقی`
                                : `Open for Booking · ${session.slotsRemaining} slot${session.slotsRemaining === 1 ? '' : 's'} left`}
                          </span>
                        </div>

                        <h3 className="mt-2.5 font-display text-2xl font-bold text-[#183F32]">
                          {session.cemeteryName}
                        </h3>

                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#414B47]">
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <Calendar className="h-4 w-4 text-[#65716B]" />
                            {isUr ? session.displayDateUr || session.displayDateEn : session.displayDateEn}
                          </span>
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <Clock className="h-4 w-4 text-[#65716B]" />
                            {session.startTime} – {session.endTime}
                          </span>
                        </div>

                        {resolvedServices.length > 0 ? (
                          <p className="mt-4 text-xs leading-relaxed text-[#65716B]">
                            {isUr ? 'دستیاب خدمات:' : 'Available services:'}{' '}
                            <span className="text-[#414B47]">{resolvedServices.join(', ')}</span>
                          </p>
                        ) : null}
                      </div>

                      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#E6DFD1] pt-4">
                        <button
                          type="button"
                          onClick={() => setActiveSession(session)}
                          className="inline-flex min-h-[40px] items-center justify-center whitespace-nowrap rounded-xl border border-[#D8C7A2] bg-white px-4 py-2 text-xs font-semibold text-[#183F32] transition-colors hover:bg-[#EFE8D8]/60"
                        >
                          {isUr ? 'تفصیل دیکھیں' : 'View Details'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setBookingNotice({
                              title: session.cemeteryName,
                              priceLabel: `${
                                isUr
                                  ? session.displayDateUr || session.displayDateEn
                                  : session.displayDateEn
                              } · ${session.startTime} – ${session.endTime}`,
                            })
                          }
                          className="inline-flex min-h-[40px] items-center justify-center whitespace-nowrap rounded-xl bg-[#183F32] px-4 py-2 text-xs font-semibold text-[#F7F5EF] transition-colors hover:bg-[#112D23]"
                        >
                          {isFull
                            ? isUr
                              ? 'ویٹ لسٹ میں شامل ہوں'
                              : 'Join Waitlist in App'
                            : isUr
                              ? 'ابھی بک کریں'
                              : 'Book Now'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* SECTION G: CUSTOMER REVIEWS (GENUINE ADMIN-APPROVED ONLY) */}
        <section id="reviews" className="scroll-mt-20 border-b border-[#E6DFD1] bg-[#F7F5EF] py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-[#65716B]">
                  {isUr ? 'مصدقہ خاندانی تاثرات' : 'Verified Family Feedback'}
                </p>
                <h2 className="mt-2 font-display text-3xl font-bold text-[#183F32] sm:text-4xl">
                  {isUr ? 'صارفین کی آراء' : 'Customer Reviews'}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#414B47] sm:text-base">
                  {isUr
                    ? 'یہاں شائع ہونے والی ہر رائے حقیقی صارف کی جانب سے ہے اور ایڈمن ٹیم کی منظوری کے بعد دکھائی جاتی ہے۔'
                    : 'Every review published here is submitted by a genuine family member and approved by our administration team before public display.'}
                </p>
              </div>
              <button
                type="button"
                onClick={openCustomerReviewModal}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-[#183F32] px-5 text-sm font-semibold text-[#F7F5EF] shadow-xs transition-colors hover:bg-[#112D23] sm:self-auto"
              >
                <MessageSquareQuote className="h-4 w-4" />
                <span>{isUr ? 'اپنی رائے دیں' : "Customer's Review"}</span>
              </button>
            </div>

            {reviews.length === 0 ? (
              <div className="mt-10 rounded-2xl border border-[#E6DFD1] bg-white p-10">
                <p className="font-display text-2xl font-bold text-[#183F32]">
                  {isUr
                    ? 'مصدقہ آراء وزٹ مکمل ہونے کے بعد شائع کی جاتی ہیں'
                    : 'Verified reviews are published after completed visits'}
                </p>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#65716B]">
                  {isUr
                    ? 'ہم کبھی فرضی تبصرے شائع نہیں کرتے۔ خاندانوں کی اصل آراء منظوری کے بعد یہاں ظاہر ہوں گی۔'
                    : 'We never publish placeholder or fabricated testimonials. Genuine family reviews will appear here as soon as they are moderated and approved for public display in the Admin Dashboard.'}
                </p>
              </div>
            ) : (
              <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {reviews.map((rev) => (
                  <article
                    key={rev.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#E6DFD1] bg-white p-6"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className="flex items-center gap-0.5 text-[#183F32]"
                          aria-label={`${rev.rating} out of 5 stars`}
                        >
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className={`h-4 w-4 ${
                                i < rev.rating ? 'fill-[#183F32] text-[#183F32]' : 'text-[#D8C7A2]'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-xs font-semibold text-[#183F32] tabular-nums">
                          {rev.rating}.0 / 5
                        </span>
                      </div>
                      <blockquote className="mt-4 text-sm leading-relaxed text-[#414B47]">
                        “{rev.reviewText}”
                      </blockquote>
                    </div>

                    <div className="mt-6 border-t border-[#E6DFD1] pt-4">
                      <p className="text-sm font-semibold text-[#183F32]">{rev.displayName}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#65716B]">
                        <span>{rev.serviceCategory}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{rev.reviewDate}</span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* SECTION H: TRUST & SECURITY */}
        <section id="trust" className="scroll-mt-20 border-b border-[#E6DFD1] bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[#65716B]">
                {isUr ? 'جوابدہی اور رازداری' : 'Accountability & Privacy'}
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold text-[#183F32] sm:text-4xl">
                {isUr
                  ? 'ہر دورے میں اعتماد اور تحفظ کی ضمانت'
                  : 'Trust & Security Built Into Every Visit'}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#414B47] sm:text-base">
                {isUr
                  ? 'آپ کے خاندان کے ریکارڈ کے تحفظ اور دنیا کے کسی بھی کونے سے ذہنی سکون کے لیے واضح تصدیقی نظام۔'
                  : 'Clear verification workflows and privacy controls designed to protect your family’s records and give you peace of mind from anywhere in the world.'}
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {TRUST_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.title}
                    className="rounded-2xl border border-[#E6DFD1] bg-[#F7F5EF]/50 p-6"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFE8D8] text-[#183F32]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-[#183F32]">
                      {isUr ? pillar.titleUr : pillar.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#65716B]">
                      {isUr ? pillar.descUr : pillar.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* SECTION I: CONTACT & FINAL CALL TO ACTION */}
        <section id="contact" className="scroll-mt-20 bg-[#F7F5EF] py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="flex flex-col justify-between gap-8 lg:col-span-5">
                <div>
                  <p className="text-sm font-medium text-[#65716B]">
                    {isUr ? 'ہماری سپورٹ ٹیم سے رابطہ کریں' : 'Reach Our Support Team'}
                  </p>
                  <h2 className="mt-2 font-display text-3xl font-bold text-[#183F32] sm:text-4xl">
                    {isUr
                      ? 'کسی قبرستان یا سروس کے بارے میں سوال ہے؟'
                      : 'Questions About a Cemetery or Service?'}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#414B47] sm:text-base">
                    {isUr
                      ? 'قبر کی رجسٹریشن، دستاویزات کی تیاری یا مناسب سروس کے انتخاب کے لیے ہماری کراچی ٹیم سے براہِ راست رابطہ کریں۔'
                      : 'Contact our Karachi operations team directly for guidance on registering a grave, preparing supporting documents, or choosing the right care visit.'}
                  </p>

                  <div className="mt-7 space-y-4">
                    {siteConfig.contactEmail ? (
                      <a
                        href={`mailto:${siteConfig.contactEmail}`}
                        className="flex items-center gap-3.5 rounded-2xl border border-[#E6DFD1] bg-white p-4 transition-colors hover:bg-[#EFE8D8]/40"
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFE8D8] text-[#183F32]">
                          <Mail className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs text-[#65716B]">
                            {isUr ? 'ای میل سپورٹ' : 'Email Support'}
                          </p>
                          <p className="truncate text-sm font-semibold text-[#183F32]">
                            {siteConfig.contactEmail}
                          </p>
                        </div>
                      </a>
                    ) : null}

                    {whatsappHref ? (
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3.5 rounded-2xl border border-[#E6DFD1] bg-white p-4 transition-colors hover:bg-[#EFE8D8]/40"
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFE8D8] text-[#183F32]">
                          <MessageCircle className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs text-[#65716B]">
                            {isUr ? 'واٹس ایپ سپورٹ' : 'WhatsApp Support'}
                          </p>
                          <p className="truncate text-sm font-semibold text-[#183F32] tabular-nums">
                            {siteConfig.contactWhatsapp}
                          </p>
                        </div>
                      </a>
                    ) : null}

                    {siteConfig.contactAddress ? (
                      <div className="flex items-center gap-3.5 rounded-2xl border border-[#E6DFD1] bg-white p-4">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFE8D8] text-[#183F32]">
                          <MapPin className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs text-[#65716B]">
                            {isUr ? 'سروس کا علاقہ' : 'Service Region'}
                          </p>
                          <p className="text-sm font-semibold text-[#183F32]">
                            {siteConfig.contactAddress}
                          </p>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Final Call to Action Block */}
                <div className="rounded-2xl bg-[#183F32] p-7 text-[#F7F5EF]">
                  <h3 className="font-display text-2xl font-bold text-[#F7F5EF]">
                    {isUr
                      ? 'اپنے پیاروں کی قبروں کی دیکھ بھال کا اہتمام کریں'
                      : 'Ready to arrange care for your loved ones?'}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#EFE8D8]/90">
                    {isUr
                      ? 'اپنا خاندانی اکاؤنٹ رجسٹر کریں اور چند منٹوں میں اگلا دستاویزی قبرستان وزٹ شیڈول کریں۔'
                      : 'Register your family account and schedule your next documented cemetery visit in minutes.'}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setBookingNotice({
                          title: isUr ? 'اکاؤنٹ رجسٹریشن' : 'Family Account Registration',
                          priceLabel: isUr ? 'گریو کیئر موبائل ایپ' : 'Grave Care Mobile App',
                        })
                      }
                      className="inline-flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-xl bg-[#D8C7A2] px-5 py-2.5 text-sm font-semibold text-[#183F32] transition-colors hover:bg-[#EFE8D8]"
                    >
                      {isUr ? 'ابھی رجسٹر کریں' : 'Register Now'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setBookingNotice({
                          title: isUr ? 'سروس بک کریں' : 'Book a Service',
                          priceLabel: isUr ? 'گریو کیئر موبائل ایپ' : 'Grave Care Mobile App',
                        })
                      }
                      className="inline-flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-xl border border-[#D8C7A2]/45 px-5 py-2.5 text-sm font-semibold text-[#F7F5EF] transition-colors hover:bg-white/10"
                    >
                      {isUr ? 'سروس بک کریں' : 'Book a Service'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Contact Form Card */}
              <div className="lg:col-span-7">
                <form
                  onSubmit={handleContactSubmit}
                  noValidate
                  className="rounded-2xl border border-[#E6DFD1] bg-white p-6 sm:p-8"
                >
                  <h3 className="font-display text-2xl font-bold text-[#183F32]">
                    {isUr ? 'پیغام بھیجیں' : 'Send an Inquiry'}
                  </h3>
                  <p className="mt-1 text-sm text-[#65716B]">
                    {isUr
                      ? 'اپنی تفصیلات درج کریں اور ہماری سپورٹ ٹیم ای میل یا واٹس ایپ پر جواب دے گی۔'
                      : 'Fill in your details below and our support team will respond by email or WhatsApp.'}
                  </p>

                  {/* Honeypot anti-spam trap (hidden from real visitors) */}
                  <div className="hidden" aria-hidden="true">
                    <label htmlFor="contact-website">Website</label>
                    <input
                      id="contact-website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={honeypotWebsite}
                      onChange={(e) => setHoneypotWebsite(e.target.value)}
                    />
                  </div>

                  {contactError ? (
                    <div
                      role="alert"
                      className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
                    >
                      {contactError}
                    </div>
                  ) : null}

                  {contactSuccessRef ? (
                    <div
                      role="status"
                      className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-[#183F32]"
                    >
                      Thank you for reaching out. Your inquiry has been recorded under reference{' '}
                      <span className="font-mono font-semibold">{contactSuccessRef}</span>. Our team will respond shortly.
                    </div>
                  ) : null}

                  <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="landing-contact-name"
                        className="mb-1.5 block text-xs font-semibold text-[#183F32]"
                      >
                        Full Name *
                      </label>
                      <input
                        id="landing-contact-name"
                        type="text"
                        required
                        maxLength={100}
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="Your full name"
                        className="h-11 w-full rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/40 px-3.5 text-sm text-[#1F2623] placeholder:text-[#65716B]/70 focus:border-[#183F32] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#183F32]/15"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="landing-contact-email"
                        className="mb-1.5 block text-xs font-semibold text-[#183F32]"
                      >
                        Email Address *
                      </label>
                      <input
                        id="landing-contact-email"
                        type="email"
                        required
                        maxLength={180}
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="h-11 w-full rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/40 px-3.5 text-sm text-[#1F2623] placeholder:text-[#65716B]/70 focus:border-[#183F32] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#183F32]/15"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="landing-contact-phone"
                        className="mb-1.5 block text-xs font-semibold text-[#183F32]"
                      >
                        Phone / WhatsApp (Optional)
                      </label>
                      <input
                        id="landing-contact-phone"
                        type="tel"
                        maxLength={32}
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        placeholder="+44 / +92 / +1 ..."
                        className="h-11 w-full rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/40 px-3.5 text-sm text-[#1F2623] placeholder:text-[#65716B]/70 focus:border-[#183F32] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#183F32]/15"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="landing-contact-topic"
                        className="mb-1.5 block text-xs font-semibold text-[#183F32]"
                      >
                        Topic
                      </label>
                      <select
                        id="landing-contact-topic"
                        value={contactTopic}
                        onChange={(e) => setContactTopic(e.target.value)}
                        className="h-11 w-full rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/40 px-3.5 text-sm text-[#1F2623] focus:border-[#183F32] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#183F32]/15"
                      >
                        <option value="Service & Pricing Inquiry">Service &amp; Pricing Inquiry</option>
                        <option value="Grave Registration & Documents">
                          Grave Registration &amp; Documents
                        </option>
                        <option value="Upcoming Visiting Sessions">Upcoming Visiting Sessions</option>
                        <option value="Overseas Family Support">Overseas Family Support</option>
                        <option value="General Inquiry">General Inquiry</option>
                      </select>
                    </div>
                  </div>

                  <div className="mt-4">
                    <label
                      htmlFor="landing-contact-message"
                      className="mb-1.5 block text-xs font-semibold text-[#183F32]"
                    >
                      Message *
                    </label>
                    <textarea
                      id="landing-contact-message"
                      required
                      rows={4}
                      maxLength={1500}
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder="Please share the city or cemetery name and how we can assist you (do not include private certificate numbers or payment details)."
                      className="w-full rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/40 p-3.5 text-sm text-[#1F2623] placeholder:text-[#65716B]/70 focus:border-[#183F32] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#183F32]/15"
                    />
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[#65716B]">
                      {isUr
                        ? 'خودکار اسپیم سے محفوظ۔'
                        : 'Protected against automated spam submissions.'}
                    </p>
                    <button
                      type="submit"
                      disabled={contactSubmitting}
                      className="inline-flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-xl bg-[#183F32] px-6 py-2.5 text-sm font-semibold text-[#F7F5EF] transition-colors hover:bg-[#112D23] disabled:opacity-50"
                    >
                      {contactSubmitting
                        ? isUr
                          ? 'پیغام بھیجا جا رہا ہے…'
                          : 'Sending Inquiry…'
                        : isUr
                          ? 'پیغام بھیجیں'
                          : 'Send Inquiry'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* SECTION J: STANDARD MULTI-COLUMN FOOTER */}
      <footer className="bg-[#183F32] text-[#F7F5EF]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
            {/* Brand Column */}
            <div className="lg:col-span-4">
              <div className="flex items-center gap-2.5">
                <BrandEmblem size={46} inverted />
                <span className="font-display text-2xl font-bold tracking-wide text-[#F7F5EF]">
                  {isUr ? 'گریو کیئر' : 'Grave Care'}
                </span>
              </div>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#EFE8D8]/85">
                {isUr
                  ? 'پاکستان میں اپنے پیاروں کی قبروں کی باادب، شفاف اور دستاویزی دیکھ بھال۔'
                  : siteConfig.footerDescription}
              </p>
              <div
                className="mt-6 flex flex-wrap items-center gap-3"
                aria-label={isUr ? 'سوشل میڈیا روابط' : 'Social media links'}
              >
                {primarySocialLinks.map((soc) => (
                  <a
                    key={soc.id}
                    href={soc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={soc.label}
                    title={soc.label}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#D8C7A2]/35 bg-[#112D23]/60 text-[#D8C7A2] transition-all hover:border-[#D8C7A2] hover:bg-[#D8C7A2] hover:text-[#183F32] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D8C7A2]"
                  >
                    {soc.id === 'facebook' ? (
                      <svg
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        className="h-4 w-4"
                        aria-hidden="true"
                      >
                        <path d="M13.5 21v-7.65h2.57l.39-2.98H13.5V8.47c0-.86.24-1.45 1.48-1.45h1.58V4.35c-.27-.04-1.22-.12-2.31-.12-2.29 0-3.85 1.4-3.85 3.96v2.18H7.82v2.98h2.58V21h3.1Z" />
                      </svg>
                    ) : soc.id === 'tiktok' ? (
                      <svg
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        className="h-4 w-4"
                        aria-hidden="true"
                      >
                        <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48Z" />
                      </svg>
                    ) : (
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-4 w-4"
                        aria-hidden="true"
                      >
                        <rect width="18" height="18" x="3" y="3" rx="5" />
                        <circle cx="12" cy="12" r="4" />
                        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                      </svg>
                    )}
                  </a>
                ))}
              </div>
              {extraSocialLinks.length > 0 ? (
                <div className="mt-4 flex flex-wrap items-center gap-4 text-xs font-medium text-[#D8C7A2]">
                  {extraSocialLinks.map((soc) => (
                    <a
                      key={soc.label}
                      href={soc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[#F7F5EF] hover:underline"
                    >
                      {soc.label}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              ) : null}
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => {
                    setOsError('');
                    setOsSent(false);
                    setShowOnlineSupportModal(true);
                  }}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#D8C7A2]/45 bg-[#112D23]/70 px-4 text-xs font-semibold text-[#D8C7A2] transition-all hover:border-[#D8C7A2] hover:bg-[#D8C7A2] hover:text-[#183F32] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D8C7A2]"
                >
                  <Headset className="h-4 w-4 shrink-0" />
                  <span>{isUr ? 'آن لائن سپورٹ' : 'Online Support'}</span>
                </button>
              </div>
            </div>

            {/* Quick Links */}
            <div className="lg:col-span-2">
              <h3 className="text-sm font-semibold tracking-wide text-[#D8C7A2]">
                {isUr ? 'فوری روابط' : 'Quick Links'}
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#EFE8D8]/85">
                {NAV_LINKS.map((link) => (
                  <li key={link.id}>
                    <a
                      href={`#${link.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        scrollToSection(link.id);
                      }}
                      className="transition-colors hover:text-white"
                    >
                      {isUr ? link.labelUr : link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Our Services & Support */}
            <div className="lg:col-span-3">
              <h3 className="text-sm font-semibold tracking-wide text-[#D8C7A2]">
                {isUr ? 'ہماری خدمات' : 'Our Services'}
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#EFE8D8]/85">
                {services.length > 0 ? (
                  services.slice(0, 6).map((srv) => (
                    <li key={srv.id}>
                      <a
                        href="#services"
                        onClick={(e) => {
                          e.preventDefault();
                          scrollToSection('services');
                        }}
                        className="transition-colors hover:text-white"
                      >
                        {isUr ? srv.titleUr || srv.titleEn : srv.titleEn}
                      </a>
                    </li>
                  ))
                ) : (
                  <li>
                    <a
                      href="#services"
                      onClick={(e) => {
                        e.preventDefault();
                        scrollToSection('services');
                      }}
                      className="transition-colors hover:text-white"
                    >
                      {isUr ? 'شائع شدہ خدمات دیکھیں' : 'Explore Published Services'}
                    </a>
                  </li>
                )}
              </ul>

              <h3 className="mt-7 text-sm font-semibold tracking-wide text-[#D8C7A2]">
                {isUr ? 'کسٹمر سپورٹ' : 'Customer Support'}
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-[#EFE8D8]/85">
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      setBookingNotice({
                        title: isUr ? 'کسٹمر لاگ ان / رجسٹریشن' : 'Customer Login / Register',
                        priceLabel: isUr ? 'گریو کیئر موبائل' : 'Grave Care Mobile',
                        messageEn: 'Sign In mobile to utilise full Services',
                        messageUr: 'مکمل خدمات سے فائدہ اٹھانے کے لیے موبائل پر سائن ان کریں',
                      })
                    }
                    className="transition-colors hover:text-white"
                  >
                    {isUr ? 'کسٹمر لاگ ان / رجسٹریشن' : 'Customer Login / Register'}
                  </button>
                </li>
                <li>
                  <a
                    href="#contact"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection('contact');
                    }}
                    className="transition-colors hover:text-white"
                  >
                    Contact Support Form
                  </a>
                </li>
              </ul>
            </div>

            {/* Contact & Legal */}
            <div className="lg:col-span-3">
              <h3 className="text-sm font-semibold tracking-wide text-[#D8C7A2]">
                Contact Information
              </h3>
              <ul className="mt-4 space-y-2 text-sm text-[#EFE8D8]/85">
                {siteConfig.contactEmail ? (
                  <li>
                    <a
                      href={`mailto:${siteConfig.contactEmail}`}
                      className="transition-colors hover:text-white"
                    >
                      {siteConfig.contactEmail}
                    </a>
                  </li>
                ) : null}
                {whatsappHref ? (
                  <li>
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="tabular-nums transition-colors hover:text-white"
                    >
                      WhatsApp: {siteConfig.contactWhatsapp}
                    </a>
                  </li>
                ) : null}
                {siteConfig.contactAddress ? <li>{siteConfig.contactAddress}</li> : null}
              </ul>

              <h3 className="mt-7 text-sm font-semibold tracking-wide text-[#D8C7A2]">
                Legal &amp; Policies
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-[#EFE8D8]/85">
                <li>
                  <a
                    href={sanitizeSafeHref(siteConfig.privacyPolicyUrl) || './pages/policy.html'}
                    className="transition-colors hover:text-white"
                  >
                    {isUr ? 'رازداری کی پالیسی' : 'Privacy Policy'}
                  </a>
                </li>
                <li>
                  <a
                    href={sanitizeSafeHref(siteConfig.termsUrl) || './pages/terms.html'}
                    className="transition-colors hover:text-white"
                  >
                    {isUr ? 'شرائط و ضوابط' : 'Terms & Conditions'}
                  </a>
                </li>
                <li>
                  <a
                    href={
                      sanitizeSafeHref(siteConfig.providerAgreementUrl) ||
                      './pages/provider-agreement.html'
                    }
                    className="transition-colors hover:text-white"
                  >
                    {isUr ? 'سروس پرووائیڈر معاہدہ' : 'Service Provider Agreement'}
                  </a>
                </li>
                <li>
                  <a
                    href={
                      sanitizeSafeHref(siteConfig.cancellationPolicyUrl) ||
                      './pages/cancellation.html'
                    }
                    className="transition-colors hover:text-white"
                  >
                    {isUr ? 'منسوخی اور رقم کی واپسی کی پالیسی' : 'Cancellation & Refund Policy'}
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-6 text-xs text-[#EFE8D8]/75">
            <p>© {new Date().getFullYear()} Grave Care Pakistan. All rights reserved.</p>
            <button
              type="button"
              onClick={onOpenAdminLogin}
              className="text-[#EFE8D8]/70 transition-colors hover:text-[#D8C7A2]"
            >
              Admin Login
            </button>
          </div>
        </div>
      </footer>

      {/* MODAL: Work Progress Image / Video Lightbox */}
      {activeMedia ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeMedia.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/75 p-4 backdrop-blur-xs"
          onClick={() => setActiveMedia(null)}
        >
          <div
            className="w-full max-w-3xl overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E6DFD1] px-5 py-3.5">
              <div className="min-w-0">
                <p className="text-xs text-[#65716B]">
                  {stageLabels[activeMedia.stage]} · {activeMedia.cemeteryName}, {activeMedia.city}
                </p>
                <h3 className="truncate font-display text-xl font-bold text-[#183F32]">
                  {activeMedia.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close media viewer"
                onClick={() => setActiveMedia(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E6DFD1] text-[#414B47] hover:bg-[#F7F5EF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="bg-[#112D23]">
              {activeMedia.mediaType === 'video' ? (
                <video
                  src={activeMedia.mediaUrl}
                  poster={activeMedia.thumbnailUrl || undefined}
                  controls
                  playsInline
                  className="max-h-[65vh] w-full object-contain"
                />
              ) : (
                <ResilientImage
                  src={activeMedia.mediaUrl}
                  alt={activeMedia.title}
                  fallbackLabel={activeMedia.title}
                  className="max-h-[65vh] w-full object-contain"
                />
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs text-[#414B47]">
              <p className="max-w-xl leading-relaxed">{activeMedia.caption}</p>
              <span className="shrink-0 text-[#65716B] tabular-nums">
                {activeMedia.serviceName} · {activeMedia.completionDate}
              </span>
            </div>
          </div>
        </div>
      ) : null}

      {/* MODAL: Visiting Session Details (Public Schedule Only — Zero Private Booking Data) */}
      {activeSession ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Visiting session details for ${activeSession.cemeteryName}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/65 p-4 backdrop-blur-xs"
          onClick={() => setActiveSession(null)}
        >
          <div
            className="flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white shadow-2xl sm:max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#E6DFD1] px-5 py-4">
              <div className="min-w-0">
                <p className="text-xs text-[#65716B]">{activeSession.city}</p>
                <h3 className="mt-0.5 font-display text-xl font-bold text-[#183F32] sm:text-2xl">
                  {activeSession.cemeteryName}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close session details"
                onClick={() => setActiveSession(null)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E6DFD1] text-[#414B47] hover:bg-[#F7F5EF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 py-4 text-sm text-[#414B47]">
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#F7F5EF] p-3.5 text-xs">
                <div>
                  <p className="text-[#65716B]">Visiting Date</p>
                  <p className="mt-0.5 font-semibold text-[#183F32] tabular-nums">
                    {activeSession.displayDateEn}
                  </p>
                </div>
                <div>
                  <p className="text-[#65716B]">Visiting Window</p>
                  <p className="mt-0.5 font-semibold text-[#183F32] tabular-nums">
                    {activeSession.startTime} – {activeSession.endTime}
                  </p>
                </div>
                {activeSession.cemeteryAddress ? (
                  <div className="col-span-2">
                    <p className="text-[#65716B]">Location</p>
                    <p className="mt-0.5 font-medium text-[#1F2623]">
                      {activeSession.cemeteryAddress}
                    </p>
                  </div>
                ) : null}
              </div>

              {activeSession.description ? (
                <p className="text-sm leading-relaxed text-[#414B47]">
                  {activeSession.description}
                </p>
              ) : null}

              {activeSession.timeSlots && activeSession.timeSlots.length > 0 ? (
                <div>
                  <p className="mb-2 text-xs font-semibold text-[#183F32]">
                    Published Time Slot Windows
                  </p>
                  <div className="divide-y divide-[#E6DFD1] rounded-xl border border-[#E6DFD1]">
                    {activeSession.timeSlots.map((slot) => (
                      <div
                        key={slot.id}
                        className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                      >
                        <span className="font-medium text-[#1F2623] tabular-nums">
                          {slot.labelEn}
                        </span>
                        <span
                          className={`font-semibold tabular-nums ${
                            slot.spotsLeft > 0 ? 'text-[#183F32]' : 'text-amber-800'
                          }`}
                        >
                          {slot.spotsLeft > 0 ? `${slot.spotsLeft} available` : 'Full'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {activeSession.instructions ? (
                <p className="rounded-xl bg-[#EFE8D8]/60 p-3 text-xs leading-relaxed text-[#183F32]">
                  {activeSession.instructions}
                </p>
              ) : null}
            </div>

            <div className="flex shrink-0 justify-end gap-2.5 border-t border-[#E6DFD1] bg-white px-5 py-3.5">
              <button
                type="button"
                onClick={() => setActiveSession(null)}
                className="rounded-xl border border-[#E6DFD1] px-4 py-2 text-xs font-semibold text-[#414B47]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const chosen = activeSession;
                  setActiveSession(null);
                  setBookingNotice({
                    title: chosen.cemeteryName,
                    priceLabel: `${
                      isUr
                        ? chosen.displayDateUr || chosen.displayDateEn
                        : chosen.displayDateEn
                    } · ${chosen.startTime} – ${chosen.endTime}`,
                  });
                }}
                className="rounded-xl bg-[#183F32] px-5 py-2 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23]"
              >
                {isUr ? 'بکنگ جاری رکھیں' : 'Continue to Book'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* MODAL: Legal & Policy Reader */}
      {activePolicy ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={POLICY_COPY[activePolicy].title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/65 p-4 backdrop-blur-xs"
          onClick={() => setActivePolicy(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[#E6DFD1] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E6DFD1] pb-3.5">
              <h3 className="font-display text-2xl font-bold text-[#183F32]">
                {POLICY_COPY[activePolicy].title}
              </h3>
              <button
                type="button"
                aria-label="Close policy dialog"
                onClick={() => setActivePolicy(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E6DFD1] text-[#414B47] hover:bg-[#F7F5EF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#414B47]">
              {POLICY_COPY[activePolicy].paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                className="rounded-xl bg-[#183F32] px-5 py-2 text-xs font-semibold text-[#F7F5EF]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {/* MODAL: Mobile Booking Request Notice (Our Grave Care Services) */}
      {bookingNotice ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile booking notice"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/65 p-4 backdrop-blur-xs"
          onClick={() => setBookingNotice(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E6DFD1] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E6DFD1] pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFE8D8] text-[#183F32]">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-[#65716B]">{bookingNotice.title}</p>
                  <p className="text-xs font-semibold text-[#183F32] tabular-nums">
                    {bookingNotice.priceLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close booking notice"
                onClick={() => setBookingNotice(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E6DFD1] text-[#414B47] hover:bg-[#F7F5EF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 rounded-xl border border-[#D8C7A2]/70 bg-[#F7F5EF] p-4">
              <p className="font-display text-xl font-bold leading-snug text-[#183F32]">
                {isUr
                  ? bookingNotice.messageUr ||
                    'موبائل پر سائن ان کریں اور اپنی بکنگ کی درخواست جمع کروائیں'
                  : bookingNotice.messageEn || 'Sign In on Mobile & place your Booking Request'}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#414B47]">
                {isUr
                  ? 'اپنے موبائل پر گریو کیئر کھولیں، سائن ان کریں، اپنی مصدقہ قبر اور دستیاب وزٹ سیشن منتخب کر کے بکنگ کی درخواست جمع کروائیں۔'
                  : 'Open Grave Care on your mobile device to sign in, select your verified grave, choose an available visiting session, and submit your booking request.'}
              </p>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setBookingNotice(null)}
                className="rounded-xl bg-[#183F32] px-5 py-2.5 text-xs font-semibold text-[#F7F5EF] transition-colors hover:bg-[#112D23]"
              >
                {isUr ? 'ٹھیک ہے' : 'OK, Got It'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* MODAL: Download / Install Mobile App (PWA) */}
      {showInstallModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isUr ? 'موبائل ایپ ڈاؤن لوڈ کریں' : 'Download Mobile App'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/65 p-4 backdrop-blur-xs"
          onClick={() => setShowInstallModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E6DFD1] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E6DFD1] pb-4">
              <div className="flex items-center gap-3">
                <BrandEmblem size={44} />
                <div>
                  <h2 className="font-display text-xl font-bold leading-snug text-[#183F32]">
                    {isUr ? 'گریو کیئر موبائل ایپ' : 'Grave Care Mobile App'}
                  </h2>
                  <p className="text-xs text-[#65716B]">
                    {isUr
                      ? 'لاگ ان، رجسٹریشن اور بکنگ کے لیے انسٹال کریں'
                      : 'Install on your phone for login, registration & bookings'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label={isUr ? 'بند کریں' : 'Close install dialog'}
                onClick={() => setShowInstallModal(false)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E6DFD1] text-[#414B47] hover:bg-[#F7F5EF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {isInstallable ? (
                <button
                  type="button"
                  onClick={async () => {
                    const accepted = await install();
                    if (accepted) setShowInstallModal(false);
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#183F32] px-4 py-3 text-sm font-semibold text-[#F7F5EF] transition-colors hover:bg-[#112D23]"
                >
                  <Download className="h-4 w-4" />
                  <span>{isUr ? 'موبائل ایپ انسٹال کریں' : 'Install Mobile App'}</span>
                </button>
              ) : null}

              <div
                className={`rounded-xl border p-3.5 ${
                  isIOS
                    ? 'border-[#183F32]/40 bg-[#EFE8D8]/50'
                    : 'border-[#E6DFD1] bg-[#F7F5EF]'
                }`}
              >
                <p className="flex items-center gap-2 text-xs font-semibold text-[#183F32]">
                  <Share className="h-3.5 w-3.5 shrink-0" />
                  <span>{isUr ? 'آئی فون / آئی پیڈ (Safari)' : 'iPhone / iPad (Safari)'}</span>
                </p>
                <ol className="mt-2 list-decimal space-y-1 ps-5 text-xs leading-relaxed text-[#414B47]">
                  <li>
                    {isUr
                      ? 'نیچے موجود Share بٹن پر ٹیپ کریں۔'
                      : 'Tap the Share button at the bottom of Safari.'}
                  </li>
                  <li>
                    {isUr
                      ? 'Add to Home Screen منتخب کریں اور Add پر ٹیپ کریں۔'
                      : 'Scroll down, tap Add to Home Screen, then tap Add.'}
                  </li>
                </ol>
              </div>

              <div
                className={`rounded-xl border p-3.5 ${
                  !isIOS
                    ? 'border-[#D8C7A2]/80 bg-[#F7F5EF]'
                    : 'border-[#E6DFD1] bg-[#F7F5EF]'
                }`}
              >
                <p className="flex items-center gap-2 text-xs font-semibold text-[#183F32]">
                  <Smartphone className="h-3.5 w-3.5 shrink-0" />
                  <span>{isUr ? 'اینڈرائیڈ (Chrome / Edge)' : 'Android (Chrome / Edge)'}</span>
                </p>
                <ol className="mt-2 list-decimal space-y-1 ps-5 text-xs leading-relaxed text-[#414B47]">
                  <li>
                    {isUr
                      ? 'براؤزر کے مینو (⋮) پر ٹیپ کریں۔'
                      : 'Tap the browser menu (⋮) in the top corner.'}
                  </li>
                  <li>
                    {isUr
                      ? 'Install app یا Add to Home screen منتخب کریں۔'
                      : 'Select Install app or Add to Home screen.'}
                  </li>
                </ol>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => void handleCopyAppLink()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E6DFD1] bg-white px-4 py-2.5 text-xs font-semibold text-[#183F32] transition-colors hover:bg-[#F7F5EF]"
              >
                {copiedAppLink ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>{isUr ? 'لنک کاپی ہو گیا!' : 'Copied!'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>{isUr ? 'ایپ کا لنک کاپی کریں' : 'Copy Mobile App Link'}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowInstallModal(false);
                  onOpenCustomerApp();
                }}
                className="inline-flex flex-1 items-center justify-center rounded-xl bg-[#183F32] px-4 py-2.5 text-xs font-semibold text-[#F7F5EF] transition-colors hover:bg-[#112D23]"
              >
                {isUr ? 'کسٹمر ایپ کھولیں' : 'Open Customer App'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Customer's Review Submission Popup Modal */}
      {showReviewModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="customer-review-modal-title"
          onClick={() => {
            if (!revSubmitting) setShowReviewModal(false);
          }}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-start justify-between gap-3 px-6 pt-5 pb-3">
              <div>
                <h3
                  id="customer-review-modal-title"
                  className="flex items-center gap-2 text-base font-bold text-[#183F32]"
                >
                  <MessageSquareQuote className="h-4 w-4 shrink-0" />
                  <span>
                    {isUr ? 'صارف کی رائے جمع کروائیں' : "Submit Customer's Review"}
                  </span>
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#65716B]">
                  {isUr
                    ? 'صرف اپنا حقیقی تجربہ تحریر کریں۔ آپ کی رائے ایڈمن کی منظوری کے بعد اس صفحے پر شائع ہو گی۔'
                    : 'Only share genuine feedback from your Grave Care experience. Your review will be sent to Admin and published live after approval.'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close review modal"
                disabled={revSubmitting}
                onClick={() => setShowReviewModal(false)}
                className="rounded-lg p-1 text-[#65716B] transition-colors hover:bg-[#F7F5EF] hover:text-[#183F32]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
              {revSubmitted ? (
                <div className="space-y-4 rounded-xl border border-emerald-200 bg-[#F7F5EF] p-5 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#183F32] text-[#F7F5EF]">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div className="space-y-1.5">
                    <h4 className="text-sm font-bold text-[#183F32]">
                      {isUr ? 'شکریہ! آپ کی رائے محفوظ ہو گئی ہے' : 'Thank You! Review Submitted'}
                    </h4>
                    <p className="text-xs leading-relaxed text-[#414B47]">
                      {isUr
                        ? 'آپ کی رائے ڈیٹا بیس میں محفوظ کر دی گئی ہے اور ایڈمن کو منظوری کا نوٹیفکیشن بھیج دیا گیا ہے۔ منظوری کے بعد یہ لائیو ہو جائے گی۔'
                        : 'Your review has been saved and sent to the Admin team for approval. Once approved, it will appear live in the Customer Reviews section.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowReviewModal(false)}
                    className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#183F32] text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23]"
                  >
                    {isUr ? 'بند کریں' : 'Close'}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitCustomerReview} className="space-y-3.5 pt-1">
                  {revError ? (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                      {revError}
                    </div>
                  ) : null}

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#65716B]">
                      {isUr ? 'منظور شدہ نام *' : 'Approved Display Name *'}
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={revName}
                      onChange={(e) => setRevName(e.target.value)}
                      placeholder="e.g., S. Ahmed (London, UK)"
                      className="h-10 w-full rounded-xl border border-[#E6DFD1] bg-white px-3 text-sm text-[#1F2623] placeholder:text-[#65716B]/70 focus:border-[#183F32] focus:outline-none focus:ring-2 focus:ring-[#183F32]/15"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#65716B]">
                        {isUr ? 'اسٹار ریٹنگ (1–5)' : 'Star Rating (1–5)'}
                      </label>
                      <select
                        value={revRating}
                        onChange={(e) => setRevRating(Number(e.target.value))}
                        className="h-10 w-full rounded-xl border border-[#E6DFD1] bg-white px-3 text-sm text-[#1F2623] focus:border-[#183F32] focus:outline-none focus:ring-2 focus:ring-[#183F32]/15"
                      >
                        {[5, 4, 3, 2, 1].map((r) => (
                          <option key={r} value={r}>
                            {isUr ? `${r} اسٹار` : `${r} Star${r > 1 ? 's' : ''}`}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#65716B]">
                        {isUr ? 'رائے کی تاریخ' : 'Review Date'}
                      </label>
                      <input
                        type="date"
                        value={revDate}
                        onChange={(e) => setRevDate(e.target.value)}
                        className="h-10 w-full rounded-xl border border-[#E6DFD1] bg-white px-3 text-sm text-[#1F2623] focus:border-[#183F32] focus:outline-none focus:ring-2 focus:ring-[#183F32]/15"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#65716B]">
                      {isUr ? 'سروس کی قسم' : 'Service Category'}
                    </label>
                    <select
                      value={revCategory}
                      onChange={(e) => setRevCategory(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#E6DFD1] bg-white px-3 text-sm text-[#1F2623] focus:border-[#183F32] focus:outline-none focus:ring-2 focus:ring-[#183F32]/15"
                    >
                      {SERVICE_CATEGORIES.map((cat) => {
                        const val = `${cat.code}. ${cat.labelEn}`;
                        return (
                          <option key={cat.id} value={val}>
                            {isUr ? `${cat.code}. ${cat.labelUr}` : val}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#65716B]">
                        {isUr ? 'رائے تحریر کریں *' : 'Review Text *'}
                      </label>
                      <span className="text-[11px] text-[#65716B] tabular-nums">
                        {revText.trim().length}/800
                      </span>
                    </div>
                    <textarea
                      required
                      rows={4}
                      minLength={10}
                      maxLength={800}
                      value={revText}
                      onChange={(e) => setRevText(e.target.value)}
                      placeholder={
                        isUr
                          ? 'اپنی حقیقی رائے تحریر کریں (کم از کم 10 حروف)...'
                          : 'Verified customer review text (minimum 10 characters)...'
                      }
                      className="w-full rounded-xl border border-[#E6DFD1] bg-white p-3 text-sm text-[#1F2623] placeholder:text-[#65716B]/70 focus:border-[#183F32] focus:outline-none focus:ring-2 focus:ring-[#183F32]/15"
                    />
                  </div>

                  <div className="space-y-2 rounded-xl bg-[#F7F5EF] p-3.5 text-xs">
                    <label className="flex items-start gap-2.5 font-medium text-[#183F32]">
                      <input
                        type="checkbox"
                        checked={revConsent}
                        onChange={(e) => setRevConsent(e.target.checked)}
                        className="mt-0.5 rounded border-[#D8C7A2] text-[#183F32]"
                      />
                      <span>
                        {isUr
                          ? 'میں تصدیق کرتا ہوں کہ یہ حقیقی رائے ہے اور ایڈمن کی منظوری کے بعد عوامی نمائش کے لیے منظور ہے۔'
                          : 'I confirm this is genuine feedback & approve it for public display after Admin approval.'}
                      </span>
                    </label>
                    <p className="pl-6 text-[11px] text-[#65716B]">
                      {isUr
                        ? 'نوٹ: آپ کی رائے ایڈمن کی منظوری تک زیرِ التواء رہے گی۔'
                        : 'Note: New reviews stay pending until approved & published by Admin.'}
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={revSubmitting}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#183F32] text-sm font-semibold text-[#F7F5EF] transition-colors hover:bg-[#112D23] disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {revSubmitting
                        ? isUr
                          ? 'محفوظ ہو رہا ہے...'
                          : 'Submitting...'
                        : isUr
                          ? 'رائے جمع کروائیں'
                          : 'Submit Review'}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Online Support Modal (Connected to Admin Customer Support) */}
      {showOnlineSupportModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="online-support-modal-title"
          onClick={handleCloseOnlineSupport}
        >
          <div
            className="flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[#EFE8D8] bg-[#183F32] px-5 py-4 text-[#F7F5EF]">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D8C7A2]/20 text-[#D8C7A2]">
                  <Headset className="h-4 w-4 shrink-0" />
                </span>
                <div>
                  <h2 id="online-support-modal-title" className="text-sm font-bold">
                    {isUr ? 'آن لائن سپورٹ' : 'Online Support'}
                  </h2>
                  <p className="text-[11px] text-[#EFE8D8]/80">
                    {isUr
                      ? 'ہماری کسٹمر سپورٹ ٹیم کو براہِ راست پیغام بھیجیں۔'
                      : 'Send a message directly to our Customer Support team.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseOnlineSupport}
                aria-label="Close"
                className="rounded-lg p-1.5 text-[#EFE8D8]/80 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {osSent ? (
              <>
                <div className="flex-1 space-y-3 overflow-y-auto px-5 py-8 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-[#183F32]">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <h3 className="text-sm font-bold text-[#183F32]">
                    {isUr ? 'سپورٹ درخواست بھیج دی گئی ہے' : 'Support Request Sent'}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#414B47]">
                    {isUr
                      ? 'شکریہ۔ آپ کا پیغام ہماری کسٹمر سپورٹ ٹیم کو موصول ہو گیا ہے اور جلد آپ کے واٹس ایپ نمبر پر رابطہ کیا جائے گا۔'
                      : 'Thank you. Your message has been received by our Customer Support team and we will contact you on your WhatsApp number shortly.'}
                  </p>
                </div>
                <div className="flex shrink-0 justify-end border-t border-[#EFE8D8] bg-[#F7F5EF] px-5 py-3">
                  <button
                    type="button"
                    onClick={handleCloseOnlineSupport}
                    className="h-9 rounded-lg bg-[#183F32] px-4 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23]"
                  >
                    {isUr ? 'مکمل' : 'Done'}
                  </button>
                </div>
              </>
            ) : (
              <form
                onSubmit={handleOnlineSupportSubmit}
                className="flex min-h-0 flex-1 flex-col"
                noValidate
              >
                <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#183F32]">
                      {isUr ? 'نام *' : 'User Name *'}
                    </label>
                    <input
                      type="text"
                      value={osName}
                      onChange={(e) => setOsName(e.target.value)}
                      placeholder={isUr ? 'اپنا پورا نام درج کریں' : 'Enter your full name'}
                      maxLength={80}
                      className="h-10 w-full rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/60 px-3 text-xs text-[#1F2623] placeholder:text-[#65716B]/70 focus:border-[#183F32] focus:bg-white focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#183F32]">
                      {isUr ? 'واٹس ایپ نمبر *' : 'WhatsApp No *'}
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={osWhatsapp}
                      onChange={(e) => setOsWhatsapp(e.target.value)}
                      placeholder="+44 7700 900000"
                      maxLength={32}
                      className="h-10 w-full rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/60 px-3 text-xs text-[#1F2623] placeholder:text-[#65716B]/70 focus:border-[#183F32] focus:bg-white focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#183F32]">
                      {isUr ? 'ای میل (اختیاری)' : 'Email (Optional)'}
                    </label>
                    <input
                      type="email"
                      dir="ltr"
                      value={osEmail}
                      onChange={(e) => setOsEmail(e.target.value)}
                      placeholder="name@example.com"
                      maxLength={120}
                      className="h-10 w-full rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/60 px-3 text-xs text-[#1F2623] placeholder:text-[#65716B]/70 focus:border-[#183F32] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#183F32]">
                      {isUr ? 'پیغام *' : 'Message *'}
                    </label>
                    <textarea
                      rows={4}
                      value={osMessage}
                      onChange={(e) => setOsMessage(e.target.value)}
                      placeholder={
                        isUr
                          ? 'اپنا سوال یا مدد کی درخواست تفصیل سے لکھیں...'
                          : 'How can our Customer Support team help you?'
                      }
                      maxLength={600}
                      className="w-full resize-none rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/60 px-3 py-2 text-xs text-[#1F2623] placeholder:text-[#65716B]/70 focus:border-[#183F32] focus:bg-white focus:outline-none"
                      required
                    />
                  </div>
                  {osError ? (
                    <p className="rounded-lg border border-[#9E2A2B]/20 bg-[#9E2A2B]/5 p-2.5 text-xs text-[#9E2A2B]">
                      {osError}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#EFE8D8] bg-[#F7F5EF] px-5 py-3">
                  <button
                    type="button"
                    onClick={handleCloseOnlineSupport}
                    disabled={osSubmitting}
                    className="h-9 rounded-lg border border-[#E6DFD1] bg-white px-3.5 text-xs font-semibold text-[#414B47] hover:bg-[#EFE8D8]/60 disabled:opacity-50"
                  >
                    {isUr ? 'منسوخ کریں' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={osSubmitting}
                    className="h-9 rounded-lg bg-[#183F32] px-4 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-60"
                  >
                    {osSubmitting
                      ? isUr
                        ? 'بھیجا جا رہا ہے...'
                        : 'Sending...'
                      : isUr
                        ? 'پیغام بھیجیں'
                        : 'Send Message'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : null}

      {/* Floating Go to Top Button */}
      {(() => {
        const isVisible =
          showScrollTop && !activeSession && !showOnlineSupportModal && !showReviewModal;
        return (
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label={isUr ? 'اوپر جائیں' : 'Go to top'}
            title={isUr ? 'اوپر جائیں' : 'Go to top'}
            aria-hidden={!isVisible}
            tabIndex={isVisible ? 0 : -1}
            className={`fixed bottom-5 right-5 z-40 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#D8C7A2] bg-[#183F32] text-[#D8C7A2] shadow-lg transition-all duration-500 ease-out hover:bg-[#112D23] hover:text-[#F7F5EF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D8C7A2] ${
              isVisible
                ? 'translate-y-0 scale-100 opacity-100 hover:scale-105 pointer-events-auto'
                : 'translate-y-4 scale-75 opacity-0 pointer-events-none'
            }`}
          >
            <ArrowUp className="h-5 w-5" />
          </button>
        );
      })()}
    </div>
  );
};
