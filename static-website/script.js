/* ==========================================================================
   Grave Care Pakistan — Pure Static Interactive Script (Zero Dependencies)
   Handles EN/UR language switching, RTL layout sync, 6 launch packages,
   full 31-service directory (Categories A–F), additional charges,
   work progress gallery + lightbox, dynamic Karachi visiting sessions,
   mobile sign-in & booking notices, and contact inquiry handoff.
   ========================================================================== */

(function () {
  'use strict';

  var STORAGE_LANG_KEY = 'grave_care_lang';
  var SUPPORT_EMAIL = 'support@gravecare.pk';
  var SUPPORT_WHATSAPP_DIGITS = '923000000000';

  // --------------------------------------------------------------------------
  // 1. UI TRANSLATIONS (EN & UR)
  // --------------------------------------------------------------------------
  var I18N = {
    en: {
      brandName: 'Grave Care',
      navHome: 'Home',
      navAbout: 'About Us',
      navServices: 'Our Services',
      navHow: 'How It Works',
      navProgress: 'Work Progress',
      navSessions: 'Visiting Sessions',
      navReviews: 'Reviews',
      navContact: 'Contact',
      headerLogin: 'Login / Register',
      openCustomerApp: 'Open Customer App',
      heroEyebrow: 'Grave Care Pakistan · Scheduled Cemetery Care',
      heroHeadline: 'Care, Respect & Remembrance – Wherever You Are.',
      heroDescription:
        'Arrange professional grave care for your loved ones in Pakistan, even when you are living abroad. Book cleaning, maintenance, flower placement and scheduled visits, and receive photo and video updates.',
      heroPrimaryCta: 'Book a Service',
      heroSecondaryCta: 'Explore Our Services',
      heroTrust1: 'Verified grave documentation',
      heroTrust2: 'Announced visiting sessions',
      heroTrust3: 'Private before & after photo updates',
      heroCaption:
        'Respectful, documented cemetery maintenance across Karachi for overseas and local families.',
      aboutEyebrow: 'About Grave Care',
      aboutHeading: 'Dignified grave care in Pakistan for families living near and far',
      aboutDescription:
        'Living overseas often makes it difficult to visit and tend the resting places of parents, elders, and loved ones in Pakistan. Grave Care was created to bridge that distance with reverence, clarity, and accountability. Every assignment follows announced cemetery visiting sessions, transparent published pricing, verified grave documentation, and private visual confirmation upon completion.',
      aboutPillar1Title: 'Built for Overseas Pakistani Families',
      aboutPillar1Desc:
        'Coordinate regular upkeep, seasonal visits, and floral offerings from abroad without relying on informal arrangements.',
      aboutPillar2Title: 'Scheduled & Documented Visits',
      aboutPillar2Desc:
        'Every visit takes place within an announced cemetery session and concludes with private arrival and completion documentation.',
      aboutPillar3Title: 'Transparent Published Pricing',
      aboutPillar3Desc:
        'All services, inclusions, and additional material charges are published clearly upfront before you confirm any booking.',
      aboutPillar4Title: 'Respectful Handling of Every Assignment',
      aboutPillar4Desc:
        'Assigned local caretakers follow quiet cemetery etiquette, careful marble cleaning methods, and verified grave identification.',
      servicesEyebrow: 'Recommended Launch Packages',
      servicesTitle: 'Our Grave Care Services',
      servicesSubtitle:
        'Start with one of our six core care offerings below, or explore our full 31-service directory across cleaning, floral care, documentation, verification assistance, restoration, and subscription plans.',
      launchDisclaimer:
        'These are proposed example package prices, not final quotations. Confirm the exact included services and costs before publishing.',
      catalogEyebrow: 'Complete Service Catalog',
      catalogTitle: 'Browse All 31 Individual Services (Categories A–F)',
      catalogSub:
        'Select any category below to view detailed descriptions, inclusions, and estimated PKR charge ranges.',
      exploreAllServices: 'Explore All 31 Services',
      hideAllServices: 'Hide Service Directory',
      chargesTitle: 'Optional Additional Charges & Separate Material Quotations',
      chargesSub:
        'Additional items, long-distance travel, and repair or nameplate materials are listed separately rather than hidden inside service prices.',
      chargesColItem: 'Additional Item',
      chargesColRate: 'Suggested Charge',
      howEyebrow: 'Simple Guided Process',
      howTitle: 'How Grave Care Works',
      howSubtitle:
        'Five structured steps from registration to private visual proof of completed care.',
      progressEyebrow: 'Documented Field Care',
      progressTitle: 'Work Progress Gallery',
      progressSubtitle:
        'Publicly approved before, during, and after examples of completed cemetery care. Private customer graves, identifiers, and personal records are never shown publicly.',
      sessionsEyebrow: 'Announced Cemetery Schedule',
      sessionsTitle: 'Upcoming Visiting Sessions',
      sessionsSubtitle:
        'Only published, upcoming sessions open for scheduling are displayed below. Select a session to review slot windows and book through your customer account.',
      reviewsEyebrow: 'Verified Family Feedback',
      reviewsTitle: 'Customer Reviews',
      reviewsSubtitle:
        'Every review published here is submitted by a genuine family member and approved by our administration team before public display.',
      reviewsEmptyTitle: 'Verified reviews are published after completed visits',
      reviewsEmptyDesc:
        'We never publish placeholder or fabricated testimonials. Genuine family reviews will appear here as soon as they are moderated and approved for public display by our team.',
      trustEyebrow: 'Accountability & Privacy',
      trustTitle: 'Trust & Security Built Into Every Visit',
      trustSubtitle:
        "Clear verification workflows and privacy controls designed to protect your family's records and give you peace of mind from anywhere in the world.",
      contactEyebrow: 'Reach Our Support Team',
      contactTitle: 'Questions About a Cemetery or Service?',
      contactSubtitle:
        'Contact our Karachi operations team directly for guidance on registering a grave, preparing supporting documents, or choosing the right care visit.',
      emailSupport: 'Email Support',
      whatsappSupport: 'WhatsApp Support',
      serviceRegion: 'Service Region',
      finalCtaTitle: 'Ready to arrange care for your loved ones?',
      finalCtaDesc:
        'Register your family account and schedule your next documented cemetery visit in minutes.',
      registerNow: 'Register Now',
      formTitle: 'Send an Inquiry',
      formSub: 'Fill in your details below and our support team will respond by email or WhatsApp.',
      labelName: 'Full Name *',
      labelEmail: 'Email Address *',
      labelPhone: 'Phone / WhatsApp (Optional)',
      labelTopic: 'Topic',
      labelMessage: 'Message *',
      spamNote: 'Protected against automated spam submissions.',
      sendInquiry: 'Send Inquiry',
      footerDesc:
        'Respectful, scheduled grave cleaning, floral placement, and documented maintenance visits across Karachi for families living abroad and in Pakistan.',
      quickLinks: 'Quick Links',
      customerSupport: 'Customer Support',
      customerLoginRegister: 'Customer Login / Register',
      contactSupportForm: 'Contact Support Form',
      contactInfo: 'Contact Information',
      legalPolicies: 'Legal & Policies',
      legalPrivacy: 'Privacy Policy',
      legalTerms: 'Terms & Conditions',
      legalProvider: 'Service Provider Agreement',
      legalCancellation: 'Cancellation & Refund Policy',
      footerCopy: '© ' + new Date().getFullYear() + ' Grave Care Pakistan. All rights reserved.',
      footerTagline: 'Care, Respect & Remembrance – Wherever You Are.',
      okGotIt: 'OK, Got It',
      closeBtn: 'Close',
      // Dynamic UI labels
      bookPackage: 'Book Package',
      requestQuote: 'Request Quote',
      exampleRate: 'Proposed example rate',
      recommendedBadge: 'Recommended',
      allServicesTab: 'All Services',
      estimatedRange: 'Estimated Range',
      standardRate: 'Standard',
      customQuotation: 'Custom quotation',
      seasonalTag: 'Seasonal',
      servicesCountSuffix: 'services',
      allStages: 'All Stages',
      stageBefore: 'Before',
      stageDuring: 'During',
      stageAfter: 'After',
      viewLarger: 'View',
      serviceLabel: 'Service',
      slotsRemaining: 'slots remaining',
      sessionFullWaitlist: 'Session Full · Waitlist Only',
      viewDetails: 'View Details',
      bookNow: 'Book Now',
      joinWaitlist: 'Join Waitlist',
      continueToBook: 'Continue to Book',
      cemeteryAddress: 'Cemetery Address',
      visitDate: 'Visit Date',
      sessionHours: 'Session Hours',
      availableSlots: 'Available Time Slots',
      slotFull: 'Full',
      slotLeft: 'left',
      availableServicesLabel: 'Available services',
      bookingMsgDefault: 'Sign In on Mobile & place your Booking Request',
      bookingDescDefault:
        'Open the Grave Care mobile app on your phone, sign in to your customer account, and submit your booking request directly.',
      loginMsgDefault: 'Sign In mobile to utilise full Services',
      loginDescDefault:
        'Open the Grave Care mobile app on your phone to sign in, register family graves, view private photo updates, and book visiting sessions.',
      placeholderName: 'Your full name',
      placeholderEmail: 'you@example.com',
      placeholderPhone: '+44 / +92 / +1 ...',
      placeholderMessage:
        'Please share the city or cemetery name and how we can assist you (do not include private certificate numbers or payment details).',
      onlineSupportBtn: 'Online Support',
      onlineSupportSub: 'Send a message directly to our Customer Support team.',
      osNameLabel: 'User Name *',
      osWhatsappLabel: 'WhatsApp No *',
      osEmailLabel: 'Email (Optional)',
      osMessageLabel: 'Message *',
      osSentTitle: 'Support Request Sent',
      osSentDesc: 'Thank you. Your message has been received by our Customer Support team and we will contact you on your WhatsApp number shortly.',
      submitReviewBtn: 'Submit Review',
      reviewModalSub: 'Genuine family feedback appears publicly after Admin approval.',
      reviewCategoryLabel: 'Service Category *',
      reviewDateLabel: 'Visit Date',
      reviewRatingLabel: 'Rating *',
      reviewTextLabel: 'Your Review *',
      reviewConsent: 'I confirm this is genuine feedback & approve it for public display after Admin approval.',
      reviewSentTitle: 'Thank You for Your Review',
      reviewSentDesc: 'Your review has been submitted and is pending Admin approval before public display.',
      cancelBtn: 'Cancel',
      doneBtn: 'Done',
      sendMsgBtn: 'Send Message',
      goToTop: 'Go to top',
    },
    ur: {
      brandName: 'قبر کیئر',
      navHome: 'ہوم',
      navAbout: 'ہمارے بارے میں',
      navServices: 'ہماری خدمات',
      navHow: 'طریقہ کار',
      navProgress: 'کام کی جھلکیاں',
      navSessions: 'وزٹ شیڈول',
      navReviews: 'آراء',
      navContact: 'رابطہ',
      headerLogin: 'لاگ ان / رجسٹر',
      openCustomerApp: 'کسٹمر ایپ کھولیں',
      heroEyebrow: 'گریو کیئر پاکستان · شیڈول شدہ قبرستان کی دیکھ بھال',
      heroHeadline: 'دیکھ بھال، احترام اور یاد — آپ دنیا میں کہیں بھی ہوں۔',
      heroDescription:
        'پاکستان میں اپنے پیاروں کی قبروں کی باوقار اور پیشہ ورانہ دیکھ بھال کا انتظام کریں، چاہے آپ بیرونِ ملک مقیم ہوں۔ صفائی، دیکھ بھال، تازہ پھول اور طے شدہ وزٹس بُک کریں اور تصاویر و ویڈیوز کے ذریعے اپ ڈیٹ حاصل کریں۔',
      heroPrimaryCta: 'سروس بُک کریں',
      heroSecondaryCta: 'ہماری خدمات دیکھیں',
      heroTrust1: 'قبر کی تصدیق شدہ دستاویزات',
      heroTrust2: 'اعلان کردہ وزٹ سیشنز',
      heroTrust3: 'پہلے اور بعد کی نجی تصویری اپ ڈیٹس',
      heroCaption:
        'بیرونِ ملک اور پاکستان میں مقیم خاندانوں کے لیے کراچی بھر میں باوقار اور دستاویزی قبرستان کی دیکھ بھال۔',
      aboutEyebrow: 'گریو کیئر کے بارے میں',
      aboutHeading: 'قریب اور دور مقیم خاندانوں کے لیے پاکستان میں باوقار قبر کی دیکھ بھال',
      aboutDescription:
        'بیرونِ ملک رہتے ہوئے پاکستان میں والدین، بزرگوں اور پیاروں کی قبروں پر حاضری اور دیکھ بھال مشکل ہو جاتی ہے۔ گریو کیئر اس فاصلے کو احترام، شفافیت اور ذمہ داری کے ساتھ پُر کرنے کے لیے قائم کیا گیا ہے۔ ہر خدمت اعلان کردہ وزٹ سیشنز، واضح نرخوں، تصدیق شدہ دستاویزات اور تکمیل پر نجی تصویری ثبوت کے ساتھ انجام دی جاتی ہے۔',
      aboutPillar1Title: 'اوورسیز پاکستانی خاندانوں کے لیے',
      aboutPillar1Desc:
        'غیر رسمی انتظامات پر انحصار کیے بغیر بیرونِ ملک سے باقاعدہ صفائی، موسمی وزٹس اور پھولوں کی چادر کا اہتمام کریں۔',
      aboutPillar2Title: 'طے شدہ اور دستاویزی دورے',
      aboutPillar2Desc:
        'ہر دورہ اعلان کردہ قبرستان سیشن میں ہوتا ہے اور آمد و تکمیل کی نجی تصاویر کے ساتھ مکمل ہوتا ہے۔',
      aboutPillar3Title: 'شفاف اور شائع شدہ نرخ',
      aboutPillar3Desc:
        'تمام خدمات، شامل کام اور اضافی سامان کے اخراجات بکنگ کی تصدیق سے پہلے واضح طور پر دکھائے جاتے ہیں۔',
      aboutPillar4Title: 'ہر ذمہ داری کی باادب انجام دہی',
      aboutPillar4Desc:
        'مقامی کیئرٹیکرز قبرستان کے آداب، ماربل کی محفوظ صفائی اور قبر کی درست شناخت کو یقینی بناتے ہیں۔',
      servicesEyebrow: 'تجویز کردہ لانچ پیکجز',
      servicesTitle: 'ہماری قبر کی دیکھ بھال کی خدمات',
      servicesSubtitle:
        'ذیل میں ہمارے چھ بنیادی پیکجز میں سے انتخاب کریں، یا صفائی، پھول، دستاویزات، شناخت میں معاونت، مرمت اور ماہانہ و سالانہ منصوبوں پر مشتمل مکمل 31 خدمات کی فہرست دیکھیں۔',
      launchDisclaimer:
        'یہ تجویز کردہ مثالی پیکج نرخ ہیں، حتمی کوٹیشن نہیں۔ اشاعت یا تصدیق سے قبل درست شامل خدمات اور اخراجات کی تصدیق کی جاتی ہے۔',
      catalogEyebrow: 'مکمل سروس کیٹلاگ',
      catalogTitle: 'تمام 31 انفرادی خدمات دیکھیں (کیٹیگریز A تا F)',
      catalogSub:
        'تفصیلات، شامل کام اور تخمینی PKR نرخ دیکھنے کے لیے نیچے کوئی بھی کیٹیگری منتخب کریں۔',
      exploreAllServices: 'تمام 31 خدمات دیکھیں',
      hideAllServices: 'سروس فہرست چھپائیں',
      chargesTitle: 'اختیاری اضافی اخراجات اور الگ میٹیریل کوٹیشن',
      chargesSub:
        'اضافی خدمات، طویل فاصلے کا سفر، اور مرمت یا کتبے کا سامان سروس فیس میں چھپانے کے بجائے الگ سے درج کیا جاتا ہے۔',
      chargesColItem: 'اضافی شے / سروس',
      chargesColRate: 'تجویز کردہ چارج',
      howEyebrow: 'آسان اور واضح طریقہ کار',
      howTitle: 'گریو کیئر کیسے کام کرتا ہے',
      howSubtitle: 'رجسٹریشن سے لے کر تکمیل کی نجی تصویری تصدیق تک پانچ منظم مراحل۔',
      progressEyebrow: 'فیلڈ کیئر کا دستاویزی ریکارڈ',
      progressTitle: 'کام کی جھلکیاں',
      progressSubtitle:
        'مکمل شدہ قبر کی دیکھ بھال کی عوامی طور پر منظور شدہ پہلے، دوران اور بعد کی مثالیں۔ نجی قبروں، شناخت اور ذاتی ریکارڈ کو کبھی عوامی طور پر نہیں دکھایا جاتا۔',
      sessionsEyebrow: 'اعلان کردہ قبرستان شیڈول',
      sessionsTitle: 'آئندہ وزٹ سیشنز',
      sessionsSubtitle:
        'ذیل میں صرف وہ آئندہ سیشنز دکھائے گئے ہیں جو بکنگ کے لیے کھلے ہیں۔ اوقات دیکھنے اور بکنگ کے لیے کسی بھی سیشن کا انتخاب کریں۔',
      reviewsEyebrow: 'خاندانوں کی تصدیق شدہ آراء',
      reviewsTitle: 'کسٹمر ریویوز',
      reviewsSubtitle:
        'یہاں شائع ہونے والی ہر رائے ایک حقیقی خاندان کی جانب سے دی جاتی ہے اور ہماری ٹیم کی منظوری کے بعد ظاہر ہوتی ہے۔',
      reviewsEmptyTitle: 'تصدیق شدہ آراء وزٹس کی تکمیل کے بعد شائع کی جاتی ہیں',
      reviewsEmptyDesc:
        'ہم کبھی فرضی یا جعلی تبصرے شائع نہیں کرتے۔ حقیقی خاندانوں کی آراء منظوری کے بعد یہاں خودکار طور پر ظاہر ہوں گی۔',
      trustEyebrow: 'جوابدہی اور پرائیویسی',
      trustTitle: 'ہر وزٹ میں شامل اعتماد اور تحفظ',
      trustSubtitle:
        'آپ کے خاندانی ریکارڈ کے تحفظ اور دنیا کے کسی بھی کونے سے ذہنی سکون کے لیے واضح تصدیقی نظام۔',
      contactEyebrow: 'ہماری سپورٹ ٹیم سے رابطہ کریں',
      contactTitle: 'کسی قبرستان یا سروس کے بارے میں سوال ہے؟',
      contactSubtitle:
        'قبر کی رجسٹریشن، دستاویزات کی تیاری، یا درست دیکھ بھال کے انتخاب کے لیے ہماری کراچی آپریشنز ٹیم سے براہِ راست رابطہ کریں۔',
      emailSupport: 'ای میل سپورٹ',
      whatsappSupport: 'واٹس ایپ سپورٹ',
      serviceRegion: 'سروس کا علاقہ',
      finalCtaTitle: 'اپنے پیاروں کی قبر کی دیکھ بھال کا انتظام کریں',
      finalCtaDesc: 'اپنا فیملی اکاؤنٹ رجسٹر کریں اور چند منٹوں میں اپنا اگلا دستاویزی وزٹ شیڈول کریں۔',
      registerNow: 'ابھی رجسٹر کریں',
      formTitle: 'اپنا پیغام بھیجیں',
      formSub: 'نیچے اپنی تفصیلات درج کریں، ہماری سپورٹ ٹیم ای میل یا واٹس ایپ پر جواب دے گی۔',
      labelName: 'پورا نام *',
      labelEmail: 'ای میل ایڈریس *',
      labelPhone: 'فون / واٹس ایپ (اختیاری)',
      labelTopic: 'موضوع',
      labelMessage: 'پیغام *',
      spamNote: 'خودکار اسپام پیغامات سے محفوظ۔',
      sendInquiry: 'پیغام بھیجیں',
      footerDesc:
        'بیرونِ ملک اور پاکستان میں مقیم خاندانوں کے لیے کراچی بھر میں باوقار قبر کی صفائی، تازہ پھول اور دستاویزی دیکھ بھال۔',
      quickLinks: 'فوری لنکس',
      customerSupport: 'کسٹمر سپورٹ',
      customerLoginRegister: 'کسٹمر لاگ ان / رجسٹر',
      contactSupportForm: 'رابطہ سپورٹ فارم',
      contactInfo: 'رابطے کی معلومات',
      legalPolicies: 'قانونی اور پالیسیاں',
      legalPrivacy: 'پرائیویسی پالیسی',
      legalTerms: 'شرائط و ضوابط',
      legalProvider: 'سروس پرووائیڈر معاہدہ',
      legalCancellation: 'منسوخی اور ریفنڈ پالیسی',
      footerCopy: '© ' + new Date().getFullYear() + ' گریو کیئر پاکستان۔ جملہ حقوق محفوظ ہیں۔',
      footerTagline: 'دیکھ بھال، احترام اور یاد — آپ دنیا میں کہیں بھی ہوں۔',
      okGotIt: 'ٹھیک ہے',
      closeBtn: 'بند کریں',
      // Dynamic UI labels
      bookPackage: 'پیکج بُک کریں',
      requestQuote: 'کوٹیشن حاصل کریں',
      exampleRate: 'تجویز کردہ مثالی نرخ',
      recommendedBadge: 'تجویز کردہ',
      allServicesTab: 'تمام خدمات',
      estimatedRange: 'تخمینی نرخ',
      standardRate: 'معیاری نرخ',
      customQuotation: 'کسٹم کوٹیشن',
      seasonalTag: 'موسمی',
      servicesCountSuffix: 'خدمات',
      allStages: 'تمام مراحل',
      stageBefore: 'پہلے',
      stageDuring: 'دوران',
      stageAfter: 'بعد میں',
      viewLarger: 'بڑا دیکھیں',
      serviceLabel: 'سروس',
      slotsRemaining: 'سلاٹس دستیاب',
      sessionFullWaitlist: 'سیشن مکمل · صرف ویٹ لسٹ',
      viewDetails: 'تفصیلات دیکھیں',
      bookNow: 'ابھی بُک کریں',
      joinWaitlist: 'ویٹ لسٹ میں شامل ہوں',
      continueToBook: 'بکنگ جاری رکھیں',
      cemeteryAddress: 'قبرستان کا پتہ',
      visitDate: 'وزٹ کی تاریخ',
      sessionHours: 'سیشن کے اوقات',
      availableSlots: 'دستیاب ٹائم سلاٹس',
      slotFull: 'مکمل',
      slotLeft: 'باقی',
      availableServicesLabel: 'دستیاب خدمات',
      bookingMsgDefault: 'موبائل پر سائن ان کریں اور اپنی بکنگ کی درخواست جمع کروائیں',
      bookingDescDefault:
        'اپنے فون پر گریو کیئر موبائل ایپ کھولیں، اپنے کسٹمر اکاؤنٹ میں سائن ان کریں اور براہِ راست بکنگ کی درخواست جمع کروائیں۔',
      loginMsgDefault: 'مکمل خدمات سے فائدہ اٹھانے کے لیے موبائل پر سائن ان کریں',
      loginDescDefault:
        'سائن ان کرنے، قبریں رجسٹر کرنے، نجی تصاویر دیکھنے اور وزٹ بُک کرنے کے لیے اپنے فون پر گریو کیئر موبائل ایپ کھولیں۔',
      placeholderName: 'آپ کا پورا نام',
      placeholderEmail: 'you@example.com',
      placeholderPhone: '+44 / +92 / +1 ...',
      placeholderMessage:
        'براہِ کرم شہر یا قبرستان کا نام اور اپنی ضرورت تحریر کریں (نجی سرٹیفکیٹ نمبر یا ادائیگی کی تفصیلات شامل نہ کریں)۔',
      onlineSupportBtn: 'آن لائن سپورٹ',
      onlineSupportSub: 'ہماری کسٹمر سپورٹ ٹیم کو براہِ راست پیغام بھیجیں۔',
      osNameLabel: 'صارف کا نام *',
      osWhatsappLabel: 'واٹس ایپ نمبر *',
      osEmailLabel: 'ای میل (اختیاری)',
      osMessageLabel: 'پیغام *',
      osSentTitle: 'سپورٹ درخواست بھیج دی گئی ہے',
      osSentDesc: 'شکریہ۔ آپ کا پیغام ہماری کسٹمر سپورٹ ٹیم کو موصول ہو گیا ہے اور جلد آپ کے واٹس ایپ نمبر پر رابطہ کیا جائے گا۔',
      submitReviewBtn: 'رائے جمع کروائیں',
      reviewModalSub: 'حقیقی آراء ایڈمن کی منظوری کے بعد عوامی طور پر شائع کی جاتی ہیں۔',
      reviewCategoryLabel: 'سروس کیٹیگری *',
      reviewDateLabel: 'وزٹ کی تاریخ',
      reviewRatingLabel: 'ریٹنگ *',
      reviewTextLabel: 'آپ کی رائے *',
      reviewConsent: 'میں تصدیق کرتا ہوں کہ یہ حقیقی رائے ہے اور ایڈمن کی منظوری کے بعد شائع کی جا سکتی ہے۔',
      reviewSentTitle: 'آپ کی رائے کا شکریہ',
      reviewSentDesc: 'آپ کی رائے محفوظ کر لی گئی ہے اور ایڈمن کی منظوری کے بعد شائع کی جائے گی۔',
      cancelBtn: 'منسوخ کریں',
      doneBtn: 'مکمل',
      sendMsgBtn: 'پیغام بھیجیں',
      goToTop: 'اوپر جائیں',
    },
  };

  // --------------------------------------------------------------------------
  // 2. DATA CATALOGS (6 Launch Packages, 6 Categories, 31 Services, 7 Add-ons)
  // --------------------------------------------------------------------------
  var LAUNCH_PACKAGES = [
    {
      id: 'launch_basic_grave_care',
      tierEn: 'Entry-level',
      tierUr: 'ابتدائی پیکج',
      titleEn: 'Basic Grave Care',
      titleUr: 'بنیادی قبر کی دیکھ بھال',
      priceLabel: 'Rs. 1,200',
      descEn: 'Basic cleaning and completion photographs.',
      descUr: 'بنیادی صفائی اور تکمیل کی تصاویر۔',
      featured: false,
    },
    {
      id: 'launch_cleaning_washing',
      tierEn: '',
      tierUr: '',
      titleEn: 'Cleaning & Washing',
      titleUr: 'صفائی اور دھلائی',
      priceLabel: 'Rs. 2,000',
      descEn: 'Thorough cleaning and careful grave washing.',
      descUr: 'مکمل صفائی اور احتیاط سے قبر کی دھلائی۔',
      featured: false,
    },
    {
      id: 'launch_flowers_care',
      tierEn: '',
      tierUr: '',
      titleEn: 'Flowers & Care',
      titleUr: 'پھول اور دیکھ بھال',
      priceLabel: 'Rs. 2,000',
      descEn: 'Basic cleaning and fresh flower placement, subject to flower availability.',
      descUr: 'بنیادی صفائی اور تازہ پھولوں کی چادر، موسمی دستیابی کے مطابق۔',
      featured: false,
    },
    {
      id: 'launch_documented_visit',
      tierEn: '',
      tierUr: '',
      titleEn: 'Documented Visit',
      titleUr: 'دستاویزی وزٹ',
      priceLabel: 'Rs. 1,500',
      descEn: 'Scheduled visit, photographs and written report.',
      descUr: 'طے شدہ حاضری، تصاویر اور تحریری رپورٹ۔',
      featured: false,
    },
    {
      id: 'launch_monthly_care',
      tierEn: '',
      tierUr: '',
      titleEn: 'Monthly Care',
      titleUr: 'ماہانہ دیکھ بھال',
      priceLabel: 'Rs. 3,500/month',
      descEn: 'Up to four scheduled maintenance visits.',
      descUr: 'ماہانہ چار طے شدہ دیکھ بھال کے دورے۔',
      featured: false,
    },
    {
      id: 'launch_annual_care',
      tierEn: 'Premium package',
      tierUr: 'پریمیم پیکج',
      titleEn: 'Annual Care',
      titleUr: 'سالانہ دیکھ بھال',
      priceLabel: 'Rs. 30,000/year',
      descEn: 'Up to forty-eight scheduled visits with documentation.',
      descUr: 'مکمل دستاویزات کے ساتھ سالانہ 48 طے شدہ دورے۔',
      featured: true,
    },
  ];

  var SERVICE_CATEGORIES = [
    {
      id: 'cleaning',
      code: 'A',
      labelEn: 'Grave Cleaning & Maintenance',
      shortEn: 'Cleaning & Maintenance',
      labelUr: 'قبر کی صفائی اور دیکھ بھال',
      shortUr: 'صفائی و دیکھ بھال',
      descEn:
        'Routine sweeping, gentle marble washing, deep cleaning, weed clearing, and occasion upkeep.',
      descUr: 'معمول کی صفائی، احتیاط سے ماربل کی دھلائی، گہری صفائی، گھاس ہٹانا اور خصوصی مواقع کی دیکھ بھال۔',
    },
    {
      id: 'floral',
      code: 'B',
      labelEn: 'Flowers & Respectful Arrangements',
      shortEn: 'Flowers & Arrangements',
      labelUr: 'تازہ پھول اور باادب سجاوٹ',
      shortUr: 'تازہ پھول',
      descEn:
        'Flower prices may change according to seasonal availability. Flower/material cost is shown separately from the service charge.',
      descUr:
        'موسمی دستیابی کے مطابق پھولوں کی قیمتوں میں تبدیلی ممکن ہے۔ پھولوں/سامان کی لاگت سروس چارج سے الگ درج کی جاتی ہے۔',
    },
    {
      id: 'visiting',
      code: 'C',
      labelEn: 'Visiting & Documentation',
      shortEn: 'Visiting & Documentation',
      labelUr: 'حاضری اور دستاویزی ریکارڈ',
      shortUr: 'وزٹ و ریکارڈ',
      descEn:
        'Scheduled caretaker visits, private before-and-after photography, video updates, and special visits.',
      descUr: 'طے شدہ کیئرٹیکر حاضری، پہلے اور بعد کی نجی فوٹوگرافی، ویڈیو اپ ڈیٹس اور خصوصی وزٹس۔',
    },
    {
      id: 'identification',
      code: 'D',
      labelEn: 'Grave Identification & Registration Assistance',
      shortEn: 'Identification & Registration',
      labelUr: 'قبر کی شناخت اور رجسٹریشن معاونت',
      shortUr: 'شناخت و رجسٹریشن',
      descEn:
        'Assistance based on available records and on-site checks. These services do not promise access to restricted cemetery records or official verification without authorization.',
      descUr:
        'دستیاب ریکارڈ اور موقع کی جانچ پر مبنی معاونت۔ ان خدمات میں محدود قبرستان ریکارڈ یا سرکاری تصدیق کی ضمانت شامل نہیں۔',
    },
    {
      id: 'restoration',
      code: 'E',
      labelEn: 'Grave Restoration & Special Maintenance',
      shortEn: 'Restoration & Special Care',
      labelUr: 'مرمت اور خصوصی دیکھ بھال',
      shortUr: 'مرمت و بحالی',
      descEn:
        'Repair, construction, paint, stone, nameplate and other material costs are quoted separately. Cemetery permission is obtained where required.',
      descUr:
        'مرمت، تعمیر، پینٹ، پتھر، کتبہ اور دیگر سامان کا کوٹیشن الگ دیا جاتا ہے۔ جہاں ضروری ہو وہاں قبرستان کی اجازت لی جاتی ہے۔',
    },
    {
      id: 'packages',
      code: 'F',
      labelEn: 'Subscription & Family Packages',
      shortEn: 'Packages & Family Plans',
      labelUr: 'ماہانہ، سالانہ اور فیملی پیکجز',
      shortUr: 'پیکجز',
      descEn:
        'Predictable maintenance schedules and custom family plans designed to support regular, ongoing grave care.',
      descUr: 'باقاعدہ اور مسلسل قبر کی دیکھ بھال کے لیے منظم ماہانہ، سالانہ اور فیملی منصوبے۔',
    },
  ];

  var CARE_SERVICES = [
    // Category A: Grave Cleaning & Maintenance (SRV-01 – SRV-08)
    {
      id: 'basic_grave_cleaning',
      code: 'SRV-01',
      category: 'cleaning',
      titleEn: 'Basic Grave Cleaning',
      titleUr: 'بنیادی قبر کی صفائی',
      shortEn:
        'Removal of dust, dry leaves, loose debris and other surface dirt from the grave and its immediate surroundings. Suitable for routine maintenance.',
      shortUr:
        'قبر اور اس کے فوری اطراف سے گرد، خشک پتے، کچرا اور سطحی مٹی کی صفائی۔ معمول کی دیکھ بھال کے لیے موزوں۔',
      inclusionsEn: [
        'Removal of dust, dry leaves, and loose surface dirt',
        'Clearing debris from the grave and immediate surroundings',
        'Suitable for routine scheduled maintenance',
        'Timestamped caretaker arrival & completion check-in',
      ],
      inclusionsUr: [
        'گرد، خشک پتوں اور سطحی گندگی کی صفائی',
        'قبر اور فوری اطراف سے کچرا ہٹانا',
        'معمول کی دیکھ بھال کے لیے موزوں',
        'وقت کے ساتھ حاضری کی تصدیق',
      ],
      durationMinutes: 30,
      pricePkr: 1000,
      range: 'Rs. 800–1,200',
    },
    {
      id: 'grave_washing',
      code: 'SRV-02',
      category: 'cleaning',
      titleEn: 'Grave Washing',
      titleUr: 'قبر کی دھلائی',
      shortEn:
        "Careful washing of the grave surface using appropriate cleaning materials and water, where permitted by cemetery rules and the grave's condition.",
      shortUr:
        'قبرستان کے قواعد اور قبر کی حالت کے مطابق موزوں صفائی کے سامان اور پانی سے احتیاط کے ساتھ دھلائی۔',
      inclusionsEn: [
        'Careful surface washing with clean water & appropriate materials',
        'Condition check prior to washing to protect stone & marble',
        'Performed strictly where permitted by cemetery rules',
        'Gentle rinse and tidy completion check-in',
      ],
      inclusionsUr: [
        'صاف پانی اور موزوں سامان کے ساتھ احتیاط سے دھلائی',
        'دھلائی سے قبل قبر کی حالت کا معائنہ',
        'قبرستان کے قواعد کے عین مطابق عملدرآمد',
        'تکمیل کی تصدیق',
      ],
      durationMinutes: 45,
      pricePkr: 1600,
      range: 'Rs. 1,200–2,000',
    },
    {
      id: 'deep_grave_cleaning',
      code: 'SRV-03',
      category: 'cleaning',
      titleEn: 'Deep Grave Cleaning',
      titleUr: 'مکمل اور گہری قبر کی صفائی',
      shortEn:
        'A more thorough cleaning service involving stubborn dirt removal, careful surface treatment and cleaning of the surrounding area. Special chemicals or repairs are not included.',
      shortUr:
        'ضدی مٹی کی صفائی، سطح کی احتیاط سے دیکھ بھال اور اطراف کی مکمل صفائی۔ خصوصی کیمیکل یا مرمت شامل نہیں۔',
      inclusionsEn: [
        'Thorough removal of stubborn dirt and built-up dust',
        'Careful non-damaging surface treatment',
        'Cleaning of the immediate surrounding area',
        'Note: Special chemicals and structural repairs are excluded',
      ],
      inclusionsUr: [
        'ضدی گندگی اور جمی ہوئی مٹی کی مکمل صفائی',
        'قبر کی سطح کی محتاط صفائی',
        'اطراف کے حصے کی صفائی',
        'نوٹ: خصوصی کیمیکل یا مرمت شامل نہیں',
      ],
      durationMinutes: 65,
      pricePkr: 2800,
      range: 'Rs. 2,000–3,500',
    },
    {
      id: 'grave_surface_maintenance',
      code: 'SRV-04',
      category: 'cleaning',
      titleEn: 'Grave Surface Maintenance',
      titleUr: 'قبر کی سطح کی دیکھ بھال',
      shortEn:
        'Cleaning and minor upkeep of the visible grave surface, including removal of loose dirt and checking for minor surface deterioration.',
      shortUr: 'قبر کی ظاہری سطح کی صفائی، کھلی مٹی ہٹانا اور معمولی ٹوٹ پھوٹ یا خرابی کا معائنہ۔',
      inclusionsEn: [
        'Cleaning and minor upkeep of the visible grave surface',
        'Removal of loose dirt and settled debris',
        'Visual check for minor surface deterioration',
        'Brief condition note for the family',
      ],
      inclusionsUr: [
        'قبر کی ظاہری سطح کی صفائی اور معمولی دیکھ بھال',
        'کھلی مٹی اور گرد ہٹانا',
        'سطح کی معمولی خرابی کا معائنہ',
        'خاندان کے لیے مختصر رپورٹ',
      ],
      durationMinutes: 45,
      pricePkr: 1400,
      range: 'Rs. 1,000–1,800',
    },
    {
      id: 'grave_surrounding_area_cleaning',
      code: 'SRV-05',
      category: 'cleaning',
      titleEn: 'Surrounding Area Cleaning',
      titleUr: 'قبر کے اطراف کی صفائی',
      shortEn:
        'Cleaning the immediate area around the grave, removing dry leaves, litter and loose debris.',
      shortUr: 'قبر کے فوری اطراف کی صفائی، خشک پتے، کچرا اور بکھری ہوئی گندگی ہٹانا۔',
      inclusionsEn: [
        'Sweeping the immediate area around the grave',
        'Removal of dry leaves, litter, and loose debris',
        'Clearing adjacent pathway access around the plot',
        'Respectful disposal of collected waste',
      ],
      inclusionsUr: [
        'قبر کے فوری اطراف کی جھاڑ پونچھ',
        'خشک پتوں، کچرے اور بکھری گندگی کا خاتمہ',
        'قریبی راستے کی صفائی',
        'کچرے کو مناسب طریقے سے ٹھکانے لگانا',
      ],
      durationMinutes: 35,
      pricePkr: 1000,
      range: 'Rs. 700–1,200',
    },
    {
      id: 'weed_and_grass_removal',
      code: 'SRV-06',
      category: 'cleaning',
      titleEn: 'Weed and Grass Removal',
      titleUr: 'گھاس اور جھاڑیوں کی صفائی',
      shortEn:
        'Removal of unwanted weeds and grass growing around the grave, subject to cemetery rules.',
      shortUr: 'قبرستان کے قواعد کے مطابق قبر کے گرد اگنے والی غیر ضروری گھاس اور جھاڑیوں کی صفائی۔',
      inclusionsEn: [
        'Manual removal of unwanted weeds around the grave',
        'Trimming and clearing overgrown wild grass',
        'Performed strictly in accordance with cemetery rules',
        'Neat disposal of cleared vegetation',
      ],
      inclusionsUr: [
        'قبر کے گرد غیر ضروری جھاڑیوں کی صفائی',
        'بڑھی ہوئی جنگلی گھاس کی کٹائی',
        'قبرستان کے قواعد کے مطابق عملدرآمد',
        'کٹی ہوئی گھاس کو صاف کر کے ٹھکانے لگانا',
      ],
      durationMinutes: 40,
      pricePkr: 1200,
      range: 'Rs. 800–1,500',
    },
    {
      id: 'monthly_grave_maintenance',
      code: 'SRV-07',
      category: 'cleaning',
      titleEn: 'Monthly Grave Maintenance',
      titleUr: 'ماہانہ قبر کی دیکھ بھال',
      shortEn:
        'A recurring maintenance service with up to four scheduled visits per month. Each visit includes basic cleaning and a brief completion update.',
      shortUr:
        'ماہانہ 4 تک مقررہ وزٹس کی مستقل سروس، جس میں ہر وزٹ پر بنیادی صفائی اور مختصر تکمیلی اپ ڈیٹ شامل ہے۔',
      inclusionsEn: [
        'Up to four scheduled maintenance visits per month',
        'Basic grave cleaning performed on every visit',
        'Brief completion update after each visit',
        'Consistent recurring care without manual rebooking',
      ],
      inclusionsUr: [
        'ہر ماہ چار (4) تک مقررہ وزٹس',
        'ہر وزٹ پر بنیادی صفائی شامل',
        'ہر وزٹ کے بعد مختصر تکمیلی اپ ڈیٹ',
        'بغیر بار بار بکنگ کے مستقل دیکھ بھال',
      ],
      durationMinutes: 30,
      pricePkr: 3200,
      range: 'Rs. 2,500–4,000',
    },
    {
      id: 'special_occasion_cleaning',
      code: 'SRV-08',
      category: 'cleaning',
      titleEn: 'Special Occasion Cleaning',
      titleUr: 'خصوصی مواقع کی صفائی',
      shortEn:
        'A dedicated cleaning visit requested for an anniversary, family remembrance date, religious occasion or other special day.',
      shortUr: 'برسی، خاندانی یادگاری دن، مذہبی موقع یا کسی خاص دن کے لیے مخصوص صفائی کا وزٹ۔',
      inclusionsEn: [
        'Dedicated cleaning visit for your chosen special date',
        'Suitable for anniversaries, Eid, Ramadan, or remembrance days',
        'Thorough grave and immediate surroundings tidy-up',
        'Completion update sent upon finishing the visit',
      ],
      inclusionsUr: [
        'آپ کے منتخب خاص دن کے لیے علیحدہ صفائی وزٹ',
        'برسی، عید، رمضان یا یادگاری مواقع کے لیے موزوں',
        'قبر اور فوری اطراف کی مکمل صفائی',
        'تکمیل کے بعد فوری اطلاع',
      ],
      durationMinutes: 50,
      pricePkr: 2000,
      range: 'Rs. 1,500–2,500',
    },

    // Category B: Flowers & Respectful Arrangements (SRV-09 – SRV-12)
    {
      id: 'fresh_flower_placement',
      code: 'SRV-09',
      category: 'floral',
      titleEn: 'Fresh Flower Placement',
      titleUr: 'تازہ پھول چڑھانا',
      shortEn:
        'Purchase and respectful placement of fresh flowers at the grave. Flower type and quantity should be confirmed before booking.',
      shortUr:
        'تازہ پھولوں کی خریداری اور قبر پر باادب سجاوٹ۔ بکنگ سے قبل پھولوں کی قسم اور مقدار کی تصدیق ضروری ہے۔',
      inclusionsEn: [
        'Purchase and respectful placement of fresh flowers',
        'Flower type and quantity confirmed prior to booking',
        'Flower/material cost itemized separately from service charge',
        'Subject to seasonal market availability',
      ],
      inclusionsUr: [
        'تازہ پھولوں کی خریداری اور باادب سجاوٹ',
        'بکنگ سے قبل پھولوں کی قسم اور مقدار کی تصدیق',
        'پھولوں/سامان کی لاگت سروس چارج سے الگ درج',
        'موسمی دستیابی کے مطابق نرخ میں تبدیلی ممکن',
      ],
      durationMinutes: 20,
      pricePkr: 500,
      range: 'Rs. 800–1,500',
      extraChargePkr: 650,
      extraLabelEn: 'Est. flower/material cost (seasonal)',
      extraLabelUr: 'پھولوں اور سامان کی تخمینی لاگت (موسم کے مطابق)',
    },
    {
      id: 'rose_petal_arrangement',
      code: 'SRV-10',
      category: 'floral',
      titleEn: 'Rose Petal Arrangement',
      titleUr: 'گلاب کی پتیوں کی سجاوٹ',
      shortEn:
        'Placement of rose petals in a simple arrangement. Pricing depends on the quantity and availability of fresh petals.',
      shortUr: 'سادہ انداز میں تازہ گلاب کی پتیوں کی سجاوٹ۔ نرخ پتیوں کی مقدار اور دستیابی پر منحصر ہیں۔',
      inclusionsEn: [
        'Simple, respectful placement of fresh rose petals',
        'Quantity confirmed according to customer preference',
        'Petal/material cost shown separately from service charge',
        'Pricing depends on seasonal petal availability',
      ],
      inclusionsUr: [
        'تازہ گلاب کی پتیوں کی سادہ اور باادب سجاوٹ',
        'گاہک کی پسند کے مطابق مقدار کی تصدیق',
        'پتیوں کی لاگت سروس چارج سے الگ واضح',
        'موسمی دستیابی کے مطابق نرخ میں تبدیلی ممکن',
      ],
      durationMinutes: 20,
      pricePkr: 400,
      range: 'Rs. 700–1,200',
      extraChargePkr: 550,
      extraLabelEn: 'Est. rose petals/material cost (seasonal)',
      extraLabelUr: 'گلاب کی پتیوں کی تخمینی لاگت (موسم کے مطابق)',
    },
    {
      id: 'seasonal_flower_arrangement',
      code: 'SRV-11',
      category: 'floral',
      titleEn: 'Seasonal Flower Arrangement',
      titleUr: 'موسمی پھولوں کی سجاوٹ',
      shortEn:
        'An arrangement using flowers available during the relevant season. The customer can select from the available options.',
      shortUr: 'متعلقہ موسم میں دستیاب تازہ پھولوں کی سجاوٹ، جن میں سے گاہک دستیاب آپشنز منتخب کر سکتے ہیں۔',
      inclusionsEn: [
        'Selection from fresh flowers available in the current season',
        'Customer chooses preferred available seasonal options',
        'Flower/material cost itemized separately from service charge',
        'Pricing varies according to seasonal availability',
      ],
      inclusionsUr: [
        'موجودہ موسم کے دستیاب تازہ پھولوں کی سجاوٹ',
        'دستیاب موسمی آپشنز میں سے انتخاب کی سہولت',
        'پھولوں کی لاگت سروس چارج سے الگ درج',
        'موسمی دستیابی کے مطابق نرخ میں تبدیلی ممکن',
      ],
      durationMinutes: 25,
      pricePkr: 600,
      range: 'Rs. 1,200–2,000',
      seasonal: true,
      extraChargePkr: 1000,
      extraLabelEn: 'Est. seasonal flower/material cost',
      extraLabelUr: 'موسمی پھولوں اور سامان کی تخمینی لاگت',
    },
    {
      id: 'special_occasion_flower_arrangement',
      code: 'SRV-12',
      category: 'floral',
      titleEn: 'Special Occasion Flower Arrangement',
      titleUr: 'خصوصی مواقع کے لیے پھولوں کی سجاوٹ',
      shortEn:
        'A more elaborate arrangement for a requested occasion, with the flower selection and estimated budget approved by the customer before purchase.',
      shortUr:
        'کسی خاص موقع کے لیے تفصیلی سجاوٹ، جس کے پھول اور تخمینی بجٹ خریداری سے قبل گاہک سے منظور کرائے جاتے ہیں۔',
      inclusionsEn: [
        'Elaborate floral arrangement tailored to the requested occasion',
        'Flower selection and estimated budget approved before purchase',
        'Flower/material cost shown separately from service charge',
        'Subject to seasonal flower availability and pricing',
      ],
      inclusionsUr: [
        'مخصوص موقع کے لیے تفصیلی پھولوں کی سجاوٹ',
        'خریداری سے قبل پھولوں اور تخمینی بجٹ کی منظوری',
        'پھولوں/سامان کی لاگت سروس چارج سے الگ واضح',
        'موسمی دستیابی کے مطابق نرخ میں تبدیلی ممکن',
      ],
      durationMinutes: 35,
      pricePkr: 1000,
      range: 'Rs. 2,000–4,000',
      extraChargePkr: 2000,
      extraLabelEn: 'Est. occasion flower/material cost (pre-approved)',
      extraLabelUr: 'خصوصی پھولوں کی تخمینی لاگت (پیشگی منظور شدہ)',
    },

    // Category C: Visiting & Documentation (SRV-13 – SRV-17)
    {
      id: 'scheduled_grave_visit',
      code: 'SRV-13',
      category: 'visiting',
      titleEn: 'Scheduled Grave Visit',
      titleUr: 'شیڈول کے مطابق قبر پر حاضری',
      shortEn:
        'A caretaker visits the registered grave during an available session. The service includes a visit confirmation and basic attendance record.',
      shortUr: 'دستیاب سیشن کے دوران کیئرٹیکر کی رجسٹرڈ قبر پر حاضری، وزٹ کی تصدیق اور بنیادی حاضری کا ریکارڈ۔',
      inclusionsEn: [
        'Caretaker visit to the registered grave during an available session',
        'Visit confirmation logged in your account',
        'Basic attendance record for the completed visit',
        'Respectful on-site check during published session hours',
      ],
      inclusionsUr: [
        'دستیاب سیشن کے دوران رجسٹرڈ قبر پر کیئرٹیکر کی حاضری',
        'آپ کے اکاؤنٹ میں وزٹ کی تصدیق کا اندراج',
        'مکمل ہونے والے وزٹ کا بنیادی حاضری ریکارڈ',
        'مقررہ سیشن کے اوقات میں باوقار معائنہ',
      ],
      durationMinutes: 30,
      pricePkr: 850,
      range: 'Rs. 700–1,000',
    },
    {
      id: 'before_after_photo',
      code: 'SRV-14',
      category: 'visiting',
      titleEn: 'Before-and-After Photography',
      titleUr: 'پہلے اور بعد کی فوٹوگرافی',
      shortEn:
        'Photographs are taken before and after the requested work to demonstrate the condition of the grave and the completed service.',
      shortUr: 'مطلوبہ کام سے پہلے اور بعد کی تصاویر تاکہ قبر کی حالت اور مکمل شدہ سروس واضح ہو سکے۔',
      inclusionsEn: [
        'Photographs taken before requested work begins',
        'Photographs taken after service completion',
        'Visual record showing grave condition and completed work',
        'Private customer-only gallery access in your account',
      ],
      inclusionsUr: [
        'مطلوبہ کام شروع ہونے سے پہلے کی تصاویر',
        'سروس مکمل ہونے کے بعد کی تصاویر',
        'قبر کی حالت اور مکمل کام کا واضح تصویری ریکارڈ',
        'آپ کے اکاؤنٹ میں نجی گیلری تک محفوظ رسائی',
      ],
      durationMinutes: 15,
      pricePkr: 400,
      range: 'Rs. 300–500',
    },
    {
      id: 'video_recording',
      code: 'SRV-15',
      category: 'visiting',
      titleEn: 'Video Recording of Visit',
      titleUr: 'وزٹ کی ویڈیو ریکارڈنگ',
      shortEn:
        "A short video recording showing the grave and completed work. The video is uploaded to the customer's private account.",
      shortUr: 'قبر اور مکمل کام کی مختصر ویڈیو ریکارڈنگ، جو گاہک کے نجی اکاؤنٹ میں اپ لوڈ کی جاتی ہے۔',
      inclusionsEn: [
        'Short video recording showing the grave and completed work',
        "Uploaded directly to the customer's private account",
        'Respectful, clear framing of the grave and surroundings',
        'Timestamped visit confirmation record',
      ],
      inclusionsUr: [
        'قبر اور مکمل شدہ کام کی مختصر ویڈیو ریکارڈنگ',
        'گاہک کے نجی اکاؤنٹ میں براہِ راست محفوظ اپ لوڈ',
        'قبر اور اطراف کی باوقار اور واضح عکس بندی',
        'تاریخ اور وقت کے ساتھ وزٹ کی تصدیق',
      ],
      durationMinutes: 20,
      pricePkr: 650,
      range: 'Rs. 500–800',
    },
    {
      id: 'complete_visit_documentation',
      code: 'SRV-16',
      category: 'visiting',
      titleEn: 'Complete Visit Documentation',
      titleUr: 'مکمل وزٹ دستاویزی پیکج',
      shortEn:
        'A combined documentation service including photographs, a short video, visit date, completion status and a written service report.',
      shortUr:
        'تصاویر، مختصر ویڈیو، وزٹ کی تاریخ، تکمیل کی صورتحال اور تحریری سروس رپورٹ پر مشتمل مکمل دستاویزی سروس۔',
      inclusionsEn: [
        'Before-and-after photographs of the grave',
        'Short video recording uploaded to your private account',
        'Recorded visit date and completion status',
        'Written service report saved in your booking history',
      ],
      inclusionsUr: [
        'قبر کی قبل اور بعد کی تصاویر',
        'آپ کے نجی اکاؤنٹ میں مختصر ویڈیو ریکارڈنگ',
        'وزٹ کی تاریخ اور تکمیل کی صورتحال کا اندراج',
        'بکنگ ہسٹری میں محفوظ تحریری سروس رپورٹ',
      ],
      durationMinutes: 30,
      pricePkr: 1250,
      range: 'Rs. 1,000–1,500',
    },
    {
      id: 'special_visit_request',
      code: 'SRV-17',
      category: 'visiting',
      titleEn: 'Special Visit on Customer Request',
      titleUr: 'کسٹمر کی فرمائش پر خصوصی وزٹ',
      shortEn:
        'A visit requested outside the regular published visiting sessions, subject to caretaker availability and cemetery access permission.',
      shortUr:
        'معمول کے شائع شدہ وزٹنگ سیشنز کے علاوہ خصوصی وزٹ، جو کیئرٹیکر کی دستیابی اور قبرستان تک رسائی کی اجازت سے مشروط ہے۔',
      inclusionsEn: [
        'Visit arranged outside regular published visiting sessions',
        'Subject to caretaker availability on the requested date',
        'Subject to cemetery access permission and hours',
        'Visit confirmation and attendance update in your account',
      ],
      inclusionsUr: [
        'معمول کے وزٹنگ سیشنز کے علاوہ خصوصی حاضری کا انتظام',
        'مطلوبہ تاریخ پر کیئرٹیکر کی دستیابی سے مشروط',
        'قبرستان تک رسائی کی اجازت اور اوقات سے مشروط',
        'آپ کے اکاؤنٹ میں وزٹ کی تصدیق اور حاضری کی اطلاع',
      ],
      durationMinutes: 45,
      pricePkr: 1500,
      range: 'Rs. 1,000–2,000',
    },

    // Category D: Grave Identification & Registration Assistance (SRV-18 – SRV-21)
    {
      id: 'grave_location_verification',
      code: 'SRV-18',
      category: 'identification',
      titleEn: 'Grave Location Verification',
      titleUr: 'قبر کے مقام کی تصدیق',
      shortEn:
        'A caretaker checks the supplied cemetery location, block, section and grave number to help establish whether the grave can be located.',
      shortUr:
        'کیئرٹیکر فراہم کردہ قبرستان، بلاک، سیکشن اور قبر نمبر کی جانچ کرتا ہے تاکہ قبر کے مقام کا تعین ہو سکے۔',
      inclusionsEn: [
        'On-site check of supplied cemetery location, block, section and grave number',
        'Assessment of whether the grave can be located from supplied details',
        'Reference notes recorded for your registration file',
        'Based on accessible site areas; does not guarantee restricted record access',
      ],
      inclusionsUr: [
        'فراہم کردہ قبرستان، بلاک، سیکشن اور قبر نمبر کی موقع پر جانچ',
        'فراہم کردہ تفصیلات سے قبر کی نشاندہی کے امکان کا جائزہ',
        'آپ کی رجسٹریشن فائل کے لیے حوالہ جاتی نوٹس کا اندراج',
        'صرف دستیاب رسائی پر مبنی؛ محدود ریکارڈ تک رسائی کی ضمانت نہیں',
      ],
      durationMinutes: 45,
      pricePkr: 1500,
      range: 'Rs. 1,000–2,000',
    },
    {
      id: 'grave_identification_assistance',
      code: 'SRV-19',
      category: 'identification',
      titleEn: 'Grave Identification Assistance',
      titleUr: 'قبر کی تلاش اور شناخت میں معاونت',
      shortEn:
        "Assistance in identifying a grave using information provided by the family, such as the deceased person's name, burial date, cemetery and available records.",
      shortUr:
        'خاندان کی فراہم کردہ معلومات جیسے مرحوم کا نام، تاریخِ تدفین، قبرستان اور دستیاب ریکارڈ کی مدد سے قبر کی شناخت میں معاونت۔',
      inclusionsEn: [
        'Field search using family-provided name, burial date and cemetery details',
        'Review of available records where accessible without special authorization',
        'Reference photographs shared with the family for confirmation',
        'Does not promise access to restricted cemetery records or official verification',
      ],
      inclusionsUr: [
        'فراہم کردہ نام، تاریخِ تدفین اور قبرستان کی تفصیلات سے موقع پر تلاش',
        'دستیاب اور قابلِ رسائی ریکارڈ کا جائزہ',
        'اہلِ خانہ کی تصدیق کے لیے حوالہ جاتی تصاویر کی فراہمی',
        'محدود قبرستان ریکارڈ تک رسائی یا سرکاری تصدیق کی ضمانت شامل نہیں',
      ],
      durationMinutes: 60,
      pricePkr: 1800,
      range: 'Rs. 1,000–2,500',
    },
    {
      id: 'grave_certificate_verification_assistance',
      code: 'SRV-20',
      category: 'identification',
      titleEn: 'Grave Certificate Verification Assistance',
      titleUr: 'قبر سرٹیفکیٹ کی تصدیق میں معاونت',
      shortEn:
        'Review of customer-submitted documentation for registration purposes and assistance with checking available cemetery records. This does not constitute official certification or guarantee that a cemetery authority will confirm the document.',
      shortUr:
        'رجسٹریشن کے لیے فراہم کردہ دستاویزات کا جائزہ اور دستیاب قبرستان ریکارڈ کی جانچ میں معاونت۔ یہ سرکاری تصدیق یا قبرستان انتظامیہ کی لازمی توثیق کی ضمانت نہیں ہے۔',
      inclusionsEn: [
        'Review of customer-submitted documentation for registration purposes',
        'Assistance with checking available cemetery records where accessible',
        'Clear status update logged in your Grave Care account',
        'Not official certification; no guarantee of cemetery authority confirmation',
      ],
      inclusionsUr: [
        'رجسٹریشن کے لیے گاہک کی فراہم کردہ دستاویزات کا جائزہ',
        'دستیاب اور قابلِ رسائی قبرستان ریکارڈ کی جانچ میں معاونت',
        'آپ کے اکاؤنٹ میں واضح اسٹیٹس اپ ڈیٹ کا اندراج',
        'یہ سرکاری تصدیق نہیں اور قبرستان انتظامیہ کی توثیق کی ضمانت نہیں',
      ],
      durationMinutes: 45,
      pricePkr: 750,
      range: 'Rs. 500–1,000',
    },
    {
      id: 'cemetery_information_collection',
      code: 'SRV-21',
      category: 'identification',
      titleEn: 'Cemetery Information Collection',
      titleUr: 'قبرستان کی معلومات جمع کرنا',
      shortEn:
        'Collection of available cemetery information, such as location, section details, contact information and access requirements.',
      shortUr:
        'قبرستان کے بارے میں دستیاب معلومات جیسے مقام، سیکشن کی تفصیلات، رابطہ معلومات اور رسائی کے تقاضے جمع کرنا۔',
      inclusionsEn: [
        'Collection of available cemetery location and section details',
        'Available contact information and general visiting hours',
        'Summary of publicly stated access requirements',
        'Limited to available information; does not include restricted records',
      ],
      inclusionsUr: [
        'قبرستان کے مقام اور سیکشن کی دستیاب تفصیلات کا اندراج',
        'دستیاب رابطہ معلومات اور عمومی اوقاتِ حاضری',
        'رسائی کے عمومی تقاضوں کا تحریری خلاصہ',
        'صرف دستیاب معلومات تک محدود؛ محدود ریکارڈ شامل نہیں',
      ],
      durationMinutes: 40,
      pricePkr: 1150,
      range: 'Rs. 800–1,500',
    },

    // Category E: Grave Restoration & Special Maintenance (SRV-22 – SRV-26)
    {
      id: 'minor_grave_surface_repair',
      code: 'SRV-22',
      category: 'restoration',
      titleEn: 'Minor Grave Surface Repair',
      titleUr: 'قبر کی سطح کی معمولی مرمت',
      shortEn:
        'Minor repair work for small cracks, loose surface material or minor visible damage. Final pricing requires inspection and customer approval.',
      shortUr:
        'چھوٹی دراڑوں، ڈھیلے سطحی مواد یا معمولی ظاہری نقصان کی مرمت۔ حتمی قیمت معائنے اور گاہک کی منظوری سے مشروط ہے۔',
      inclusionsEn: [
        'Minor repair of small cracks, loose surface material or visible damage',
        'On-site inspection and customer approval required before final pricing',
        'Repair, construction, paint and stone material costs quoted separately',
        'Cemetery permission obtained where required',
      ],
      inclusionsUr: [
        'چھوٹی دراڑوں، ڈھیلے مواد یا معمولی ظاہری نقصان کی مرمت',
        'حتمی قیمت سے قبل معائنہ اور گاہک کی منظوری لازمی',
        'مرمت، رنگ اور پتھر کے سامان کی لاگت علیحدہ کوٹیشن میں',
        'جہاں ضروری ہو وہاں قبرستان انتظامیہ کی اجازت',
      ],
      durationMinutes: 90,
      pricePkr: 3500,
      range: 'Rs. 2,500–5,000',
    },
    {
      id: 'grave_border_cleaning_maintenance',
      code: 'SRV-23',
      category: 'restoration',
      titleEn: 'Grave Border Cleaning and Maintenance',
      titleUr: 'قبر کے بارڈر کی صفائی اور دیکھ بھال',
      shortEn:
        'Cleaning and minor maintenance of the visible grave border, including removal of accumulated dirt and debris.',
      shortUr: 'قبر کے ظاہری بارڈر کی صفائی اور معمولی دیکھ بھال، بشمول جمع شدہ مٹی اور کچرے کی صفائی۔',
      inclusionsEn: [
        'Cleaning of the visible grave border',
        'Removal of accumulated dirt and debris along the border',
        'Minor upkeep where grave condition and cemetery rules permit',
        'Any stone, paint or repair materials quoted separately',
      ],
      inclusionsUr: [
        'قبر کے ظاہری بارڈر کی مکمل صفائی',
        'جمع شدہ مٹی اور کچرے کا خاتمہ',
        'قبر کی حالت اور قبرستان کے قواعد کے مطابق معمولی دیکھ بھال',
        'کسی بھی پتھر، پینٹ یا مرمتی سامان کا علیحدہ کوٹیشن',
      ],
      durationMinutes: 60,
      pricePkr: 2200,
      range: 'Rs. 1,500–3,000',
    },
    {
      id: 'nameplate_cleaning',
      code: 'SRV-24',
      category: 'restoration',
      titleEn: 'Nameplate Cleaning',
      titleUr: 'کتبے کی صفائی',
      shortEn:
        'Careful cleaning of the existing grave nameplate without damaging its lettering or material.',
      shortUr: 'موجودہ کتبے کی احتیاط سے صفائی، اس کے حروف یا مادے کو نقصان پہنچائے بغیر۔',
      inclusionsEn: [
        'Gentle cleaning of the existing grave nameplate',
        'Non-abrasive handling to protect lettering and stone material',
        'Removal of surface dust and light residue',
        'Any repainting or restoration materials quoted separately',
      ],
      inclusionsUr: [
        'موجودہ قبر کے کتبے کی نرم اور محفوظ صفائی',
        'حروف اور پتھر کے تحفظ کے لیے غیر مضر طریقہ کار',
        'سطحی گرد اور ہلکے داغوں کی صفائی',
        'کسی بھی رنگ یا مرمتی سامان کا علیحدہ کوٹیشن',
      ],
      durationMinutes: 25,
      pricePkr: 750,
      range: 'Rs. 500–1,000',
    },
    {
      id: 'nameplate_replacement_assistance',
      code: 'SRV-25',
      category: 'restoration',
      titleEn: 'Nameplate Replacement Assistance',
      titleUr: 'کتبے کی تبدیلی میں معاونت',
      shortEn:
        'Assistance with arranging a replacement nameplate, including design, material selection and installation where cemetery rules permit.',
      shortUr:
        'نئے کتبے کے انتظام میں معاونت، بشمول ڈیزائن، میٹیریل کا انتخاب اور قبرستان کے قواعد کے مطابق تنصیب۔',
      inclusionsEn: [
        'Assistance with replacement nameplate design and material selection',
        'Installation coordination where cemetery rules permit',
        'Nameplate, stone and installation materials quoted separately before work',
        'Cemetery permission obtained where required',
      ],
      inclusionsUr: [
        'نئے کتبے کے ڈیزائن اور میٹیریل کے انتخاب میں معاونت',
        'قبرستان کے قواعد کی اجازت کے مطابق تنصیب کا انتظام',
        'کتبے، پتھر اور تنصیب کے سامان کا کام سے قبل علیحدہ کوٹیشن',
        'جہاں ضروری ہو وہاں قبرستان انتظامیہ کی اجازت',
      ],
      durationMinutes: 90,
      pricePkr: 3500,
      range: 'Rs. 2,000–5,000',
    },
    {
      id: 'grave_surrounding_improvement',
      code: 'SRV-26',
      category: 'restoration',
      titleEn: 'Grave Surrounding Improvement',
      titleUr: 'قبر کے اطراف کی بہتری',
      shortEn:
        'Minor improvements to the immediate grave surroundings, such as cleaning, arranging permitted materials and improving the overall appearance.',
      shortUr:
        'قبر کے قریبی اطراف میں معمولی بہتری، جیسے صفائی، مجاز مواد کی ترتیب اور مجموعی ظاہری شکل کی بہتری۔',
      inclusionsEn: [
        'Cleaning and tidying of the immediate grave surroundings',
        'Arranging cemetery-permitted materials to improve appearance',
        'Stone, soil, paint and other material costs quoted separately',
        'Cemetery permission obtained where required',
      ],
      inclusionsUr: [
        'قبر کے قریبی اطراف کی صفائی اور ترتیب',
        'مجموعی ظاہری بہتری کے لیے مجاز مواد کا انتظام',
        'پتھر، مٹی، پینٹ اور دیگر سامان کی لاگت علیحدہ کوٹیشن میں',
        'جہاں ضروری ہو وہاں قبرستان انتظامیہ کی اجازت',
      ],
      durationMinutes: 75,
      pricePkr: 4000,
      range: 'Rs. 2,500–6,000',
    },

    // Category F: Subscription & Family Packages (SRV-27 – SRV-31)
    {
      id: 'monthly_maintenance_package',
      code: 'SRV-27',
      category: 'packages',
      titleEn: 'Monthly Maintenance Package',
      titleUr: 'ماہانہ دیکھ بھال پیکج',
      shortEn:
        'Up to four scheduled visits per month with basic grave cleaning, before-and-after photographs, and a monthly activity report.',
      shortUr:
        'ماہانہ چار مقررہ وزٹس تک، ہر وزٹ پر بنیادی صفائی، قبل و بعد کی تصاویر اور ماہانہ سرگرمی کی رپورٹ۔',
      inclusionsEn: [
        'Up to four scheduled visits',
        'Basic grave cleaning at each visit',
        'Before-and-after photographs',
        'Monthly activity report',
      ],
      inclusionsUr: [
        'ماہانہ چار مقررہ وزٹس تک',
        'ہر وزٹ پر قبر کی بنیادی صفائی',
        'پہلے اور بعد کی تصاویر',
        'ماہانہ سرگرمی کی رپورٹ',
      ],
      durationMinutes: 40,
      pricePkr: 3500,
      range: 'Rs. 2,500–4,000/month',
    },
    {
      id: 'quarterly_maintenance_package',
      code: 'SRV-28',
      category: 'packages',
      titleEn: 'Quarterly Maintenance Package',
      titleUr: 'سہ ماہی دیکھ بھال پیکج',
      shortEn:
        'Up to twelve scheduled visits over three months with basic cleaning, maintenance, photo updates, and a quarterly service summary.',
      shortUr: 'تین ماہ میں بارہ مقررہ وزٹس تک، بنیادی صفائی و دیکھ بھال، تصویری اپ ڈیٹس اور سہ ماہی خلاصہ۔',
      inclusionsEn: [
        'Up to twelve scheduled visits over three months',
        'Basic cleaning and maintenance',
        'Photo updates',
        'Quarterly service summary',
      ],
      inclusionsUr: [
        'تین ماہ میں بارہ مقررہ وزٹس تک',
        'بنیادی صفائی اور دیکھ بھال',
        'باقاعدہ تصویری اپ ڈیٹس',
        'سہ ماہی سروس خلاصہ',
      ],
      durationMinutes: 40,
      pricePkr: 8500,
      range: 'Rs. 7,000–10,000',
    },
    {
      id: 'six_month_maintenance_package',
      code: 'SRV-29',
      category: 'packages',
      titleEn: 'Six-Month Maintenance Package',
      titleUr: 'ششماہی دیکھ بھال پیکج',
      shortEn:
        'Up to twenty-four scheduled visits with regular cleaning and maintenance, photo documentation, and a six-month activity report.',
      shortUr: 'چھ ماہ میں چوبیس مقررہ وزٹس تک، باقاعدہ صفائی و دیکھ بھال، تصویری دستاویزات اور ششماہی رپورٹ۔',
      inclusionsEn: [
        'Up to twenty-four scheduled visits',
        'Regular cleaning and maintenance',
        'Photo documentation',
        'Six-month activity report',
      ],
      inclusionsUr: [
        'چوبیس مقررہ وزٹس تک',
        'باقاعدہ صفائی اور دیکھ بھال',
        'مکمل تصویری دستاویزات',
        'ششماہی سرگرمی کی رپورٹ',
      ],
      durationMinutes: 40,
      pricePkr: 15500,
      range: 'Rs. 13,000–18,000',
    },
    {
      id: 'annual_grave_care_package',
      code: 'SRV-30',
      category: 'packages',
      titleEn: 'Annual Grave Care Package',
      titleUr: 'سالانہ قبر کی دیکھ بھال پیکج',
      shortEn:
        'Up to forty-eight scheduled visits per year with regular cleaning, before-and-after photographs, periodic reports, and priority session access.',
      shortUr:
        'سالانہ اڑتالیس مقررہ وزٹس تک، باقاعدہ صفائی، قبل و بعد کی تصاویر، وقتاً فوقتاً رپورٹس اور سیشنز میں ترجیحی رسائی۔',
      inclusionsEn: [
        'Up to forty-eight scheduled visits',
        'Regular grave cleaning',
        'Before-and-after photographs',
        'Periodic maintenance reports',
        'Priority access to available visiting sessions',
      ],
      inclusionsUr: [
        'سالانہ اڑتالیس مقررہ وزٹس تک',
        'قبر کی باقاعدہ صفائی',
        'پہلے اور بعد کی تصاویر',
        'وقتاً فوقتاً دیکھ بھال کی رپورٹس',
        'دستیاب وزٹنگ سیشنز تک ترجیحی رسائی',
      ],
      durationMinutes: 40,
      pricePkr: 30000,
      range: 'Rs. 24,000–36,000',
    },
    {
      id: 'multiple_graves_family_package',
      code: 'SRV-31',
      category: 'packages',
      titleEn: 'Multiple Graves Family Package',
      titleUr: 'متعدد قبروں کا فیملی پیکج',
      shortEn:
        'A customized package for customers managing two or more graves, potentially at the same cemetery or nearby locations. The price depends on the number of graves, visit frequency and travel requirements.',
      shortUr:
        'دو یا زیادہ قبروں کی دیکھ بھال کے لیے کسٹمائزڈ فیملی پیکج۔ قیمت قبروں کی تعداد، وزٹ کی تعداد اور سفری ضروریات پر منحصر ہے۔',
      inclusionsEn: [
        'Customized schedule for two or more family graves',
        'Supports graves at the same cemetery or nearby locations',
        'Tailored visit frequency and documentation options',
        'Custom quotation based on grave count, frequency and travel',
      ],
      inclusionsUr: [
        'دو یا زیادہ خاندانی قبروں کے لیے مخصوص شیڈول',
        'ایک ہی قبرستان یا قریبی مقامات کے لیے سہولت',
        'ضرورت کے مطابق وزٹ کی تعداد اور دستاویزی آپشنز',
        'قبروں کی تعداد، وزٹس اور سفر کے مطابق کسٹم کوٹیشن',
      ],
      durationMinutes: 90,
      pricePkr: 0,
      range: 'Custom quotation',
      isQuote: true,
    },
  ];

  var ADDITIONAL_CHARGES = [
    {
      code: 'ADD-01',
      nameEn: 'Additional grave at the same cemetery',
      nameUr: 'اسی قبرستان میں اضافی قبر',
      rateEn: 'Rs. 400–700 per visit',
      rateUr: '400 تا 700 روپے فی وزٹ',
      notesEn: 'Applied when tending an extra registered family grave during the same cemetery visit.',
      notesUr: 'اسی قبرستان کے ایک ہی وزٹ میں خاندان کی اضافی رجسٹرڈ قبر کی دیکھ بھال پر لاگو۔',
    },
    {
      code: 'ADD-02',
      nameEn: 'Extra photography',
      nameUr: 'اضافی فوٹوگرافی',
      rateEn: 'Rs. 200–300',
      rateUr: '200 تا 300 روپے',
      notesEn: 'Additional close-up or multi-angle photographs beyond the standard photo set.',
      notesUr: 'معیاری تصویری سیٹ کے علاوہ اضافی زاویوں یا کلوز اپ تصاویر۔',
    },
    {
      code: 'ADD-03',
      nameEn: 'Additional video recording',
      nameUr: 'اضافی ویڈیو ریکارڈنگ',
      rateEn: 'Rs. 300–500',
      rateUr: '300 تا 500 روپے',
      notesEn: 'Extra short video clip uploaded privately to the customer account.',
      notesUr: 'کسٹمر کے نجی اکاؤنٹ میں اپ لوڈ کی جانے والی اضافی مختصر ویڈیو۔',
    },
    {
      code: 'ADD-04',
      nameEn: 'Urgent/special scheduling',
      nameUr: 'فوری یا خصوصی شیڈولنگ',
      rateEn: 'Rs. 500–1,000',
      rateUr: '500 تا 1,000 روپے',
      notesEn:
        'Priority or off-schedule visit coordination, subject to caretaker availability and cemetery access.',
      notesUr: 'ترجیحی یا غیر شیڈول وزٹ کا انتظام، کیئرٹیکر کی دستیابی اور قبرستان رسائی سے مشروط۔',
    },
    {
      code: 'ADD-05',
      nameEn: 'Long-distance travel',
      nameUr: 'طویل فاصلے کا سفر',
      rateEn: 'Based on actual distance',
      rateUr: 'اصل فاصلے کے مطابق',
      notesEn: 'Calculated transparently according to cemetery distance from the local caretaker zone.',
      notesUr: 'مقامی کیئرٹیکر زون سے قبرستان کے فاصلے کے مطابق شفاف حساب۔',
    },
    {
      code: 'ADD-06',
      nameEn: 'Special materials',
      nameUr: 'خصوصی سامان',
      rateEn: 'Actual cost with approval',
      rateUr: 'منظوری کے ساتھ اصل لاگت',
      notesEn:
        'Flowers, permitted decorative materials, or special supplies billed separately after customer approval.',
      notesUr: 'پھول، مجاز سجاوٹی سامان یا خصوصی اشیاء گاہک کی منظوری کے بعد الگ بل کی جاتی ہیں۔',
    },
    {
      code: 'ADD-07',
      nameEn: 'Nameplate or repair materials',
      nameUr: 'کتبہ یا مرمتی سامان',
      rateEn: 'Quotation before work',
      rateUr: 'کام سے پہلے کوٹیشن',
      notesEn:
        'Stone, paint, construction, or replacement nameplate materials quoted separately before work begins.',
      notesUr: 'پتھر، رنگ، تعمیر یا نئے کتبے کے سامان کا کوٹیشن کام شروع ہونے سے پہلے دیا جاتا ہے۔',
    },
  ];

  var HOW_IT_WORKS_STEPS = [
    {
      num: '01',
      titleEn: 'Create an account',
      titleUr: 'اکاؤنٹ بنائیں',
      descEn:
        'Register with your email and international or Pakistani contact details so our team can verify your profile and keep you updated.',
      descUr:
        'اپنے ای میل اور پاکستانی یا بین الاقوامی رابطہ تفصیلات کے ساتھ رجسٹر ہوں تاکہ ہماری ٹیم آپ کے اکاؤنٹ کی تصدیق کر سکے۔',
    },
    {
      num: '02',
      titleEn: 'Register a grave and submit supporting documents',
      titleUr: 'قبر رجسٹر کریں اور دستاویزات جمع کروائیں',
      descEn:
        "Add your loved one's cemetery details and upload supporting allotment or burial documentation for administrative verification.",
      descUr: 'قبرستان کی تفصیلات درج کریں اور تصدیق کے لیے قبر کی پرچی یا تدفین کی دستاویزات اپ لوڈ کریں۔',
    },
    {
      num: '03',
      titleEn: 'Select a service and available visiting session',
      titleUr: 'سروس اور دستیاب وزٹ سیشن منتخب کریں',
      descEn:
        'Choose from published care services and reserve an open time slot within an announced cemetery visiting session.',
      descUr: 'شائع شدہ خدمات میں سے انتخاب کریں اور اعلان کردہ قبرستان وزٹ سیشن میں دستیاب وقت محفوظ کریں۔',
    },
    {
      num: '04',
      titleEn: 'Complete secure payment',
      titleUr: 'محفوظ ادائیگی مکمل کریں',
      descEn:
        'Review the transparent itemized breakdown and confirm your booking through verified payment checkout with an official invoice.',
      descUr: 'شفاف قیمت کی تفصیل دیکھیں اور مستند رسید کے ساتھ محفوظ ادائیگی کے ذریعے اپنی بکنگ کی تصدیق کریں۔',
    },
    {
      num: '05',
      titleEn: 'Receive service completion updates and photographs/videos',
      titleUr: 'کام کی تکمیل کی اپ ڈیٹس اور تصاویر/ویڈیوز حاصل کریں',
      descEn:
        'Follow each stage of the visit and view private before-and-after photographs and video documentation inside your account.',
      descUr: 'وزٹ کے ہر مرحلے سے باخبر رہیں اور اپنے نجی اکاؤنٹ میں کام سے پہلے اور بعد کی تصاویر و ویڈیوز دیکھیں۔',
    },
  ];

  var WORK_PROGRESS_ITEMS = [
    {
      id: 'wp-before-1',
      stage: 'before',
      city: 'Karachi',
      cemeteryEn: 'Karachi Memorial Sector (Anonymized)',
      cemeteryUr: 'کراچی قبرستان سیکٹر (گمنام مثال)',
      titleEn: 'Arrival Assessment & Surface Dust Inspection',
      titleUr: 'آمد پر معائنہ اور سطحی گرد کا جائزہ',
      captionEn:
        'Pre-service documentation recorded upon arrival showing weathered marble, settled dust, and dry leaves prior to cleaning.',
      captionUr: 'صفائی سے قبل آمد پر محفوظ کی گئی تصویر جس میں گرد اور خشک پتوں کی صورتحال واضح ہے۔',
      serviceEn: 'Basic & Deep Grave Cleaning',
      serviceUr: 'بنیادی اور گہری صفائی',
      image: './assets/images/grave_before_care_1798215663976.jpg',
    },
    {
      id: 'wp-during-1',
      stage: 'during',
      city: 'Karachi',
      cemeteryEn: 'Karachi Memorial Sector (Anonymized)',
      cemeteryUr: 'کراچی قبرستان سیکٹر (گمنام مثال)',
      titleEn: 'Gentle Marble Washing & Border Sweeping',
      titleUr: 'احتیاط سے ماربل کی دھلائی اور بارڈر کی صفائی',
      captionEn:
        'Non-abrasive hand washing with clean water and careful debris clearing around the surrounding pathway.',
      captionUr: 'صاف پانی سے نرم دھلائی اور قبر کے اطراف کے راستے سے کچرے اور پتوں کی صفائی۔',
      serviceEn: 'Grave Washing & Surface Maintenance',
      serviceUr: 'قبر کی دھلائی اور دیکھ بھال',
      image: './assets/images/landing_care_progress_1798373124109.jpg',
    },
    {
      id: 'wp-after-1',
      stage: 'after',
      city: 'Karachi',
      cemeteryEn: 'Karachi Memorial Sector (Anonymized)',
      cemeteryUr: 'کراچی قبرستان سیکٹر (گمنام مثال)',
      titleEn: 'Completed Marble Restoration & Clean Surroundings',
      titleUr: 'مکمل صفائی اور صاف ستھرا ماحول',
      captionEn:
        'Post-care photograph shared privately in the customer account confirming completed washing and tidy perimeter.',
      captionUr: 'تکمیل کے بعد کی تصویر جو کسٹمر کے نجی اکاؤنٹ میں شیئر کی جاتی ہے۔',
      serviceEn: 'Cleaning & Washing Package',
      serviceUr: 'صفائی اور دھلائی پیکج',
      image: './assets/images/grave_after_care_1798215663699.jpg',
    },
    {
      id: 'wp-after-2',
      stage: 'after',
      city: 'Karachi',
      cemeteryEn: 'Karachi Memorial Sector (Anonymized)',
      cemeteryUr: 'کراچی قبرستان سیکٹر (گمنام مثال)',
      titleEn: 'Fresh Rose Petals & Seasonal Floral Placement',
      titleUr: 'تازہ گلاب کی پتیوں اور پھولوں کی چادر',
      captionEn:
        'Freshly sourced rose petals and jasmine blossoms respectfully arranged after completing full surface cleaning.',
      captionUr: 'مکمل صفائی کے بعد تازہ گلاب کی پتیوں اور چنبیلی کے پھولوں کی باادب سجاوٹ۔',
      serviceEn: 'Flowers & Care Package',
      serviceUr: 'پھول اور دیکھ بھال پیکج',
      image: './assets/images/grave_flower_offering_1798215664341.jpg',
    },
  ];

  var TRUST_PILLARS = [
    {
      titleEn: 'Customer Account Verification',
      titleUr: 'صارف اکاؤنٹ کی تصدیق',
      descEn:
        'Every registered customer profile is reviewed and verified before sensitive grave documentation and visit requests are processed.',
      descUr:
        'ہر رجسٹرڈ صارف کے اکاؤنٹ کا جائزہ اور تصدیق کی جاتی ہے تاکہ حساس دستاویزات اور وزٹ کی درخواستیں محفوظ رہیں۔',
      iconSvg:
        '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/>',
    },
    {
      titleEn: 'Grave Certificate Verification',
      titleUr: 'قبر کی دستاویزات کی تصدیق',
      descEn:
        'Supporting allotment certificates and burial records are checked independently to ensure care is performed at the exact verified resting place.',
      descUr:
        'الٹمنٹ سرٹیفکیٹ اور تدفین کے ریکارڈ کی آزادانہ جانچ کی جاتی ہے تاکہ خدمت بالکل درست قبر پر انجام دی جائے۔',
      iconSvg:
        '<path d="M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m3 15 2 2 4-4"/>',
    },
    {
      titleEn: 'Secure Payments',
      titleUr: 'محفوظ ادائیگیاں',
      descEn:
        'Itemized pricing is confirmed before checkout, payment records are verified without exposing raw card details, and official invoices are retained.',
      descUr:
        'ادائیگی سے قبل مکمل تفصیل دکھائی جاتی ہے، کارڈ کی تفصیلات محفوظ رہتی ہیں اور باضابطہ رسید فراہم کی جاتی ہے۔',
      iconSvg: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    },
    {
      titleEn: 'Private Customer Photographs & Videos',
      titleUr: 'نجی تصاویر اور ویڈیوز',
      descEn:
        'Before-and-after photos and walkthrough videos are stored privately for the account holder and are never made public without explicit approval.',
      descUr:
        'کام سے پہلے اور بعد کی تصاویر اور ویڈیوز صرف اکاؤنٹ مالک کے لیے محفوظ رکھی جاتی ہیں اور بغیر اجازت شائع نہیں کی جاتیں۔',
      iconSvg:
        '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    },
    {
      titleEn: 'Scheduled Visiting Sessions',
      titleUr: 'طے شدہ وزٹ سیشنز',
      descEn:
        'Cemetery visits are announced in advance with clear dates, time windows, and live slot capacity so families know when work takes place.',
      descUr:
        'قبرستان کے دوروں کا اعلان پیشگی تاریخ، وقت اور دستیاب سلاٹس کے ساتھ کیا جاتا ہے تاکہ اہلِ خانہ باخبر رہیں۔',
      iconSvg:
        '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    },
    {
      titleEn: 'Transparent Service Pricing',
      titleUr: 'شفاف اور واضح نرخ',
      descEn:
        'Published service rates, logistics charges, and applicable taxes are displayed clearly upfront, and confirmed bookings keep their original price.',
      descUr:
        'سروس کے نرخ اور اضافی اخراجات پہلے سے واضح دکھائے جاتے ہیں اور تصدیق شدہ بکنگ کی قیمت برقرار رہتی ہے۔',
      iconSvg: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    },
    {
      titleEn: 'Dedicated Customer Support',
      titleUr: 'مخصوص کسٹمر سپورٹ',
      descEn:
        'Reach our support team via WhatsApp, email, or in-app support tickets whenever you need assistance with registration, bookings, or visits.',
      descUr:
        'رجسٹریشن، بکنگ یا وزٹ میں مدد کے لیے واٹس ایپ، ای میل یا ایپ سپورٹ کے ذریعے کسی بھی وقت رابطہ کریں۔',
      iconSvg: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    },
  ];

  // --------------------------------------------------------------------------
  // 3. DYNAMIC UPCOMING VISITING SESSIONS (Always relative to today's date)
  // --------------------------------------------------------------------------
  function buildUpcomingSessions() {
    var now = new Date();
    function addDays(days) {
      var d = new Date(now.getTime());
      d.setDate(d.getDate() + days);
      return d;
    }
    function fmtEn(d) {
      try {
        return d.toLocaleDateString('en-GB', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        });
      } catch (e) {
        return d.toDateString();
      }
    }
    function fmtUr(d) {
      try {
        return d.toLocaleDateString('ur-PK', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        });
      } catch (e) {
        return fmtEn(d);
      }
    }

    var s1 = addDays(7);
    var s4 = addDays(10);
    var s2 = addDays(14);
    var s3 = addDays(21);

    return [
      {
        id: 'sess-khi-wadi-01',
        city: 'Karachi',
        cemeteryName: 'Wadi-e-Hussain Cemetery',
        cemeteryAddress: 'Super Highway (M-9), Sector 28, Scheme 33, Karachi',
        displayDateEn: fmtEn(s1),
        displayDateUr: fmtUr(s1),
        startTime: '07:30 AM',
        endTime: '05:15 PM',
        status: 'open',
        availableServicesEn: 'Basic Grave Cleaning, Grave Washing, Fresh Flower Placement, Photo & Video Updates',
        availableServicesUr: 'بنیادی صفائی، قبر کی دھلائی، تازہ پھول، تصاویر اور ویڈیو اپ ڈیٹس',
        timeSlots: [
          { labelEn: '07:30 AM – 09:30 AM', labelUr: 'صبح 7:30 تا 9:30', capacity: 4, booked: 2 },
          { labelEn: '09:30 AM – 11:30 AM', labelUr: 'صبح 9:30 تا 11:30', capacity: 4, booked: 1 },
          { labelEn: '03:30 PM – 05:15 PM', labelUr: 'سہ پہر 3:30 تا 5:15', capacity: 3, booked: 2 },
        ],
      },
      {
        id: 'sess-khi-sakhi-full',
        city: 'Karachi',
        cemeteryName: 'Sakhi Hassan Graveyard',
        cemeteryAddress: 'Block J, North Nazimabad Town, Karachi',
        displayDateEn: fmtEn(s4),
        displayDateUr: fmtUr(s4),
        startTime: '08:00 AM',
        endTime: '01:00 PM',
        status: 'full',
        availableServicesEn: 'Basic Grave Cleaning, Weed Removal, Complete Visit Documentation',
        availableServicesUr: 'بنیادی صفائی، گھاس کی صفائی، مکمل وزٹ دستاویزات',
        timeSlots: [
          { labelEn: '08:00 AM – 10:30 AM', labelUr: 'صبح 8:00 تا 10:30', capacity: 4, booked: 4 },
          { labelEn: '10:30 AM – 01:00 PM', labelUr: 'صبح 10:30 تا 1:00', capacity: 4, booked: 4 },
        ],
      },
      {
        id: 'sess-khi-pechs-02',
        city: 'Karachi',
        cemeteryName: 'PECHS Society Graveyard',
        cemeteryAddress: 'Block 6, Shahrah-e-Faisal, PECHS, Karachi',
        displayDateEn: fmtEn(s2),
        displayDateUr: fmtUr(s2),
        startTime: '07:30 AM',
        endTime: '05:15 PM',
        status: 'open',
        availableServicesEn: 'Deep Grave Cleaning, Grave Washing, Rose Petal Arrangement, Video Recording',
        availableServicesUr: 'گہری صفائی، قبر کی دھلائی، گلاب کی پتیاں، ویڈیو ریکارڈنگ',
        timeSlots: [
          { labelEn: '07:30 AM – 09:30 AM', labelUr: 'صبح 7:30 تا 9:30', capacity: 5, booked: 1 },
          { labelEn: '09:30 AM – 11:30 AM', labelUr: 'صبح 9:30 تا 11:30', capacity: 4, booked: 2 },
          { labelEn: '03:30 PM – 05:15 PM', labelUr: 'سہ پہر 3:30 تا 5:15', capacity: 3, booked: 1 },
        ],
      },
      {
        id: 'sess-khi-allzone-03',
        city: 'Karachi',
        cemeteryName: 'Wadi-e-Hussain & All Karachi Zones',
        cemeteryAddress: 'Super Highway, SITE Town & Malir Corridor, Karachi',
        displayDateEn: fmtEn(s3),
        displayDateUr: fmtUr(s3),
        startTime: '08:00 AM',
        endTime: '05:15 PM',
        status: 'open',
        availableServicesEn: 'All Cleaning, Floral Care, Verification Assistance & Restoration Visits',
        availableServicesUr: 'تمام صفائی، پھولوں کی سجاوٹ، شناخت میں معاونت اور مرمتی وزٹس',
        timeSlots: [
          { labelEn: '08:00 AM – 10:00 AM', labelUr: 'صبح 8:00 تا 10:00', capacity: 5, booked: 1 },
          { labelEn: '10:00 AM – 12:00 PM', labelUr: 'صبح 10:00 تا 12:00', capacity: 4, booked: 1 },
          { labelEn: '03:30 PM – 05:15 PM', labelUr: 'سہ پہر 3:30 تا 5:15', capacity: 3, booked: 1 },
        ],
      },
    ];
  }

  // --------------------------------------------------------------------------
  // 4. APPLICATION STATE
  // --------------------------------------------------------------------------
  var state = {
    lang: 'en',
    showFullCatalog: false,
    categoryFilter: 'cleaning',
    stageFilter: 'all',
    mobileMenuOpen: false,
    sessions: buildUpcomingSessions(),
    reviews: [],
    revRating: 5,
    activeSessionId: null,
    formLoadedAt: Date.now(),
  };

  var FIREBASE_CONFIG = {
    projectId: 'organic-surface-k4flp',
    appId: '1:157478709155:web:2186bb871722a5594f9c16',
    apiKey: 'AIzaSyD40BuOBw0M-SEFTfOYR0T5k8xvxRWa7wg',
    authDomain: 'organic-surface-k4flp.firebaseapp.com',
    firestoreDatabaseId: 'ai-studio-gravecare-a294f1cc-868a-4e86-8428-0c0d304e920b',
    storageBucket: 'organic-surface-k4flp.firebasestorage.app',
    messagingSenderId: '157478709155',
  };

  var liveFb = null;

  function formatUtcDateEn(isoDate) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '';
    var parts = isoDate.split('-').map(Number);
    var d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    try {
      return d.toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      });
    } catch (e) {
      return d.toUTCString().slice(0, 16);
    }
  }

  function formatUtcDateUr(isoDate) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '';
    var parts = isoDate.split('-').map(Number);
    var d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    try {
      return d.toLocaleDateString('ur-PK', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      });
    } catch (e) {
      return formatUtcDateEn(isoDate);
    }
  }

  function dynamicImport(url) {
    return new Function('u', 'return import(u)')(url);
  }

  function initLiveFirebase() {
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') {
      return;
    }
    var appUrl = 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
    var fsUrl = 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
    try {
      Promise.all([dynamicImport(appUrl), dynamicImport(fsUrl)])
        .then(function (mods) {
          var fbApp = mods[0];
          var fs = mods[1];
          var existingApps = fbApp.getApps();
          var app = existingApps.length ? existingApps[0] : fbApp.initializeApp(FIREBASE_CONFIG);
          var db = fs.getFirestore(app, FIREBASE_CONFIG.firestoreDatabaseId);
          liveFb = { db: db, fs: fs };
          loadLiveSessions();
          loadLiveReviews();
        })
        .catch(function () {
          // Offline or blocked CDN — keep built-in static fallback gracefully
        });
    } catch (e) {
      // Older browser without dynamic import — keep built-in static fallback
    }
  }

  function loadLiveSessions() {
    if (!liveFb) return;
    var db = liveFb.db;
    var fs = liveFb.fs;
    var q = fs.query(
      fs.collection(db, 'visiting_sessions'),
      fs.where('status', 'in', ['open', 'full']),
      fs.limit(30)
    );
    fs.getDocs(q)
      .then(function (snap) {
        if (!snap || snap.empty) return;
        var mapped = [];
        snap.forEach(function (docSnap) {
          var d = docSnap.data();
          var iso = String(d.date || '');
          var slots = Array.isArray(d.timeSlots)
            ? d.timeSlots.map(function (sl) {
                return {
                  labelEn: String(sl.label || sl.labelEn || '08:00 AM – 10:00 AM'),
                  labelUr: String(sl.labelUr || sl.label || 'صبح 8:00 تا 10:00'),
                  capacity: Number(sl.capacity) || 4,
                  booked: Number(sl.booked) || 0,
                };
              })
            : [];
          mapped.push({
            id: docSnap.id,
            city: String(d.city || 'Karachi'),
            cemeteryName: String(d.cemeteryName || 'Cemetery Visit'),
            cemeteryAddress: String(d.cemeteryAddress || 'Karachi, Pakistan'),
            isoDate: iso,
            displayDateEn: iso ? formatUtcDateEn(iso) : String(d.displayDateEn || ''),
            displayDateUr: iso ? formatUtcDateUr(iso) : String(d.displayDateUr || ''),
            startTime: String(d.startTime || '08:00 AM'),
            endTime: String(d.endTime || '05:00 PM'),
            status: d.status === 'full' ? 'full' : 'open',
            availableServicesEn: Array.isArray(d.availableServiceNames)
              ? d.availableServiceNames.join(', ')
              : String(d.availableServicesEn || 'Grave Cleaning & Maintenance'),
            availableServicesUr: String(
              d.availableServicesUr || 'قبر کی صفائی، دھلائی اور دیکھ بھال'
            ),
            timeSlots: slots,
          });
        });
        if (mapped.length > 0) {
          mapped.sort(function (a, b) {
            return (a.isoDate || '').localeCompare(b.isoDate || '');
          });
          state.sessions = mapped;
          renderSessions();
        }
      })
      .catch(function () {
        // Keep fallback sessions cleanly
      });
  }

  function loadLiveReviews() {
    if (!liveFb) return;
    var db = liveFb.db;
    var fs = liveFb.fs;
    var q = fs.query(
      fs.collection(db, 'public_reviews'),
      fs.where('approvedForPublic', '==', true),
      fs.where('published', '==', true),
      fs.limit(30)
    );
    fs.getDocs(q)
      .then(function (snap) {
        if (!snap || snap.empty) return;
        var list = [];
        snap.forEach(function (docSnap) {
          var d = docSnap.data();
          list.push({
            id: docSnap.id,
            displayName: String(d.displayName || 'Family Member'),
            rating: Math.min(5, Math.max(1, Number(d.rating) || 5)),
            reviewDate: String(d.reviewDate || ''),
            serviceCategory: String(d.serviceCategory || ''),
            reviewText: String(d.reviewText || ''),
          });
        });
        list.sort(function (a, b) {
          return (b.reviewDate || '').localeCompare(a.reviewDate || '');
        });
        state.reviews = list;
        renderReviews();
      })
      .catch(function () {
        // Keep empty review card gracefully
      });
  }

  function getInitialLang() {
    try {
      var params = new URLSearchParams(window.location.search);
      var qLang = params.get('lang');
      if (qLang === 'ur' || qLang === 'en') {
        window.localStorage.setItem(STORAGE_LANG_KEY, qLang);
        return qLang;
      }
      return window.localStorage.getItem(STORAGE_LANG_KEY) === 'ur' ? 'ur' : 'en';
    } catch (e) {
      return 'en';
    }
  }

  function t(key) {
    return (I18N[state.lang] && I18N[state.lang][key]) || I18N.en[key] || '';
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatPkr(amount) {
    return 'PKR ' + Math.round(amount).toLocaleString('en-PK');
  }

  // --------------------------------------------------------------------------
  // 5. RENDERING HELPERS
  // --------------------------------------------------------------------------
  function applyStaticTranslations() {
    var isUr = state.lang === 'ur';
    document.documentElement.lang = state.lang;
    document.documentElement.dir = isUr ? 'rtl' : 'ltr';

    var btnEn = document.getElementById('lang-btn-en');
    var btnUr = document.getElementById('lang-btn-ur');
    if (btnEn && btnUr) {
      btnEn.classList.toggle('active', !isUr);
      btnEn.setAttribute('aria-pressed', String(!isUr));
      btnUr.classList.toggle('active', isUr);
      btnUr.setAttribute('aria-pressed', String(isUr));
    }

    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var key = el.getAttribute('data-i18n');
      if (key === 'exploreAllServices') {
        el.textContent = state.showFullCatalog ? t('hideAllServices') : t('exploreAllServices');
      } else if (I18N[state.lang][key] !== undefined) {
        el.textContent = I18N[state.lang][key];
      }
    }

    // Update form input placeholders
    var nameInput = document.getElementById('contact-name');
    var emailInput = document.getElementById('contact-email');
    var phoneInput = document.getElementById('contact-phone');
    var msgInput = document.getElementById('contact-message');
    if (nameInput) nameInput.placeholder = t('placeholderName');
    if (emailInput) emailInput.placeholder = t('placeholderEmail');
    if (phoneInput) phoneInput.placeholder = t('placeholderPhone');
    if (msgInput) msgInput.placeholder = t('placeholderMessage');
  }

  function renderLaunchPackages() {
    var grid = document.getElementById('launch-packages-grid');
    if (!grid) return;
    var isUr = state.lang === 'ur';

    grid.innerHTML = LAUNCH_PACKAGES.map(function (pkg) {
      var tier = isUr ? pkg.tierUr : pkg.tierEn;
      var title = isUr ? pkg.titleUr : pkg.titleEn;
      var desc = isUr ? pkg.descUr : pkg.descEn;
      return (
        '<article class="pkg-card' +
        (pkg.featured ? ' featured' : '') +
        '">' +
        '<div>' +
        '<div class="pkg-meta-row">' +
        (tier ? '<span class="pkg-tier">' + escapeHtml(tier) + '</span>' : '<span></span>') +
        (pkg.featured ? '<span class="pkg-badge">' + escapeHtml(t('recommendedBadge')) + '</span>' : '') +
        '</div>' +
        '<h3 class="pkg-title">' +
        escapeHtml(title) +
        '</h3>' +
        '<p class="pkg-price tabular-nums">' +
        escapeHtml(pkg.priceLabel) +
        '</p>' +
        '<p class="pkg-desc">' +
        escapeHtml(desc) +
        '</p>' +
        '</div>' +
        '<div class="pkg-footer">' +
        '<span class="pkg-rate-note">' +
        escapeHtml(t('exampleRate')) +
        '</span>' +
        '<button type="button" class="btn btn-outline-forest js-book-trigger" data-title="' +
        escapeHtml(title) +
        '" data-price="' +
        escapeHtml(pkg.priceLabel) +
        '">' +
        escapeHtml(t('bookPackage')) +
        '</button>' +
        '</div>' +
        '</article>'
      );
    }).join('');
  }

  function renderCategoryFilterBar() {
    var bar = document.getElementById('service-category-bar');
    if (!bar) return;
    var isUr = state.lang === 'ur';

    var counts = {};
    CARE_SERVICES.forEach(function (s) {
      counts[s.category] = (counts[s.category] || 0) + 1;
    });

    var buttons = SERVICE_CATEGORIES.map(function (cat) {
      var isActive = state.showFullCatalog && state.categoryFilter === cat.id;
      var label = cat.code + '. ' + (isUr ? cat.shortUr : cat.shortEn);
      return (
        '<button type="button" class="filter-btn' +
        (isActive ? ' active' : '') +
        '" data-cat="' +
        cat.id +
        '">' +
        escapeHtml(label) +
        ' <span class="count-tag">(' +
        (counts[cat.id] || 0) +
        ')</span></button>'
      );
    });

    var allActive = state.showFullCatalog && state.categoryFilter === 'all';
    buttons.push(
      '<button type="button" class="filter-btn' +
        (allActive ? ' active' : '') +
        '" data-cat="all">' +
        escapeHtml(t('allServicesTab')) +
        ' <span class="count-tag">(' +
        CARE_SERVICES.length +
        ')</span></button>'
    );

    bar.innerHTML = buttons.join('');
  }

  function renderFullCatalog() {
    var container = document.getElementById('full-catalog-container');
    var toggleBtn = document.getElementById('toggle-catalog-btn');
    if (!container) return;

    if (toggleBtn) {
      toggleBtn.textContent = state.showFullCatalog ? t('hideAllServices') : t('exploreAllServices');
    }

    if (!state.showFullCatalog) {
      container.classList.add('hidden');
      return;
    }

    container.classList.remove('hidden');
    var isUr = state.lang === 'ur';

    var categoriesToShow =
      state.categoryFilter === 'all'
        ? SERVICE_CATEGORIES
        : SERVICE_CATEGORIES.filter(function (c) {
            return c.id === state.categoryFilter;
          });

    var checkSvg =
      '<svg class="srv-check-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>';

    container.innerHTML = categoriesToShow
      .map(function (cat) {
        var items = CARE_SERVICES.filter(function (s) {
          return s.category === cat.id;
        });
        var catTitle = cat.code + '. ' + (isUr ? cat.labelUr : cat.labelEn);
        var catDesc = isUr ? cat.descUr : cat.descEn;

        var cardsHtml = items
          .map(function (srv) {
            var title = isUr ? srv.titleUr : srv.titleEn;
            var desc = isUr ? srv.shortUr : srv.shortEn;
            var inclusions = isUr ? srv.inclusionsUr : srv.inclusionsEn;
            var extraLabel = isUr ? srv.extraLabelUr : srv.extraLabelEn;
            var priceText = srv.isQuote ? t('customQuotation') : srv.range;

            var inclusionsHtml = inclusions
              .map(function (inc) {
                return '<li>' + checkSvg + '<span>' + escapeHtml(inc) + '</span></li>';
              })
              .join('');

            var subPriceHtml = '';
            if (!srv.isQuote && srv.pricePkr > 0) {
              subPriceHtml =
                '<p class="srv-price-sub tabular-nums">' +
                escapeHtml(t('standardRate')) +
                ': ' +
                escapeHtml(formatPkr(srv.pricePkr)) +
                '</p>';
            }
            if (srv.extraChargePkr && extraLabel) {
              subPriceHtml +=
                '<p class="srv-price-sub tabular-nums">+ ' +
                escapeHtml(formatPkr(srv.extraChargePkr)) +
                ' (' +
                escapeHtml(extraLabel) +
                ')</p>';
            }

            var actionHtml = srv.isQuote
              ? '<button type="button" class="btn btn-outline-forest js-quote-trigger" data-service="' +
                escapeHtml(title) +
                '">' +
                escapeHtml(t('requestQuote')) +
                '</button>'
              : '<button type="button" class="btn btn-outline-forest js-book-trigger" data-title="' +
                escapeHtml(title) +
                '" data-price="' +
                escapeHtml(priceText) +
                '">' +
                escapeHtml(t('bookPackage')) +
                '</button>';

            return (
              '<article class="srv-card">' +
              '<div>' +
              '<div class="srv-meta">' +
              '<span class="srv-code">' +
              escapeHtml(srv.code) +
              (srv.seasonal ? ' · ' + escapeHtml(t('seasonalTag')) : '') +
              '</span>' +
              '<span class="tabular-nums">~' +
              srv.durationMinutes +
              ' min</span>' +
              '</div>' +
              '<h4 class="srv-title">' +
              escapeHtml(title) +
              '</h4>' +
              '<p class="srv-desc">' +
              escapeHtml(desc) +
              '</p>' +
              '<ul class="srv-inclusions">' +
              inclusionsHtml +
              '</ul>' +
              '</div>' +
              '<div class="srv-footer">' +
              '<div>' +
              '<p class="srv-price-label">' +
              escapeHtml(t('estimatedRange')) +
              '</p>' +
              '<p class="srv-price-val tabular-nums">' +
              escapeHtml(priceText) +
              '</p>' +
              subPriceHtml +
              '</div>' +
              actionHtml +
              '</div>' +
              '</article>'
            );
          })
          .join('');

        return (
          '<div>' +
          '<div class="cat-group-head">' +
          '<div>' +
          '<h4 class="cat-group-title">' +
          escapeHtml(catTitle) +
          '</h4>' +
          '<p class="cat-group-desc">' +
          escapeHtml(catDesc) +
          '</p>' +
          '</div>' +
          '<span class="cat-group-count tabular-nums">' +
          items.length +
          ' ' +
          escapeHtml(t('servicesCountSuffix')) +
          '</span>' +
          '</div>' +
          '<div class="card-grid-3">' +
          cardsHtml +
          '</div>' +
          '</div>'
        );
      })
      .join('');
  }

  function renderAdditionalCharges() {
    var tbody = document.getElementById('additional-charges-body');
    if (!tbody) return;
    var isUr = state.lang === 'ur';

    tbody.innerHTML = ADDITIONAL_CHARGES.map(function (item) {
      return (
        '<tr>' +
        '<td>' +
        '<p class="charge-name">' +
        escapeHtml(isUr ? item.nameUr : item.nameEn) +
        '</p>' +
        '<p class="charge-note">' +
        escapeHtml(isUr ? item.notesUr : item.notesEn) +
        '</p>' +
        '</td>' +
        '<td class="charge-rate tabular-nums">' +
        escapeHtml(isUr ? item.rateUr : item.rateEn) +
        '</td>' +
        '</tr>'
      );
    }).join('');
  }

  function renderHowItWorks() {
    var list = document.getElementById('how-steps-list');
    if (!list) return;
    var isUr = state.lang === 'ur';

    list.innerHTML = HOW_IT_WORKS_STEPS.map(function (step) {
      return (
        '<li class="step-card">' +
        '<span class="step-num tabular-nums">' +
        escapeHtml(step.num) +
        '</span>' +
        '<h3 class="step-title">' +
        escapeHtml(isUr ? step.titleUr : step.titleEn) +
        '</h3>' +
        '<p class="step-desc">' +
        escapeHtml(isUr ? step.descUr : step.descEn) +
        '</p>' +
        '</li>'
      );
    }).join('');
  }

  function renderStageFilterBar() {
    var bar = document.getElementById('stage-filter-bar');
    if (!bar) return;

    var stages = [
      { id: 'all', label: t('allStages') },
      { id: 'before', label: t('stageBefore') },
      { id: 'during', label: t('stageDuring') },
      { id: 'after', label: t('stageAfter') },
    ];

    bar.innerHTML = stages
      .map(function (st) {
        return (
          '<button type="button" class="filter-btn' +
          (state.stageFilter === st.id ? ' active' : '') +
          '" data-stage="' +
          st.id +
          '">' +
          escapeHtml(st.label) +
          '</button>'
        );
      })
      .join('');
  }

  function stageLabel(stage) {
    if (stage === 'before') return t('stageBefore');
    if (stage === 'during') return t('stageDuring');
    return t('stageAfter');
  }

  function renderWorkProgress() {
    var grid = document.getElementById('work-progress-grid');
    if (!grid) return;
    var isUr = state.lang === 'ur';

    var items =
      state.stageFilter === 'all'
        ? WORK_PROGRESS_ITEMS
        : WORK_PROGRESS_ITEMS.filter(function (i) {
            return i.stage === state.stageFilter;
          });

    var eyeSvg =
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';

    grid.innerHTML =
      '<div class="card-grid-2">' +
      items
        .map(function (item) {
          var title = isUr ? item.titleUr : item.titleEn;
          var caption = isUr ? item.captionUr : item.captionEn;
          var cemetery = isUr ? item.cemeteryUr : item.cemeteryEn;
          var service = isUr ? item.serviceUr : item.serviceEn;
          return (
            '<article class="progress-card">' +
            '<button type="button" class="progress-thumb-btn js-media-open" data-media-id="' +
            escapeHtml(item.id) +
            '" aria-label="' +
            escapeHtml(title) +
            '">' +
            '<img src="' +
            escapeHtml(item.image) +
            '" alt="' +
            escapeHtml(title) +
            '" loading="lazy" />' +
            '<div class="progress-thumb-overlay"></div>' +
            '<div class="progress-thumb-bar">' +
            '<span>' +
            escapeHtml(stageLabel(item.stage)) +
            '</span>' +
            '<span class="progress-view-tag">' +
            eyeSvg +
            ' ' +
            escapeHtml(t('viewLarger')) +
            '</span>' +
            '</div>' +
            '</button>' +
            '<div class="progress-body">' +
            '<div class="progress-meta">' +
            '<span>' +
            escapeHtml(item.city) +
            '</span>' +
            '<span aria-hidden="true">·</span>' +
            '<span>' +
            escapeHtml(cemetery) +
            '</span>' +
            '</div>' +
            '<h3 class="progress-title">' +
            escapeHtml(title) +
            '</h3>' +
            '<p class="progress-caption">' +
            escapeHtml(caption) +
            '</p>' +
            '<p class="progress-service">' +
            escapeHtml(t('serviceLabel')) +
            ': <strong>' +
            escapeHtml(service) +
            '</strong></p>' +
            '</div>' +
            '</article>'
          );
        })
        .join('') +
      '</div>';
  }

  function renderSessions() {
    var grid = document.getElementById('sessions-grid');
    if (!grid) return;
    var isUr = state.lang === 'ur';

    var pinSvg =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';
    var calSvg =
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg>';
    var clockSvg =
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';

    grid.innerHTML = state.sessions
      .map(function (sess) {
        var remaining = sess.timeSlots.reduce(function (sum, sl) {
          return sum + Math.max(0, sl.capacity - sl.booked);
        }, 0);
        var isFull = sess.status === 'full' || remaining === 0;
        var dateLabel = isUr ? sess.displayDateUr : sess.displayDateEn;
        var statusText = isFull
          ? t('sessionFullWaitlist')
          : remaining + ' ' + t('slotsRemaining');
        var srvText = isUr ? sess.availableServicesUr : sess.availableServicesEn;

        return (
          '<article class="session-card">' +
          '<div>' +
          '<div class="session-top-row">' +
          '<span class="session-city">' +
          pinSvg +
          ' ' +
          escapeHtml(sess.city) +
          '</span>' +
          '<span class="session-status' +
          (isFull ? ' full' : '') +
          ' tabular-nums">' +
          escapeHtml(statusText) +
          '</span>' +
          '</div>' +
          '<h3 class="session-name">' +
          escapeHtml(sess.cemeteryName) +
          '</h3>' +
          '<div class="session-datetime">' +
          '<span>' +
          calSvg +
          ' ' +
          escapeHtml(dateLabel) +
          '</span>' +
          '<span class="tabular-nums" dir="ltr">' +
          clockSvg +
          ' ' +
          escapeHtml(sess.startTime + ' – ' + sess.endTime) +
          '</span>' +
          '</div>' +
          '<p class="session-services">' +
          escapeHtml(t('availableServicesLabel')) +
          ': <span>' +
          escapeHtml(srvText) +
          '</span></p>' +
          '</div>' +
          '<div class="session-actions">' +
          '<button type="button" class="btn btn-outline btn-xs js-session-details" data-session-id="' +
          escapeHtml(sess.id) +
          '">' +
          escapeHtml(t('viewDetails')) +
          '</button>' +
          '<button type="button" class="btn btn-primary btn-xs js-book-trigger" data-title="' +
          escapeHtml(sess.cemeteryName) +
          '" data-price="' +
          escapeHtml(dateLabel) +
          '">' +
          escapeHtml(isFull ? t('joinWaitlist') : t('bookNow')) +
          '</button>' +
          '</div>' +
          '</article>'
        );
      })
      .join('');
  }

  function renderTrustPillars() {
    var grid = document.getElementById('trust-pillars-grid');
    if (!grid) return;
    var isUr = state.lang === 'ur';

    grid.innerHTML = TRUST_PILLARS.map(function (item) {
      return (
        '<article class="trust-card">' +
        '<div class="icon-box">' +
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        item.iconSvg +
        '</svg>' +
        '</div>' +
        '<h3 class="trust-card-title">' +
        escapeHtml(isUr ? item.titleUr : item.titleEn) +
        '</h3>' +
        '<p class="trust-card-desc">' +
        escapeHtml(isUr ? item.descUr : item.descEn) +
        '</p>' +
        '</article>'
      );
    }).join('');
  }

  function renderFooterServices() {
    var ul = document.getElementById('footer-services-list');
    if (!ul) return;
    var isUr = state.lang === 'ur';

    ul.innerHTML = LAUNCH_PACKAGES.map(function (pkg) {
      return (
        '<li><a href="#services" data-scroll="services">' +
        escapeHtml(isUr ? pkg.titleUr : pkg.titleEn) +
        '</a></li>'
      );
    }).join('');
  }

  function renderAll() {
    applyStaticTranslations();
    renderLaunchPackages();
    renderCategoryFilterBar();
    renderFullCatalog();
    renderAdditionalCharges();
    renderHowItWorks();
    renderStageFilterBar();
    renderWorkProgress();
    renderSessions();
    renderReviews();
    renderTrustPillars();
    renderFooterServices();
    populateReviewCategories();
    renderStarPicker();
    updateGoToTopVisibility();
  }

  function renderReviews() {
    var container = document.getElementById('reviews-container');
    if (!container) return;
    if (!state.reviews || state.reviews.length === 0) {
      container.innerHTML =
        '<div class="reviews-empty-card">' +
        '<p class="reviews-empty-title">' +
        escapeHtml(t('reviewsEmptyTitle')) +
        '</p>' +
        '<p class="reviews-empty-desc">' +
        escapeHtml(t('reviewsEmptyDesc')) +
        '</p>' +
        '</div>';
      return;
    }
    container.innerHTML =
      '<div class="reviews-grid">' +
      state.reviews
        .map(function (r) {
          var stars = '';
          for (var i = 0; i < 5; i++) {
            stars += i < r.rating ? '★' : '☆';
          }
          return (
            '<article class="review-card">' +
            '<div>' +
            '<div class="review-stars" aria-label="' +
            r.rating +
            ' out of 5 stars">' +
            stars +
            '</div>' +
            '<p class="review-text">&ldquo;' +
            escapeHtml(r.reviewText) +
            '&rdquo;</p>' +
            '</div>' +
            '<div class="review-meta">' +
            '<div>' +
            '<div class="review-author">' +
            escapeHtml(r.displayName) +
            '</div>' +
            (r.serviceCategory
              ? '<div class="review-cat">' + escapeHtml(r.serviceCategory) + '</div>'
              : '') +
            '</div>' +
            (r.reviewDate
              ? '<span class="review-cat tabular-nums">' + escapeHtml(r.reviewDate) + '</span>'
              : '') +
            '</div>' +
            '</article>'
          );
        })
        .join('') +
      '</div>';
  }

  function populateReviewCategories() {
    var select = document.getElementById('rev-category');
    if (!select) return;
    var isUr = state.lang === 'ur';
    var prevVal = select.value;
    select.innerHTML = SERVICE_CATEGORIES.map(function (cat) {
      var val = cat.code + '. ' + cat.labelEn;
      var label = cat.code + '. ' + (isUr ? cat.labelUr : cat.labelEn);
      return '<option value="' + escapeHtml(val) + '">' + escapeHtml(label) + '</option>';
    }).join('');
    if (prevVal) select.value = prevVal;
  }

  function renderStarPicker() {
    var wrap = document.getElementById('rev-star-picker');
    if (!wrap) return;
    var html = '';
    for (var i = 1; i <= 5; i++) {
      html +=
        '<button type="button" class="star-btn' +
        (i <= state.revRating ? ' active' : '') +
        '" data-star="' +
        i +
        '" aria-label="Rate ' +
        i +
        ' stars">★</button>';
    }
    wrap.innerHTML = html;
  }

  function updateGoToTopVisibility() {
    var btn = document.getElementById('go-to-top-btn');
    if (!btn) return;
    var anyModalOpen = Boolean(document.querySelector('.modal-backdrop:not(.hidden)'));
    var visible = window.scrollY > 300 && !anyModalOpen;
    btn.classList.toggle('visible', visible);
    btn.setAttribute('aria-hidden', visible ? 'false' : 'true');
    btn.tabIndex = visible ? 0 : -1;
    var lbl = t('goToTop');
    btn.setAttribute('aria-label', lbl);
    btn.setAttribute('title', lbl);
  }

  // --------------------------------------------------------------------------
  // 6. MODALS (Booking / Sign-in Notice, Session Details, Media Lightbox)
  // --------------------------------------------------------------------------
  function openModal(id) {
    var modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    updateGoToTopVisibility();
  }

  function closeModal(id) {
    var modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.add('hidden');
    // Restore scroll if no other modal is open
    var anyOpen = document.querySelector('.modal-backdrop:not(.hidden)');
    if (!anyOpen) {
      document.body.style.overflow = '';
    }
    updateGoToTopVisibility();
  }

  function closeAllModals() {
    var modals = document.querySelectorAll('.modal-backdrop');
    for (var i = 0; i < modals.length; i++) {
      modals[i].classList.add('hidden');
    }
    document.body.style.overflow = '';
    updateGoToTopVisibility();
  }

  function openBookingNotice(opts) {
    var titleEl = document.getElementById('booking-notice-title');
    var priceEl = document.getElementById('booking-notice-price');
    var msgEl = document.getElementById('booking-notice-message');
    var descEl = document.getElementById('booking-notice-desc');
    if (!titleEl || !msgEl) return;

    var mode = opts && opts.mode === 'login' ? 'login' : 'booking';
    titleEl.textContent = (opts && opts.title) || t('brandName');
    priceEl.textContent = (opts && opts.price) || '';
    priceEl.classList.toggle('hidden', !priceEl.textContent);

    if (mode === 'login') {
      msgEl.textContent = t('loginMsgDefault');
      descEl.textContent = t('loginDescDefault');
    } else {
      msgEl.textContent = t('bookingMsgDefault');
      descEl.textContent = t('bookingDescDefault');
    }
    openModal('booking-notice-modal');
  }

  function openSessionModal(sessionId) {
    var sess = null;
    for (var i = 0; i < state.sessions.length; i++) {
      if (state.sessions[i].id === sessionId) {
        sess = state.sessions[i];
        break;
      }
    }
    if (!sess) return;
    state.activeSessionId = sessionId;

    var isUr = state.lang === 'ur';
    var dateLabel = isUr ? sess.displayDateUr : sess.displayDateEn;

    var cityEl = document.getElementById('session-modal-city');
    var titleEl = document.getElementById('session-modal-title');
    var bodyEl = document.getElementById('session-modal-body');
    var bookBtn = document.getElementById('session-modal-book-btn');

    if (cityEl) cityEl.textContent = sess.city;
    if (titleEl) titleEl.textContent = sess.cemeteryName;

    var slotsHtml = sess.timeSlots
      .map(function (sl) {
        var left = Math.max(0, sl.capacity - sl.booked);
        var slLabel = isUr ? sl.labelUr : sl.labelEn;
        var availLabel = left === 0 ? t('slotFull') : left + ' ' + t('slotLeft');
        return (
          '<div class="slot-row">' +
          '<span class="slot-time tabular-nums">' +
          escapeHtml(slLabel) +
          '</span>' +
          '<span class="slot-avail' +
          (left === 0 ? ' full' : '') +
          ' tabular-nums">' +
          escapeHtml(availLabel) +
          '</span>' +
          '</div>'
        );
      })
      .join('');

    if (bodyEl) {
      bodyEl.innerHTML =
        '<div class="session-info-box">' +
        '<div>' +
        '<p class="session-info-label">' +
        escapeHtml(t('visitDate')) +
        '</p>' +
        '<p class="session-info-val">' +
        escapeHtml(dateLabel) +
        '</p>' +
        '</div>' +
        '<div>' +
        '<p class="session-info-label">' +
        escapeHtml(t('sessionHours')) +
        '</p>' +
        '<p class="session-info-val tabular-nums" dir="ltr">' +
        escapeHtml(sess.startTime + ' – ' + sess.endTime) +
        '</p>' +
        '</div>' +
        '<div class="full-span">' +
        '<p class="session-info-label">' +
        escapeHtml(t('cemeteryAddress')) +
        '</p>' +
        '<p class="session-info-val">' +
        escapeHtml(sess.cemeteryAddress) +
        '</p>' +
        '</div>' +
        '</div>' +
        '<div>' +
        '<p class="slots-heading">' +
        escapeHtml(t('availableSlots')) +
        '</p>' +
        '<div class="slots-list">' +
        slotsHtml +
        '</div>' +
        '</div>';
    }

    if (bookBtn) {
      bookBtn.textContent = t('continueToBook');
      bookBtn.setAttribute('data-title', sess.cemeteryName);
      bookBtn.setAttribute('data-price', dateLabel);
    }

    openModal('session-modal');
  }

  function openMediaModal(mediaId) {
    var item = null;
    for (var i = 0; i < WORK_PROGRESS_ITEMS.length; i++) {
      if (WORK_PROGRESS_ITEMS[i].id === mediaId) {
        item = WORK_PROGRESS_ITEMS[i];
        break;
      }
    }
    if (!item) return;

    var isUr = state.lang === 'ur';
    var metaEl = document.getElementById('media-modal-meta');
    var titleEl = document.getElementById('media-modal-title');
    var imgEl = document.getElementById('media-modal-img');
    var captionEl = document.getElementById('media-modal-caption');
    var serviceEl = document.getElementById('media-modal-service');

    if (metaEl) {
      metaEl.textContent =
        stageLabel(item.stage) + ' · ' + item.city + ' · ' + (isUr ? item.cemeteryUr : item.cemeteryEn);
    }
    if (titleEl) titleEl.textContent = isUr ? item.titleUr : item.titleEn;
    if (imgEl) {
      imgEl.src = item.image;
      imgEl.alt = isUr ? item.titleUr : item.titleEn;
    }
    if (captionEl) captionEl.textContent = isUr ? item.captionUr : item.captionEn;
    if (serviceEl) serviceEl.textContent = isUr ? item.serviceUr : item.serviceEn;

    openModal('media-modal');
  }

  // --------------------------------------------------------------------------
  // 7. NAVIGATION, SMOOTH SCROLL & CONTACT FORM
  // --------------------------------------------------------------------------
  function setMobileMenu(open) {
    state.mobileMenuOpen = Boolean(open);
    var drawer = document.getElementById('mobile-nav-drawer');
    var toggleBtn = document.getElementById('mobile-menu-toggle');
    var iconOpen = document.getElementById('menu-icon-open');
    var iconClose = document.getElementById('menu-icon-close');
    if (drawer) drawer.classList.toggle('hidden', !state.mobileMenuOpen);
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', String(state.mobileMenuOpen));
    if (iconOpen) iconOpen.classList.toggle('hidden', state.mobileMenuOpen);
    if (iconClose) iconClose.classList.toggle('hidden', !state.mobileMenuOpen);
  }

  function scrollToSection(sectionId) {
    setMobileMenu(false);
    var target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function handleContactSubmit(event) {
    event.preventDefault();
    var errEl = document.getElementById('contact-error');
    var okEl = document.getElementById('contact-success');
    var websiteEl = document.getElementById('contact-website');
    var nameEl = document.getElementById('contact-name');
    var emailEl = document.getElementById('contact-email');
    var phoneEl = document.getElementById('contact-phone');
    var topicEl = document.getElementById('contact-topic');
    var msgEl = document.getElementById('contact-message');

    if (errEl) {
      errEl.textContent = '';
      errEl.classList.add('hidden');
    }
    if (okEl) {
      okEl.innerHTML = '';
      okEl.classList.add('hidden');
    }

    // Honeypot check
    if (websiteEl && websiteEl.value.trim()) {
      return;
    }

    var isUr = state.lang === 'ur';
    var name = (nameEl && nameEl.value.trim()) || '';
    var email = (emailEl && emailEl.value.trim()) || '';
    var phone = (phoneEl && phoneEl.value.trim()) || '';
    var topic = (topicEl && topicEl.value) || 'General Inquiry';
    var message = (msgEl && msgEl.value.trim()) || '';

    if (name.length < 2) {
      showFormError(
        errEl,
        isUr ? 'براہِ کرم اپنا پورا نام درج کریں۔' : 'Please enter your full name.'
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showFormError(
        errEl,
        isUr ? 'براہِ کرم درست ای میل ایڈریس درج کریں۔' : 'Please enter a valid email address.'
      );
      return;
    }
    if (message.length < 10) {
      showFormError(
        errEl,
        isUr
          ? 'براہِ کرم کم از کم 10 حروف پر مشتمل واضح پیغام تحریر کریں۔'
          : 'Please write a brief message (at least 10 characters).'
      );
      return;
    }
    if (Date.now() - state.formLoadedAt < 1200) {
      showFormError(
        errEl,
        isUr
          ? 'براہِ کرم فارم جمع کروانے سے پہلے ایک لمحہ انتظار کریں۔'
          : 'Please wait a moment before submitting the form.'
      );
      return;
    }

    var refCode = 'GC-INQ-' + String(Math.floor(100000 + Math.random() * 900000));
    var summaryText =
      'Reference: ' +
      refCode +
      '\nTopic: ' +
      topic +
      '\nName: ' +
      name +
      '\nEmail: ' +
      email +
      (phone ? '\nPhone/WhatsApp: ' + phone : '') +
      '\n\nMessage:\n' +
      message;

    var mailtoHref =
      'mailto:' +
      SUPPORT_EMAIL +
      '?subject=' +
      encodeURIComponent('[' + refCode + '] ' + topic) +
      '&body=' +
      encodeURIComponent(summaryText);

    var waHref =
      'https://wa.me/' + SUPPORT_WHATSAPP_DIGITS + '?text=' + encodeURIComponent(summaryText);

    if (okEl) {
      okEl.innerHTML =
        '<strong>' +
        escapeHtml(
          isUr
            ? 'آپ کی انکوائری تیار ہے (' + refCode + ')'
            : 'Inquiry ready (' + refCode + ')'
        ) +
        '</strong><br/>' +
        escapeHtml(
          isUr
            ? 'فوری جواب کے لیے نیچے واٹس ایپ یا ای میل کے ذریعے اپنا پیغام بھیجیں:'
            : 'Send directly to our Karachi support team via WhatsApp or Email below:'
        ) +
        '<div style="margin-top:0.65rem;display:flex;flex-wrap:wrap;gap:0.5rem;">' +
        '<a href="' +
        escapeHtml(waHref) +
        '" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-xs">' +
        escapeHtml(isUr ? 'واٹس ایپ پر بھیجیں' : 'Send via WhatsApp') +
        '</a>' +
        '<a href="' +
        escapeHtml(mailtoHref) +
        '" class="btn btn-outline btn-xs">' +
        escapeHtml(isUr ? 'ای میل ایپ میں کھولیں' : 'Open in Email App') +
        '</a>' +
        '</div>';
      okEl.classList.remove('hidden');
    }

    if (nameEl) nameEl.value = '';
    if (emailEl) emailEl.value = '';
    if (phoneEl) phoneEl.value = '';
    if (msgEl) msgEl.value = '';
  }

  function showFormError(el, text) {
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
  }

  // --------------------------------------------------------------------------
  // 8. EVENT BINDINGS
  // --------------------------------------------------------------------------
  function setLanguage(nextLang) {
    state.lang = nextLang === 'ur' ? 'ur' : 'en';
    try {
      window.localStorage.setItem(STORAGE_LANG_KEY, state.lang);
    } catch (e) {
      // Ignore storage errors
    }
    renderAll();
  }

  function bindEvents() {
    // Language switcher
    var btnEn = document.getElementById('lang-btn-en');
    var btnUr = document.getElementById('lang-btn-ur');
    if (btnEn) btnEn.addEventListener('click', function () { setLanguage('en'); });
    if (btnUr) btnUr.addEventListener('click', function () { setLanguage('ur'); });

    // Mobile drawer toggle
    var menuToggle = document.getElementById('mobile-menu-toggle');
    if (menuToggle) {
      menuToggle.addEventListener('click', function () {
        setMobileMenu(!state.mobileMenuOpen);
      });
    }

    // Header / Drawer / Footer Login buttons -> "Sign In mobile to utilise full Services"
    var loginTriggers = ['header-login-btn', 'drawer-open-app-btn', 'footer-customer-login-btn'];
    loginTriggers.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        el.addEventListener('click', function () {
          setMobileMenu(false);
          openBookingNotice({
            mode: 'login',
            title: t('customerLoginRegister'),
          });
        });
      }
    });

    // Hero & CTA Booking buttons -> "Sign In on Mobile & place your Booking Request"
    var bookingTriggers = [
      { id: 'hero-primary-cta', titleKey: 'heroPrimaryCta' },
      { id: 'cta-register-btn', titleKey: 'registerNow' },
      { id: 'cta-book-btn', titleKey: 'heroPrimaryCta' },
    ];
    bookingTriggers.forEach(function (item) {
      var el = document.getElementById(item.id);
      if (el) {
        el.addEventListener('click', function () {
          openBookingNotice({
            mode: 'booking',
            title: t(item.titleKey),
          });
        });
      }
    });

    // Toggle 31-Service Directory
    var toggleCatalogBtn = document.getElementById('toggle-catalog-btn');
    if (toggleCatalogBtn) {
      toggleCatalogBtn.addEventListener('click', function () {
        state.showFullCatalog = !state.showFullCatalog;
        renderCategoryFilterBar();
        renderFullCatalog();
      });
    }

    // Session modal "Continue to Book"
    var sessionBookBtn = document.getElementById('session-modal-book-btn');
    if (sessionBookBtn) {
      sessionBookBtn.addEventListener('click', function () {
        var title = sessionBookBtn.getAttribute('data-title') || t('sessionsTitle');
        var price = sessionBookBtn.getAttribute('data-price') || '';
        closeModal('session-modal');
        openBookingNotice({ mode: 'booking', title: title, price: price });
      });
    }

    // Contact Form
    var contactForm = document.getElementById('contact-form');
    if (contactForm) {
      contactForm.addEventListener('submit', handleContactSubmit);
    }

    // Open Submit Review modal
    var openRevBtn = document.getElementById('open-review-modal-btn');
    if (openRevBtn) {
      openRevBtn.addEventListener('click', function () {
        var errEl = document.getElementById('review-error');
        var okEl = document.getElementById('review-success-box');
        var formEl = document.getElementById('review-form');
        var dateEl = document.getElementById('rev-date');
        if (errEl) errEl.classList.add('hidden');
        if (okEl) okEl.classList.add('hidden');
        if (formEl) formEl.classList.remove('hidden');
        if (dateEl && !dateEl.value) {
          dateEl.value = new Date().toISOString().slice(0, 10);
        }
        populateReviewCategories();
        renderStarPicker();
        openModal('review-modal');
      });
    }

    // Review form submission (Live Firestore public_reviews + Admin review notification)
    var reviewForm = document.getElementById('review-form');
    if (reviewForm) {
      reviewForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var isUr = state.lang === 'ur';
        var errEl = document.getElementById('review-error');
        var okEl = document.getElementById('review-success-box');
        var submitBtn = document.getElementById('review-submit-btn');
        var name = (document.getElementById('rev-name') || {}).value || '';
        var cat = (document.getElementById('rev-category') || {}).value || '';
        var date = (document.getElementById('rev-date') || {}).value || new Date().toISOString().slice(0, 10);
        var text = (document.getElementById('rev-text') || {}).value || '';
        var consent = Boolean((document.getElementById('rev-consent') || {}).checked);
        if (errEl) errEl.classList.add('hidden');

        if (name.trim().length < 2) {
          showFormError(errEl, isUr ? 'براہِ کرم اپنا نام درج کریں۔' : 'Please enter your name.');
          return;
        }
        if (text.trim().length < 10) {
          showFormError(
            errEl,
            isUr
              ? 'براہِ کرم اپنی رائے میں کم از کم 10 حروف لکھیں۔'
              : 'Please write at least 10 characters in your review.'
          );
          return;
        }
        if (!consent) {
          showFormError(
            errEl,
            isUr
              ? 'براہِ کرم منظوری کے چیک باکس پر نشان لگائیں۔'
              : 'Please confirm this is genuine feedback approved for public display after Admin approval.'
          );
          return;
        }

        if (submitBtn) submitBtn.disabled = true;
        var finishSuccess = function () {
          if (submitBtn) submitBtn.disabled = false;
          reviewForm.classList.add('hidden');
          if (okEl) okEl.classList.remove('hidden');
          reviewForm.reset();
          state.revRating = 5;
          renderStarPicker();
        };

        if (liveFb) {
          var db = liveFb.db;
          var fs = liveFb.fs;
          var revId = 'pub_rev_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
          var notifId = 'rev_req_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
          fs.setDoc(fs.doc(db, 'public_reviews', revId), {
            displayName: name.trim().slice(0, 80),
            rating: state.revRating,
            reviewDate: date,
            serviceCategory: cat.trim().slice(0, 120),
            reviewText: text.trim().slice(0, 600),
            approvedForPublic: false,
            published: false,
            createdAt: fs.serverTimestamp(),
            updatedAt: fs.serverTimestamp(),
          })
            .then(function () {
              return fs
                .setDoc(fs.doc(db, 'notifications', notifId), {
                  ownerId: 'admin_reviews',
                  channel: 'in_app',
                  eventType: 'new_review_approval_request',
                  titleEn: ('New Customer Review Pending: ' + name.trim()).slice(0, 140),
                  titleUr: ('نئی کسٹمر رائے منظوری کے لیے: ' + name.trim()).slice(0, 160),
                  bodyEn: (cat + ' · ' + state.revRating + '/5 — ' + text.trim()).slice(0, 500),
                  bodyUr: (cat + ' · ' + state.revRating + '/5 — ' + text.trim()).slice(0, 500),
                  deliveryStatus: 'delivered',
                  read: false,
                  createdAt: fs.serverTimestamp(),
                })
                .catch(function () {});
            })
            .then(finishSuccess)
            .catch(function (err) {
              if (submitBtn) submitBtn.disabled = false;
              showFormError(
                errEl,
                err && err.message ? err.message : 'Could not submit your review right now.'
              );
            });
        } else {
          showFormError(
            errEl,
            isUr
              ? 'لائیو سرور دستیاب نہیں ہے۔ براہِ کرم انٹرنیٹ کنکشن کے ساتھ ویب سائٹ کھولیں۔'
              : 'Live server unavailable offline. Please open the hosted website to submit your review.'
          );
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    }

    // Open Online Support modal from footer
    var osBtn = document.getElementById('footer-online-support-btn');
    if (osBtn) {
      osBtn.addEventListener('click', function () {
        var errEl = document.getElementById('os-error');
        var okEl = document.getElementById('os-success-box');
        var formEl = document.getElementById('online-support-form');
        var fbEl = document.getElementById('os-fallback-links');
        if (errEl) errEl.classList.add('hidden');
        if (okEl) okEl.classList.add('hidden');
        if (fbEl) fbEl.classList.add('hidden');
        if (formEl) formEl.classList.remove('hidden');
        openModal('online-support-modal');
      });
    }

    // Online Support form submission (Connected to Admin Customer Support: supportTickets)
    var osForm = document.getElementById('online-support-form');
    if (osForm) {
      osForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var isUr = state.lang === 'ur';
        var errEl = document.getElementById('os-error');
        var okEl = document.getElementById('os-success-box');
        var descEl = document.getElementById('os-success-desc');
        var fbEl = document.getElementById('os-fallback-links');
        var submitBtn = document.getElementById('os-submit-btn');
        var name = ((document.getElementById('os-name') || {}).value || '').trim();
        var whatsapp = ((document.getElementById('os-whatsapp') || {}).value || '').trim();
        var email = ((document.getElementById('os-email') || {}).value || '').trim();
        var message = ((document.getElementById('os-message') || {}).value || '').trim();
        if (errEl) errEl.classList.add('hidden');

        if (name.length < 2) {
          showFormError(errEl, isUr ? 'براہِ کرم اپنا نام درج کریں۔' : 'Please enter your name.');
          return;
        }
        if (whatsapp.replace(/\D/g, '').length < 6) {
          showFormError(
            errEl,
            isUr ? 'براہِ کرم درست واٹس ایپ نمبر درج کریں۔' : 'Please enter a valid WhatsApp number.'
          );
          return;
        }
        if (message.length < 5) {
          showFormError(
            errEl,
            isUr
              ? 'براہِ کرم اپنا پیغام درج کریں (کم از کم 5 حروف)۔'
              : 'Please enter your message (at least 5 characters).'
          );
          return;
        }

        if (submitBtn) submitBtn.disabled = true;
        var lines = [
          'Name: ' + name.slice(0, 80),
          'WhatsApp: ' + whatsapp.slice(0, 32),
        ];
        if (email) lines.push('Email: ' + email.slice(0, 120));
        lines.push('Message: ' + message.slice(0, 600));

        if (liveFb) {
          var db = liveFb.db;
          var fs = liveFb.fs;
          var docId = 'guest_sup_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
          fs.setDoc(fs.doc(db, 'supportTickets', docId), {
            ownerId: 'guest_support',
            subject: ('Online Support: ' + name).slice(0, 140),
            category: 'general_inquiry',
            message: lines.join('\n').slice(0, 1200),
            status: 'open',
            createdAt: fs.serverTimestamp(),
          })
            .then(function () {
              if (submitBtn) submitBtn.disabled = false;
              osForm.classList.add('hidden');
              if (okEl) okEl.classList.remove('hidden');
              osForm.reset();
            })
            .catch(function (err) {
              if (submitBtn) submitBtn.disabled = false;
              showFormError(
                errEl,
                err && err.message ? err.message : 'Could not send your support request.'
              );
            });
        } else {
          if (submitBtn) submitBtn.disabled = false;
          var waText = encodeURIComponent(lines.join('\n'));
          if (descEl) {
            descEl.textContent = isUr
              ? 'آپ کا پیغام تیار ہے، نیچے واٹس ایپ یا ای میل کے ذریعے فوری ارسال کریں:'
              : 'Offline mode detected. Send your message directly via WhatsApp or Email below:';
          }
          if (fbEl) {
            fbEl.innerHTML =
              '<a href="https://wa.me/' +
              SUPPORT_WHATSAPP_DIGITS +
              '?text=' +
              waText +
              '" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-xs">WhatsApp</a>' +
              '<a href="mailto:' +
              SUPPORT_EMAIL +
              '?subject=' +
              encodeURIComponent('Online Support: ' + name) +
              '&body=' +
              waText +
              '" class="btn btn-outline btn-xs">Email</a>';
            fbEl.classList.remove('hidden');
          }
          osForm.classList.add('hidden');
          if (okEl) okEl.classList.remove('hidden');
        }
      });
    }

    // Star rating picker click
    var starWrap = document.getElementById('rev-star-picker');
    if (starWrap) {
      starWrap.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('[data-star]') : null;
        if (!btn) return;
        state.revRating = Number(btn.getAttribute('data-star')) || 5;
        renderStarPicker();
      });
    }

    // Floating Go to Top button
    var goTopBtn = document.getElementById('go-to-top-btn');
    if (goTopBtn) {
      goTopBtn.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }
    window.addEventListener('scroll', updateGoToTopVisibility, { passive: true });

    // Delegated clicks across the page
    document.addEventListener('click', function (event) {
      var target = event.target;
      if (!target || !target.closest) return;

      // Smooth scroll links/buttons
      var scrollEl = target.closest('[data-scroll]');
      if (scrollEl) {
        event.preventDefault();
        var dest = scrollEl.getAttribute('data-scroll');
        if (dest) scrollToSection(dest);
        return;
      }

      // Close modal buttons
      var closeBtn = target.closest('[data-close-modal]');
      if (closeBtn) {
        closeModal(closeBtn.getAttribute('data-close-modal'));
        return;
      }

      // Clicking directly on modal backdrop
      if (target.classList && target.classList.contains('modal-backdrop')) {
        closeModal(target.id);
        return;
      }

      // Service category filter pills
      var catBtn = target.closest('#service-category-bar [data-cat]');
      if (catBtn) {
        state.categoryFilter = catBtn.getAttribute('data-cat') || 'cleaning';
        state.showFullCatalog = true;
        renderCategoryFilterBar();
        renderFullCatalog();
        return;
      }

      // Work progress stage filter pills
      var stageBtn = target.closest('#stage-filter-bar [data-stage]');
      if (stageBtn) {
        state.stageFilter = stageBtn.getAttribute('data-stage') || 'all';
        renderStageFilterBar();
        renderWorkProgress();
        return;
      }

      // Dynamic Book Package / Book Now triggers
      var bookBtn = target.closest('.js-book-trigger');
      if (bookBtn) {
        openBookingNotice({
          mode: 'booking',
          title: bookBtn.getAttribute('data-title') || t('heroPrimaryCta'),
          price: bookBtn.getAttribute('data-price') || '',
        });
        return;
      }

      // Request Quote (SRV-31 Multiple Graves Family Package)
      var quoteBtn = target.closest('.js-quote-trigger');
      if (quoteBtn) {
        var srvName = quoteBtn.getAttribute('data-service') || 'Multiple Graves Family Package';
        var topicSelect = document.getElementById('contact-topic');
        var msgInput = document.getElementById('contact-message');
        if (topicSelect) topicSelect.value = 'Service & Pricing Inquiry';
        if (msgInput && !msgInput.value.trim()) {
          msgInput.value =
            state.lang === 'ur'
              ? 'براہِ کرم ' + srvName + ' کے لیے کوٹیشن فراہم کریں۔'
              : 'Please provide a custom quotation for: ' + srvName + '.';
        }
        scrollToSection('contact');
        return;
      }

      // Visiting session "View Details"
      var sessBtn = target.closest('.js-session-details');
      if (sessBtn) {
        openSessionModal(sessBtn.getAttribute('data-session-id'));
        return;
      }

      // Work progress lightbox
      var mediaBtn = target.closest('.js-media-open');
      if (mediaBtn) {
        openMediaModal(mediaBtn.getAttribute('data-media-id'));
      }
    });

    // Escape key closes open modals & mobile menu
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        closeAllModals();
        setMobileMenu(false);
      }
    });
  }

  // --------------------------------------------------------------------------
  // 9. BOOTSTRAP
  // --------------------------------------------------------------------------
  function init() {
    state.lang = getInitialLang();
    renderAll();
    bindEvents();
    initLiveFirebase();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
