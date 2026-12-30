import { BookingStatus, Language, PaymentStatus, VerificationStatus } from '../types/app';

export const TRANSLATIONS = {
  en: {
    brand: 'Grave Care',
    tagline: 'Care, Respect & Remembrance – Wherever You Are.',
    cityLaunch: 'Karachi, Pakistan',
    demoNotice: 'Sample Demo Data',
    liveCloud: 'Cloud Synced',
    // Bottom tabs
    tabHome: 'Home',
    tabServices: 'Services',
    tabBookings: 'Bookings',
    tabChat: 'Chat',
    tabProfile: 'Profile',
    // Welcome & Onboarding
    skip: 'Skip',
    next: 'Next',
    back: 'Back',
    getStarted: 'Get Started',
    login: 'Log In',
    register: 'Create Account',
    continueDemo: 'Explore with Demo Account',
    tourApp: 'How Grave Care Works',
    onboarding1Title: 'Remember Your Loved Ones',
    onboarding1Desc: 'Stay connected with the graves of your loved ones, wherever life takes you.',
    onboarding2Title: 'Trusted Grave Care',
    onboarding2Desc: 'Arrange professional grave cleaning, flower placement and maintenance services.',
    onboarding3Title: 'Every Visit, Every Detail',
    onboarding3Desc: 'Receive photographs, videos and updates after every completed visit.',
    // Auth
    welcomeBack: 'Welcome Back',
    signInSubtitle: 'Sign in to manage registered graves, scheduled visits, and private photo updates.',
    googleSignIn: 'Continue with Google',
    emailLabel: 'Email Address',
    passwordLabel: 'Password',
    confirmPasswordLabel: 'Confirm Password',
    forgotPassword: 'Forgot Password?',
    fullNameLabel: 'Full Name',
    phoneLabel: 'Phone Number',
    mobileLabel: 'International Mobile Number',
    whatsappLabel: 'WhatsApp Number',
    countryResidenceLabel: 'Country of Residence',
    preferredLanguageLabel: 'Preferred Language',
    // Home
    assalam: 'Assalamu Alaikum',
    registeredGraves: 'Registered Graves',
    upcomingSessions: 'Upcoming Visiting Sessions',
    bookAService: 'Book a Service',
    addNewGrave: 'Register a Grave',
    availableServices: 'Available Services',
    upcomingBookings: 'Upcoming Bookings',
    recentUpdates: 'Recent Maintenance Updates',
    recentPhotos: 'Recent Before & After Photos',
    needHelp: 'Need Assistance with a Grave?',
    contactSupport: 'Help & Support',
    viewAll: 'View All',
    // Graves
    myGraves: 'My Graves',
    viewDetails: 'View Details',
    bookMaintenance: 'Book Maintenance',
    viewDocuments: 'View Documents',
    viewServiceHistory: 'Service History',
    onlyVerifiedCanBook: 'Verification required before paid bookings',
    // Booking & Sessions
    selectGrave: 'Select Verified Grave',
    selectDate: 'Choose Visiting Session',
    selectSlot: 'Available Time Slots',
    selectServices: 'Select Maintenance Services',
    bookingSummary: 'Booking Summary',
    proceedPayment: 'Reserve Slot & Proceed to Payment',
    confirmBooking: 'Verify Payment & Confirm Booking',
    trackVisit: 'Track Visit',
    viewGallery: 'Before & After Gallery',
    videoUpdates: 'Video Updates',
    viewInvoice: 'View Invoice',
    downloadPdfInvoice: 'Download PDF Invoice',
    messageCaretaker: 'Message Caretaker',
    joinWaitlist: 'Join Waiting List',
    sessionFull: 'Session Full',
    cancelBooking: 'Cancel Booking',
    rescheduleBooking: 'Reschedule',
    samplePricingLabel: 'Sample Pricing (Admin-Configurable)',
    unavailableService: 'Currently Unavailable',
    slotHoldActive: 'Slot Reserved for Checkout',
    // Chat
    reportMessage: 'Report Message',
    loadEarlierMessages: 'Load Earlier Messages',
    voiceNote: 'Voice Note',
    attachPhoto: 'Attach Photo',
    // Profile & Settings
    settings: 'Settings',
    language: 'Language',
    notifications: 'Notifications',
    privacyTerms: 'Privacy Policy & Terms',
    logout: 'Sign Out',
    editProfile: 'Edit Profile',
    changePassword: 'Change Password',
    dataExport: 'Export My Data',
    deleteAccount: 'Delete Account',
  },
  ur: {
    brand: 'گریو کیئر',
    tagline: 'احترام، دیکھ بھال اور یاد — آپ دنیا میں کہیں بھی ہوں۔',
    cityLaunch: 'کراچی، پاکستان',
    demoNotice: 'نمونہ ڈیمو ڈیٹا',
    liveCloud: 'کلاؤڈ سے منسلک',
    // Bottom tabs
    tabHome: 'ہوم',
    tabServices: 'خدمات',
    tabBookings: 'بکنگز',
    tabChat: 'چیٹ',
    tabProfile: 'پروفائل',
    // Welcome & Onboarding
    skip: 'چھوڑیں',
    next: 'آگے بڑھیں',
    back: 'واپس',
    getStarted: 'آغاز کریں',
    login: 'لاگ ان کریں',
    register: 'نیا اکاؤنٹ بنائیں',
    continueDemo: 'ڈیمو اکاؤنٹ کے ساتھ دیکھیں',
    tourApp: 'گریو کیئر کیسے کام کرتا ہے',
    onboarding1Title: 'اپنے پیاروں کو یاد رکھیں',
    onboarding1Desc: 'زندگی آپ کو کہیں بھی لے جائے، اپنے مرحوم پیاروں کی قبروں کی دیکھ بھال سے جڑے رہیں۔',
    onboarding2Title: 'قابلِ اعتماد دیکھ بھال',
    onboarding2Desc: 'قبر کی صفائی، دھلائی، تازہ پھول چڑھانے اور باقاعدہ مرمت کی خدمات آسانی سے بک کریں۔',
    onboarding3Title: 'ہر وزٹ کی مکمل تفصیل',
    onboarding3Desc: 'ہر مکمل ہونے والے وزٹ کے بعد پہلے اور بعد کی تصاویر، ویڈیوز اور اپ ڈیٹس حاصل کریں۔',
    // Auth
    welcomeBack: 'خوش آمدید',
    signInSubtitle: 'اپنی رجسٹرڈ قبروں، وزٹس اور نجی تصاویر کے لیے سائن ان کریں۔',
    googleSignIn: 'گوگل کے ساتھ جاری رکھیں',
    emailLabel: 'ای میل ایڈریس',
    passwordLabel: 'پاس ورڈ',
    confirmPasswordLabel: 'پاس ورڈ کی تصدیق کریں',
    forgotPassword: 'پاس ورڈ بھول گئے؟',
    fullNameLabel: 'پورا نام',
    phoneLabel: 'فون نمبر',
    mobileLabel: 'بین الاقوامی موبائل نمبر',
    whatsappLabel: 'واٹس ایپ نمبر',
    countryResidenceLabel: 'رہائش کا ملک',
    preferredLanguageLabel: 'پسندیدہ زبان',
    // Home
    assalam: 'السلام علیکم',
    registeredGraves: 'رجسٹرڈ قبریں',
    upcomingSessions: 'آئندہ وزٹنگ سیشنز',
    bookAService: 'سروس بک کریں',
    addNewGrave: 'نئی قبر رجسٹر کریں',
    availableServices: 'دستیاب خدمات',
    upcomingBookings: 'آئندہ بکنگز',
    recentUpdates: 'حالیہ دیکھ بھال کی اپ ڈیٹس',
    recentPhotos: 'حالیہ پہلے اور بعد کی تصاویر',
    needHelp: 'قبر کی رجسٹریشن میں مدد درکار ہے؟',
    contactSupport: 'مدد اور سپورٹ',
    viewAll: 'سب دیکھیں',
    // Graves
    myGraves: 'میری قبریں',
    viewDetails: 'تفصیلات',
    bookMaintenance: 'بکنگ کریں',
    viewDocuments: 'دستاویزات',
    viewServiceHistory: 'سروس ہسٹری',
    onlyVerifiedCanBook: 'بکنگ کے لیے قبر کی تصدیق ضروری ہے',
    // Booking & Sessions
    selectGrave: 'تصدیق شدہ قبر منتخب کریں',
    selectDate: 'وزٹنگ سیشن منتخب کریں',
    selectSlot: 'دستیاب اوقات',
    selectServices: 'خدمات منتخب کریں',
    bookingSummary: 'بکنگ کا خلاصہ',
    proceedPayment: 'وقت محفوظ کریں اور ادائیگی کی طرف بڑھیں',
    confirmBooking: 'ادائیگی کی تصدیق اور بکنگ مکمل کریں',
    trackVisit: 'وزٹ ٹریک کریں',
    viewGallery: 'پہلے اور بعد کی تصاویر',
    videoUpdates: 'ویڈیو اپ ڈیٹس',
    viewInvoice: 'انوائس دیکھیں',
    downloadPdfInvoice: 'پی ڈی ایف انوائس ڈاؤن لوڈ کریں',
    messageCaretaker: 'نگہبان سے بات کریں',
    joinWaitlist: 'ویٹنگ لسٹ میں شامل ہوں',
    sessionFull: 'سیشن مکمل ہو چکا ہے',
    cancelBooking: 'بکنگ منسوخ کریں',
    rescheduleBooking: 'وقت تبدیل کریں',
    samplePricingLabel: 'نمونہ نرخ (ایڈمن سے قابلِ تبدیلی)',
    unavailableService: 'فی الحال دستیاب نہیں',
    slotHoldActive: 'چیک آؤٹ کے لیے وقت عارضی طور پر محفوظ ہے',
    // Chat
    reportMessage: 'پیغام کی رپورٹ کریں',
    loadEarlierMessages: 'پچھلے پیغامات دیکھیں',
    voiceNote: 'وائس میسج',
    attachPhoto: 'تصویر منسلک کریں',
    // Profile & Settings
    settings: 'ترتیبات',
    language: 'زبان',
    notifications: 'اطلاعات',
    privacyTerms: 'پرائیویسی پالیسی اور شرائط',
    logout: 'سائن آؤٹ',
    editProfile: 'پروفائل میں ترمیم',
    changePassword: 'پاس ورڈ تبدیل کریں',
    dataExport: 'اپنا ڈیٹا ڈاؤن لوڈ کریں',
    deleteAccount: 'اکاؤنٹ حذف کریں',
  },
} as const;

export function t(lang: Language, key: keyof typeof TRANSLATIONS.en): string {
  return TRANSLATIONS[lang][key];
}

export function getVerificationStatusLabel(status: VerificationStatus, lang: Language): string {
  const labels: Record<VerificationStatus, { en: string; ur: string }> = {
    pending_verification: { en: 'Pending Verification', ur: 'تصدیق کے انتظار میں' },
    under_review: { en: 'Under Review', ur: 'جائزے کے تحت' },
    verified: { en: 'Verified', ur: 'تصدیق شدہ' },
    rejected: { en: 'Rejected', ur: 'مسترد شدہ' },
    additional_documents_required: {
      en: 'Additional Documents Required',
      ur: 'مزید دستاویزات درکار ہیں',
    },
  };
  return labels[status][lang];
}

export function getPaymentStatusLabel(status: PaymentStatus, lang: Language): string {
  const labels: Record<PaymentStatus, { en: string; ur: string }> = {
    pending: { en: 'Pending', ur: 'زیرِ التواء' },
    processing: { en: 'Processing', ur: 'عمل جاری ہے' },
    successful: { en: 'Successful', ur: 'کامیاب' },
    failed: { en: 'Failed', ur: 'ناکام' },
    refunded: { en: 'Refunded', ur: 'رقم واپس کر دی گئی' },
    partially_refunded: { en: 'Partially Refunded', ur: 'جزوی رقم واپس' },
    awaiting_gateway: { en: 'Pending Gateway', ur: 'ادائیگی کے انتظار میں' },
    demo_reserved: { en: 'Simulated Hold', ur: 'ڈیمو محفوظ شدہ' },
    paid: { en: 'Successful', ur: 'ادا شدہ' },
  };
  return labels[status]?.[lang] ?? status;
}

export const BOOKING_TRACKING_STEPS: {
  key: BookingStatus;
  en: string;
  ur: string;
  descEn: string;
  descUr: string;
}[] = [
  {
    key: 'booking_confirmed',
    en: 'Booking Confirmed',
    ur: 'بکنگ کی تصدیق ہوگئی',
    descEn: 'Your maintenance booking is confirmed following payment verification.',
    descUr: 'ادائیگی کی تصدیق کے بعد آپ کی بکنگ مقررہ سیشن کے لیے درج کر لی گئی ہے۔',
  },
  {
    key: 'caretaker_assigned',
    en: 'Caretaker Assigned',
    ur: 'نگہبان مقرر کر دیا گیا',
    descEn: 'A verified local Karachi caretaker has been assigned to the grave.',
    descUr: 'کراچی کا ایک تصدیق شدہ مقامی نگہبان مقرر کر دیا گیا ہے۔',
  },
  {
    key: 'reminder_sent',
    en: 'Reminder Sent',
    ur: 'یاددہانی بھیج دی گئی',
    descEn: 'Pre-visit schedule notice queued for 48h & 24h reminders.',
    descUr: 'وزٹ سے 48 اور 24 گھنٹے قبل یاددہانی کا شیڈول تیار ہے۔',
  },
  {
    key: 'visit_started',
    en: 'Visit Started',
    ur: 'وزٹ کا آغاز ہوگیا',
    descEn: 'Caretaker has arrived at the cemetery block and verified the plot.',
    descUr: 'نگہبان قبرستان پہنچ چکے ہیں اور قبر کے مقام کی تصدیق ہو چکی ہے۔',
  },
  {
    key: 'service_in_progress',
    en: 'Service In Progress',
    ur: 'خدمت جاری ہے',
    descEn: 'Respectful cleaning, washing, and floral placement are underway.',
    descUr: 'احترام کے ساتھ صفائی، دھلائی اور پھول چڑھانے کا عمل جاری ہے۔',
  },
  {
    key: 'service_completed',
    en: 'Service Completed',
    ur: 'خدمت مکمل ہوگئی',
    descEn: 'All requested maintenance tasks and evidence checks are complete.',
    descUr: 'تمام مطلوبہ کام اور تصویری شواہد کی جانچ مکمل کر لی گئی ہے۔',
  },
  {
    key: 'photos_uploaded',
    en: 'Photos and Videos Uploaded',
    ur: 'تصاویر اور ویڈیوز اپ لوڈ ہوگئیں',
    descEn: 'Private before-and-after documentation is ready in your gallery.',
    descUr: 'پہلے اور بعد کی نجی تصاویر اور ویڈیو آپ کی گیلری میں دستیاب ہیں۔',
  },
];

export function getBookingStatusLabel(status: BookingStatus, lang: Language): string {
  if (status === 'cancelled') {
    return lang === 'ur' ? 'منسوخ شدہ' : 'Cancelled';
  }
  const found = BOOKING_TRACKING_STEPS.find((s) => s.key === status);
  return found ? found[lang] : status;
}

export function formatCurrency(pkrAmount: number, currency: 'PKR' | 'GBP' | 'USD' | 'AED'): string {
  const safe = Math.round(Number(pkrAmount) || 0);
  if (currency === 'PKR') {
    return `PKR ${safe.toLocaleString('en-PK')}`;
  }
  const rates = { GBP: 0.0028, USD: 0.0036, AED: 0.0132 };
  const converted = Math.round(safe * rates[currency]);
  const symbols = { GBP: '£', USD: '$', AED: 'AED ' };
  return `${symbols[currency]}${converted} (PKR ${safe.toLocaleString('en-PK')})`;
}
