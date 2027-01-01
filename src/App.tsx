import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ConfirmationResult,
  createUserWithEmailAndPassword,
  linkWithPhoneNumber,
  onAuthStateChanged,
  RecaptchaVerifier,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider, testFirestoreConnection } from './lib/firebase';
import {
  type OnlineSupportChat,
  subscribeUserOnlineSupportChat,
} from './lib/onlineSupportService';
import { OnlineSupportModal } from './components/OnlineSupportModal';
import {
  addGraveDocumentInFirestore,
  cancelBookingInFirestore,
  createBookingInFirestore,
  createCustomerProfile,
  createGraveInFirestore,
  createOrSendMessageInFirestore,
  fetchActiveAnnouncementsFromFirestore,
  fetchCemeteriesFromFirestore,
  fetchCustomerProfile,
  fetchPublishedServicesFromFirestore,
  fetchPublishedSessionsFromFirestore,
  fetchUserBookings,
  fetchUserConversations,
  fetchUserGraves,
  fetchUserNotificationsFromFirestore,
  markCustomerEmailVerifiedInFirestore,
  markCustomerMobileVerifiedInFirestore,
  markNotificationReadInFirestore,
  rescheduleBookingInFirestore,
  saveCustomerConsentInFirestore,
  submitAccountApprovalNotification,
  submitSupportTicketInFirestore,
  subscribeActiveAnnouncements,
  subscribeActiveCemeteries,
  subscribeCustomerProfile,
  subscribePublishedServices,
  subscribePublishedSessions,
  subscribeUserBookings,
  subscribeUserGraves,
  subscribeUserNotifications,
  updateCustomerProfileFields,
} from './lib/firestoreService';
import { fetchServerServices, fetchServerSessions } from './lib/apiClient';
import {
  CARE_SERVICES,
  DEMO_BOOKINGS,
  DEMO_CONVERSATIONS,
  DEMO_CUSTOMER,
  DEMO_GRAVES,
  DEMO_NOTIFICATIONS,
  VISITING_SESSIONS,
} from './data/catalog';
import {
  AppNotification,
  BookingDraft,
  BookingRecord,
  BottomTab,
  CareService,
  ConversationThread,
  CustomerProfile,
  GraveDocumentMeta,
  GraveRecord,
  Language,
  ScreenRoute,
  SupportCategory,
  UserSettings,
  VisitingSession,
} from './types/app';
import { ErrorBoundary } from './components/BrandEmblem';
import { AppShell } from './components/AppShell';
import { PreAuthScreens } from './screens/PreAuthScreens';
import { HomeAndServicesScreens } from './screens/HomeAndServicesScreens';
import { CustomerRegistrationScreen } from './screens/CustomerRegistrationScreen';
import { GraveManagementScreens } from './screens/GraveManagementScreens';
import { BookingAndMediaScreens } from './screens/BookingAndMediaScreens';
import { CommunicationAndProfileScreens } from './screens/CommunicationAndProfileScreens';

const PRE_AUTH_SCREENS = new Set<ScreenRoute['name']>([
  'splash',
  'welcome',
  'onboarding',
  'login',
  'register',
  'email_verification',
  'mobile_verification',
  'forgot_password',
]);

const GENERIC_CUSTOMER_NAMES = new Set([
  '',
  'customer',
  'family member',
  'unnamed customer',
  'user',
]);

function pendingProfileStorageKey(uid: string): string {
  return `grave_care_pending_profile_${uid}`;
}

function isGenericCustomerName(name?: string | null): boolean {
  return GENERIC_CUSTOMER_NAMES.has((name || '').trim().toLowerCase());
}

function resolveBestFullName(...candidates: Array<string | null | undefined>): string {
  for (const candidate of candidates) {
    const trimmed = (candidate || '').trim();
    if (trimmed.length >= 2 && !isGenericCustomerName(trimmed)) {
      return trimmed;
    }
  }
  return 'Family Member';
}

function readPendingProfileFromStorage(uid: string): CustomerProfile | null {
  try {
    const raw = window.localStorage.getItem(pendingProfileStorageKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CustomerProfile;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function writePendingProfileToStorage(profile: CustomerProfile): void {
  try {
    window.localStorage.setItem(pendingProfileStorageKey(profile.uid), JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

function clearPendingProfileFromStorage(uid: string): void {
  try {
    window.localStorage.removeItem(pendingProfileStorageKey(uid));
  } catch {
    // ignore
  }
}

function getTabForRoute(route: ScreenRoute): BottomTab {
  switch (route.name) {
    case 'services':
    case 'service_details':
      return 'services';
    case 'my_bookings':
    case 'visiting_sessions':
    case 'time_slots':
    case 'booking_summary':
    case 'payment':
    case 'booking_confirmation':
    case 'booking_tracking':
    case 'before_after_gallery':
    case 'video_updates':
    case 'invoice':
    case 'service_history':
      return 'bookings';
    case 'chat':
    case 'caretaker_details':
    case 'help_support':
      return 'chat';
    case 'profile':
    case 'settings':
    case 'language_selection':
    case 'legal':
      return 'profile';
    default:
      return 'home';
  }
}

function getScreenTitle(route: ScreenRoute, lang: Language): string {
  const titles: Record<ScreenRoute['name'], { en: string; ur: string }> = {
    splash: { en: 'Grave Care', ur: 'گریو کیئر' },
    welcome: { en: 'Welcome', ur: 'خوش آمدید' },
    onboarding: { en: 'Grave Care', ur: 'گریو کیئر' },
    login: { en: 'Log In', ur: 'لاگ ان' },
    register: { en: 'Create Account', ur: 'نیا اکاؤنٹ' },
    email_verification: { en: 'Email Verification', ur: 'ای میل تصدیق' },
    mobile_verification: { en: 'Mobile Verification', ur: 'موبائل تصدیق' },
    forgot_password: { en: 'Account Recovery', ur: 'اکاؤنٹ بحالی' },
    home: { en: 'Grave Care', ur: 'گریو کیئر' },
    customer_registration: { en: 'Customer Registration', ur: 'کسٹمر رجسٹریشن' },
    services: { en: 'Services', ur: 'خدمات' },
    service_details: { en: 'Service Details', ur: 'سروس کی تفصیل' },
    grave_registration: { en: 'Register a Grave', ur: 'قبر کی رجسٹریشن' },
    certificate_upload: { en: 'Grave Documents', ur: 'قبر کی دستاویزات' },
    verification_status: { en: 'Verification Status', ur: 'تصدیق کا اسٹیٹس' },
    my_graves: { en: 'My Graves', ur: 'میری قبریں' },
    grave_details: { en: 'Grave Details', ur: 'قبر کی تفصیلات' },
    visiting_sessions: { en: 'Visiting Sessions', ur: 'وزٹنگ سیشنز' },
    time_slots: { en: 'Time Slots & Services', ur: 'وقت اور خدمات' },
    booking_summary: { en: 'Booking Summary', ur: 'بکنگ خلاصہ' },
    payment: { en: 'Payment', ur: 'ادائیگی' },
    booking_confirmation: { en: 'Booking Confirmed', ur: 'بکنگ کی تصدیق' },
    booking_tracking: { en: 'Visit Tracking', ur: 'وزٹ ٹریکنگ' },
    before_after_gallery: { en: 'Before & After Gallery', ur: 'پہلے اور بعد کی تصاویر' },
    video_updates: { en: 'Video Updates', ur: 'ویڈیو اپ ڈیٹس' },
    caretaker_details: { en: 'Caretaker Profile', ur: 'نگہبان کی تفصیل' },
    chat: { en: 'Caretaker Chat', ur: 'نگہبان سے چیٹ' },
    notifications: { en: 'Notifications', ur: 'اطلاعات' },
    my_bookings: { en: 'My Bookings', ur: 'میری بکنگز' },
    service_history: { en: 'Service History', ur: 'سروس ہسٹری' },
    invoice: { en: 'Invoice', ur: 'انوائس' },
    profile: { en: 'Profile', ur: 'پروفائل' },
    settings: { en: 'Settings', ur: 'ترتیبات' },
    language_selection: { en: 'Language', ur: 'زبان' },
    help_support: { en: 'Help & Support', ur: 'مدد اور سپورٹ' },
    legal: { en: 'Privacy & Terms', ur: 'پرائیویسی اور شرائط' },
  };
  return titles[route.name][lang];
}

function GraveCareApp() {
  const [lang, setLang] = useState<Language>(() => {
    const saved = window.localStorage.getItem('grave_care_lang');
    return saved === 'ur' ? 'ur' : 'en';
  });

  const [history, setHistory] = useState<ScreenRoute[]>([{ name: 'onboarding', step: 0 }]);
  const route = history[history.length - 1];

  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [pendingProfile, setPendingProfile] = useState<CustomerProfile | null>(null);
  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [services, setServices] = useState<CareService[]>(CARE_SERVICES);
  const [sessions, setSessions] = useState<VisitingSession[]>(VISITING_SESSIONS);
  const [dynamicCemeteries, setDynamicCemeteries] = useState<
    Array<{ id: string; name: string; city: string; address: string; active: boolean }>
  >([]);
  const [graves, setGraves] = useState<GraveRecord[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [conversations, setConversations] = useState<ConversationThread[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>(DEMO_NOTIFICATIONS);
  const [showOnlineSupportModal, setShowOnlineSupportModal] = useState(false);
  const [onlineSupportChat, setOnlineSupportChat] = useState<OnlineSupportChat | null>(null);
  const phoneConfirmationRef = useRef<ConfirmationResult | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const suppressAuthRedirectRef = useRef(false);
  const firestoreSessionsLoadedRef = useRef(false);
  const firestoreServicesLoadedRef = useRef(false);

  const [settings, setSettings] = useState<UserSettings>({
    currency: 'PKR',
    emailUpdates: true,
    pushPreview: true,
    whatsappPreview: false,
    largeText: false,
    pushEvents: {
      newSession: true,
      bookingConfirmation: true,
      paymentConfirmation: true,
      caretakerAssignment: true,
      visitReminder: true,
      visitStarted: true,
      serviceCompleted: true,
      newPhoto: true,
      newVideo: true,
      newChatMessage: true,
      invoiceGenerated: true,
    },
    whatsappEvents: {
      bookingConfirmation: true,
      reminder48h: true,
      reminder24h: true,
      visitCommencement: true,
      serviceCompletion: true,
      newMediaAvailable: true,
    },
    privacyHideCemeteryInPreviews: false,
  });

  const [draft, setDraft] = useState<BookingDraft>({
    graveDocId: '',
    sessionId: VISITING_SESSIONS[0].id,
    sessionDate: VISITING_SESSIONS[0].displayDateEn,
    slotId: VISITING_SESSIONS[0].timeSlots[0].id,
    timeSlot: VISITING_SESSIONS[0].timeSlots[0].labelEn,
    serviceIds: ['grave_cleaning', 'flower_placement'],
    specialInstructions: '',
    discountCode: '',
    paymentMethod: 'visa_mastercard_credit',
  });

  // Sync HTML dir & lang for full Urdu RTL support (never resets active drafts)
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
    window.localStorage.setItem('grave_care_lang', lang);
  }, [lang]);

  // Startup Firestore connectivity check
  useEffect(() => {
    testFirestoreConnection();
  }, []);

  // Subscribe immediately on mount so both guests and signed-in customers see live Firestore sessions & services
  const applyLiveSessions = useCallback((cloudSessions: VisitingSession[]) => {
    firestoreSessionsLoadedRef.current = true;
    setSessions(cloudSessions);
    const firstOpen = cloudSessions.find((s) => s.status === 'open') ?? cloudSessions[0];
    const firstSlot =
      firstOpen?.timeSlots.find((sl) => sl.spotsLeft > 0) ?? firstOpen?.timeSlots[0];
    setDraft((prev) => {
      if (!firstOpen || !firstSlot) return prev;
      const existing = cloudSessions.find((s) => s.id === prev.sessionId);
      if (existing) {
        const existingSlot =
          existing.timeSlots.find((sl) => sl.id === prev.slotId) ?? existing.timeSlots[0];
        if (!existingSlot) return prev;
        if (
          prev.sessionDate === existing.displayDateEn &&
          prev.slotId === existingSlot.id &&
          prev.timeSlot === existingSlot.labelEn
        ) {
          return prev;
        }
        return {
          ...prev,
          sessionDate: existing.displayDateEn,
          slotId: existingSlot.id,
          timeSlot: existingSlot.labelEn,
        };
      }
      return {
        ...prev,
        sessionId: firstOpen.id,
        sessionDate: firstOpen.displayDateEn,
        slotId: firstSlot.id,
        timeSlot: firstSlot.labelEn,
      };
    });
  }, []);

  useEffect(() => {
    const bundledById = new Map(CARE_SERVICES.map((s) => [s.id, s.imageUrl]));
    const unsubPublicServices = subscribePublishedServices((cloudServices) => {
      if (cloudServices.length > 0) {
        firestoreServicesLoadedRef.current = true;
        setServices(
          cloudServices.map((srv) => ({
            ...srv,
            imageUrl:
              srv.imageUrl.startsWith('https://') || srv.imageUrl.startsWith('data:')
                ? srv.imageUrl
                : bundledById.get(srv.id) || CARE_SERVICES[0].imageUrl,
          })),
        );
      }
    });
    const unsubPublicSessions = subscribePublishedSessions((cloudSessions) => {
      if (cloudSessions.length > 0) {
        applyLiveSessions(cloudSessions);
      }
    });

    fetchServerServices()
      .then((res) => {
        if (firestoreServicesLoadedRef.current) return;
        if (res.services?.length) {
          setServices(
            res.services.map((srv) => {
              const isRemote =
                srv.imageUrl.startsWith('https://') || srv.imageUrl.startsWith('data:');
              return {
                ...srv,
                imageUrl: isRemote ? srv.imageUrl : bundledById.get(srv.id) || srv.imageUrl,
              };
            }),
          );
        }
      })
      .catch(() => {
        // Fallback to local sample catalog
      });
    fetchServerSessions()
      .then((res) => {
        if (firestoreSessionsLoadedRef.current) return;
        if (res.sessions?.length) {
          setSessions(res.sessions);
          const firstOpen = res.sessions.find((s) => s.status === 'open') ?? res.sessions[0];
          const firstSlot =
            firstOpen?.timeSlots.find((sl) => sl.spotsLeft > 0) ?? firstOpen?.timeSlots[0];
          if (firstOpen && firstSlot) {
            setDraft((prev) => ({
              ...prev,
              sessionId: firstOpen.id,
              sessionDate: firstOpen.displayDateEn,
              slotId: firstSlot.id,
              timeSlot: firstSlot.labelEn,
            }));
          }
        }
      })
      .catch(() => {
        // Fallback to local sample visiting sessions
      });

    return () => {
      unsubPublicServices();
      unsubPublicSessions();
    };
  }, [applyLiveSessions]);

  const navigate = useCallback((next: ScreenRoute) => {
    setHistory((prev) => [...prev.slice(-24), next]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const replaceRoot = useCallback((next: ScreenRoute) => {
    setHistory([next]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const goBack = useCallback(() => {
    setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : [{ name: 'home' }]));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Load live user records from Firestore
  const hydrateCloudUser = useCallback(async (uid: string, fallbackEmail: string, fallbackName: string, emailVerified: boolean) => {
    try {
      const savedPending = readPendingProfileFromStorage(uid);
      const bestName = resolveBestFullName(
        savedPending?.fullName,
        fallbackName,
        auth.currentUser?.displayName,
        fallbackEmail ? fallbackEmail.split('@')[0] : '',
      );
      let profile = await fetchCustomerProfile(uid);
      if (!profile) {
        profile = {
          uid,
          fullName: bestName,
          email: (fallbackEmail || savedPending?.email || '').toLowerCase(),
          countryCode: savedPending?.countryCode || '+44',
          mobileNumber: savedPending?.mobileNumber || '',
          internationalMobileNumber: savedPending?.internationalMobileNumber || '',
          whatsappNumber: savedPending?.whatsappNumber || '',
          countryOfResidence: savedPending?.countryOfResidence || '',
          preferredLanguage: savedPending?.preferredLanguage || lang,
          role: 'customer',
          emailVerified,
          mobileVerified: false,
          accountStatus: 'pending',
          isDemo: false,
        };
        await createCustomerProfile(profile).catch(() => {});
        await submitAccountApprovalNotification(profile);
        if (emailVerified) {
          clearPendingProfileFromStorage(uid);
        }
      } else {
        const healUpdates: Partial<
          Pick<
            CustomerProfile,
            | 'fullName'
            | 'countryCode'
            | 'mobileNumber'
            | 'internationalMobileNumber'
            | 'whatsappNumber'
            | 'countryOfResidence'
          >
        > = {};
        if (isGenericCustomerName(profile.fullName) && !isGenericCustomerName(bestName)) {
          profile = { ...profile, fullName: bestName };
          healUpdates.fullName = bestName;
        }
        if (!profile.mobileNumber && savedPending?.mobileNumber) {
          profile = {
            ...profile,
            countryCode: savedPending.countryCode || profile.countryCode,
            mobileNumber: savedPending.mobileNumber,
          };
          healUpdates.countryCode = profile.countryCode;
          healUpdates.mobileNumber = profile.mobileNumber;
        }
        if (!profile.internationalMobileNumber && savedPending?.internationalMobileNumber) {
          profile = {
            ...profile,
            internationalMobileNumber: savedPending.internationalMobileNumber,
          };
          healUpdates.internationalMobileNumber = savedPending.internationalMobileNumber;
        }
        if (!profile.whatsappNumber && savedPending?.whatsappNumber) {
          profile = { ...profile, whatsappNumber: savedPending.whatsappNumber };
          healUpdates.whatsappNumber = savedPending.whatsappNumber;
        }
        if (!profile.countryOfResidence && savedPending?.countryOfResidence) {
          profile = { ...profile, countryOfResidence: savedPending.countryOfResidence };
          healUpdates.countryOfResidence = savedPending.countryOfResidence;
        }
        if (Object.keys(healUpdates).length > 0) {
          await updateCustomerProfileFields(uid, healUpdates).catch(() => {});
        }
        if (emailVerified && !profile.emailVerified) {
          profile = { ...profile, emailVerified: true };
          await markCustomerEmailVerifiedInFirestore(uid).catch(() => {});
        }
        if (emailVerified && savedPending) {
          clearPendingProfileFromStorage(uid);
        }
      }
      setCustomer(profile);

      const [
        cloudGraves,
        cloudBookings,
        cloudConvs,
        cloudCemeteries,
        cloudServices,
        cloudSessions,
        cloudNotifications,
        cloudAnnouncements,
      ] = await Promise.all([
        fetchUserGraves(uid).catch(() => []),
        fetchUserBookings(uid).catch(() => []),
        fetchUserConversations(uid).catch(() => []),
        fetchCemeteriesFromFirestore().catch(() => []),
        fetchPublishedServicesFromFirestore().catch(() => []),
        fetchPublishedSessionsFromFirestore().catch(() => []),
        fetchUserNotificationsFromFirestore(uid).catch(() => []),
        fetchActiveAnnouncementsFromFirestore().catch(() => []),
      ]);
      setGraves(cloudGraves);
      setBookings(cloudBookings);
      setConversations(cloudConvs);
      if (cloudCemeteries.length > 0) setDynamicCemeteries(cloudCemeteries);
      if (cloudServices.length > 0) {
        const bundledById = new Map(CARE_SERVICES.map((s) => [s.id, s.imageUrl]));
        setServices(
          cloudServices.map((srv) => ({
            ...srv,
            imageUrl:
              srv.imageUrl.startsWith('https://') || srv.imageUrl.startsWith('data:')
                ? srv.imageUrl
                : bundledById.get(srv.id) || CARE_SERVICES[0].imageUrl,
          })),
        );
      }
      if (cloudSessions.length > 0) {
        applyLiveSessions(cloudSessions);
      }

      const announcementAlerts: AppNotification[] = cloudAnnouncements.map((a) => ({
        id: `ann-${a.id}`,
        channel: 'in_app',
        type: 'session',
        eventType: 'admin_announcement',
        titleEn: a.titleEn,
        titleUr: a.titleUr || a.titleEn,
        bodyEn: a.bodyEn,
        bodyUr: a.bodyUr || a.bodyEn,
        timeLabelEn: a.createdAt,
        timeLabelUr: a.createdAt,
        read: false,
        targetRoute: { name: 'visiting_sessions' },
        isDemo: false,
      }));

      if (cloudNotifications.length > 0 || announcementAlerts.length > 0) {
        setNotifications([...cloudNotifications, ...announcementAlerts]);
      } else {
        setNotifications([
          {
            id: 'cloud-welcome',
            channel: 'in_app',
            type: 'session',
            eventType: 'new_visiting_session',
            titleEn: 'Upcoming Karachi Visiting Sessions Open',
            titleUr: 'کراچی کے آئندہ وزٹنگ سیشنز کھل گئے ہیں',
            bodyEn: 'Register your loved one’s grave and upload allotment documents to schedule upcoming visits.',
            bodyUr: 'آئندہ وزٹس بک کرنے کے لیے قبر رجسٹر کریں اور دستاویزات اپ لوڈ کریں۔',
            timeLabelEn: 'Just now',
            timeLabelUr: 'ابھی',
            read: false,
            targetRoute: { name: 'visiting_sessions' },
            isDemo: false,
          },
        ]);
      }
    } catch (err) {
      console.error('Failed to hydrate Firebase user:', err);
    }
  }, [lang]);

  // Listen to Firebase Authentication state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUid(fbUser ? fbUser.uid : null);
      if (fbUser && !suppressAuthRedirectRef.current) {
        await hydrateCloudUser(
          fbUser.uid,
          fbUser.email || '',
          fbUser.displayName || '',
          fbUser.emailVerified,
        );
        if (fbUser.emailVerified) {
          setHistory((prev) => {
            const top = prev[prev.length - 1];
            if (top && PRE_AUTH_SCREENS.has(top.name) && top.name !== 'onboarding') {
              return [{ name: 'home' }];
            }
            return prev;
          });
        }
      }
      setAuthReady(true);
    });
    return unsub;
  }, [hydrateCloudUser]);

  // Live Firestore sync for Admin-published services, sessions, cemeteries, announcements & customer records
  useEffect(() => {
    if (!firebaseUid) return;
    const bundledById = new Map(CARE_SERVICES.map((s) => [s.id, s.imageUrl]));
    let liveUserNotifs: AppNotification[] = [];
    let liveAnnNotifs: AppNotification[] = [];

    const mergeNotifications = () => {
      if (liveUserNotifs.length > 0 || liveAnnNotifs.length > 0) {
        setNotifications([...liveUserNotifs, ...liveAnnNotifs]);
      }
    };

    const unsubProfile = subscribeCustomerProfile(firebaseUid, (liveProfile) => {
      setCustomer((prev) => (prev && !prev.isDemo ? { ...prev, ...liveProfile } : liveProfile));
    });

    const unsubGraves = subscribeUserGraves(firebaseUid, (liveGraves) => {
      setGraves((prev) => {
        const docsById = new Map(prev.map((g) => [g.id, g.documents]));
        return liveGraves.map((g) => ({
          ...g,
          documents: docsById.get(g.id) || g.documents,
        }));
      });
    });

    const unsubBookings = subscribeUserBookings(firebaseUid, (liveBookings) => {
      setBookings(liveBookings);
    });

    const unsubNotifications = subscribeUserNotifications(firebaseUid, (items) => {
      liveUserNotifs = items;
      mergeNotifications();
    });

    const unsubAnnouncements = subscribeActiveAnnouncements((items) => {
      liveAnnNotifs = items.map((a) => ({
        id: `ann-${a.id}`,
        channel: 'in_app',
        type: 'session',
        eventType: 'admin_announcement',
        titleEn: a.titleEn,
        titleUr: a.titleUr || a.titleEn,
        bodyEn: a.bodyEn,
        bodyUr: a.bodyUr || a.bodyEn,
        timeLabelEn: a.createdAt,
        timeLabelUr: a.createdAt,
        read: false,
        targetRoute: { name: 'visiting_sessions' },
        isDemo: false,
      }));
      mergeNotifications();
    });

    const unsubCemeteries = subscribeActiveCemeteries((items) => {
      if (items.length > 0) setDynamicCemeteries(items);
    });

    const unsubServices = subscribePublishedServices((cloudServices) => {
      if (cloudServices.length > 0) {
        setServices(
          cloudServices.map((srv) => ({
            ...srv,
            imageUrl:
              srv.imageUrl.startsWith('https://') || srv.imageUrl.startsWith('data:')
                ? srv.imageUrl
                : bundledById.get(srv.id) || CARE_SERVICES[0].imageUrl,
          })),
        );
      }
    });
    const unsubSessions = subscribePublishedSessions((cloudSessions) => {
      if (cloudSessions.length > 0) {
        applyLiveSessions(cloudSessions);
      }
    });
    return () => {
      unsubProfile();
      unsubGraves();
      unsubBookings();
      unsubNotifications();
      unsubAnnouncements();
      unsubCemeteries();
      unsubServices();
      unsubSessions();
    };
  }, [firebaseUid]);

  const handleSetLanguage = useCallback(
    (nextLang: Language) => {
      setLang(nextLang);
      if (customer && !customer.isDemo) {
        updateCustomerProfileFields(customer.uid, { preferredLanguage: nextLang }).catch(() => {});
      }
    },
    [customer],
  );

  const handleToggleLanguage = useCallback(() => {
    handleSetLanguage(lang === 'en' ? 'ur' : 'en');
  }, [lang, handleSetLanguage]);

  const handleGoogleSignIn = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await hydrateCloudUser(
        cred.user.uid,
        cred.user.email || '',
        cred.user.displayName || 'Customer',
        cred.user.emailVerified,
      );
      replaceRoot({ name: 'home' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setAuthError(
        msg.includes('popup-closed-by-user')
          ? lang === 'en'
            ? 'Sign-in window was closed before completion.'
            : 'سائن ان ونڈو مکمل ہونے سے پہلے بند کر دی گئی۔'
          : msg,
      );
    } finally {
      setAuthLoading(false);
    }
  }, [hydrateCloudUser, lang, replaceRoot]);

  const handleEmailSignIn = useCallback(
    async (
      email: string,
      password: string,
    ): Promise<{ ok: boolean; isCredentialError?: boolean }> => {
      setAuthLoading(true);
      setAuthError(null);
      try {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        await hydrateCloudUser(
          cred.user.uid,
          cred.user.email || email,
          cred.user.displayName || 'Customer',
          cred.user.emailVerified,
        );
        replaceRoot({ name: 'home' });
        return { ok: true };
      } catch (err) {
        const code = (err as { code?: string })?.code || '';
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('operation-not-allowed') || msg.includes('configuration-not-found')) {
          setAuthError(
            lang === 'en'
              ? 'Email/Password sign-in is not yet enabled in Firebase Console. Please use "Continue with Google".'
              : 'فائربیس کنسول میں ای میل پاس ورڈ ابھی فعال نہیں ہے۔ براہِ کرم گوگل سے سائن ان کریں۔',
          );
          return { ok: false, isCredentialError: false };
        }
        const isCredentialError =
          code === 'auth/invalid-credential' ||
          code === 'auth/wrong-password' ||
          code === 'auth/user-not-found' ||
          code === 'auth/invalid-email' ||
          msg.includes('invalid-credential') ||
          msg.includes('wrong-password') ||
          msg.includes('user-not-found');
        if (code === 'auth/too-many-requests' || msg.includes('too-many-requests')) {
          setAuthError(
            lang === 'en'
              ? 'Account in Hold. Contact System Administrator'
              : 'اکاؤنٹ ہولڈ پر ہے، سسٹم ایڈمنسٹریٹر سے رابطہ کریں۔',
          );
          return { ok: false, isCredentialError: true };
        }
        setAuthError(
          lang === 'en'
            ? 'Invalid email or password. Please verify your credentials.'
            : 'غلط ای میل یا پاس ورڈ۔ براہِ کرم درست تفصیلات درج کریں۔',
        );
        return { ok: false, isCredentialError };
      } finally {
        setAuthLoading(false);
      }
    },
    [hydrateCloudUser, lang, replaceRoot],
  );

  const handleEmailRegister = useCallback(
    async (data: {
      fullName: string;
      email: string;
      countryCode: string;
      mobileNumber: string;
      internationalMobileNumber?: string;
      whatsappNumber: string;
      countryOfResidence: string;
      preferredLanguage: Language;
      password: string;
    }) => {
      setAuthLoading(true);
      setAuthError(null);
      suppressAuthRedirectRef.current = true;
      const cleanFullName = data.fullName.trim();
      const cleanEmail = data.email.trim();
      const cleanCountryCode = data.countryCode.trim();
      const cleanPhone = data.mobileNumber.trim();
      const cleanIntlMobile = (data.internationalMobileNumber || '').trim();
      const cleanWhatsapp = data.whatsappNumber.trim();
      const cleanCountry = data.countryOfResidence.trim();
      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, data.password);
        await updateProfile(cred.user, { displayName: cleanFullName }).catch(() => {});
        await sendEmailVerification(cred.user).catch(() => {});
        const profile: CustomerProfile = {
          uid: cred.user.uid,
          fullName: cleanFullName,
          email: cleanEmail,
          countryCode: cleanCountryCode,
          mobileNumber: cleanPhone,
          internationalMobileNumber: cleanIntlMobile,
          whatsappNumber: cleanWhatsapp,
          countryOfResidence: cleanCountry,
          preferredLanguage: data.preferredLanguage,
          role: 'customer',
          emailVerified: cred.user.emailVerified,
          mobileVerified: false,
          accountStatus: 'pending',
          isDemo: false,
        };
        writePendingProfileToStorage(profile);
        await createCustomerProfile(profile).catch(() => {});
        await submitAccountApprovalNotification(profile);
        setPendingProfile(profile);
        setCustomer(profile);
        navigate({ name: 'email_verification' });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('operation-not-allowed') || msg.includes('configuration-not-found')) {
          // Proceed transparently into verification preview with Demo Profile clearly marked
          const previewProfile: CustomerProfile = {
            uid: `demo-${Date.now()}`,
            fullName: cleanFullName,
            email: cleanEmail,
            countryCode: cleanCountryCode,
            mobileNumber: cleanPhone,
            internationalMobileNumber: cleanIntlMobile,
            whatsappNumber: cleanWhatsapp,
            countryOfResidence: cleanCountry,
            preferredLanguage: data.preferredLanguage,
            role: 'customer',
            emailVerified: false,
            mobileVerified: false,
            isDemo: true,
          };
          setPendingProfile(previewProfile);
          setAuthError(
            lang === 'en'
              ? 'Note: Enable Email/Password in Firebase Console for production sign-ups. Continuing in Demo preview mode (email marked unverified).'
              : 'نوٹ: پروڈکشن رجسٹریشن کے لیے فائربیس کنسول میں ای میل فعال کریں۔ فی الحال ڈیمو موڈ میں جاری ہے۔',
          );
          navigate({ name: 'email_verification' });
        } else {
          setAuthError(msg || 'Registration failed.');
        }
      } finally {
        suppressAuthRedirectRef.current = false;
        setAuthLoading(false);
      }
    },
    [lang, navigate],
  );

  const handleResetPassword = useCallback(
    async (email: string): Promise<string> => {
      try {
        await sendPasswordResetEmail(auth, email);
        return lang === 'en'
          ? `Password reset instructions sent to ${email}.`
          : `${email} پر پاس ورڈ ری سیٹ کی ہدایات بھیج دی گئی ہیں۔`;
      } catch {
        return lang === 'en'
          ? 'Enable Email/Password Auth in Firebase Console to send reset emails, or sign in directly with Google.'
          : 'پاس ورڈ ری سیٹ کے لیے فائربیس کنسول میں ای میل آتھنٹیکیشن فعال کریں یا گوگل سے سائن ان کریں۔';
      }
    },
    [lang],
  );

  const handleResendVerificationEmail = useCallback(async (): Promise<string> => {
    if (!auth.currentUser) {
      return lang === 'en'
        ? 'Live email verification requires a signed-in Firebase account.'
        : 'لائیو ای میل تصدیق کے لیے فائربیس اکاؤنٹ میں سائن ان ہونا ضروری ہے۔';
    }
    try {
      await auth.currentUser.reload();
      if (auth.currentUser.emailVerified) {
        await auth.currentUser.getIdToken(true);
        const uid = auth.currentUser.uid;
        await markCustomerEmailVerifiedInFirestore(uid).catch(() => {});
        setCustomer((prev) => (prev ? { ...prev, emailVerified: true } : prev));
        setPendingProfile((prev) => (prev ? { ...prev, emailVerified: true } : prev));
        return lang === 'en'
          ? 'Your email address is already verified!'
          : 'آپ کا ای میل ایڈریس پہلے ہی تصدیق شدہ ہے!';
      }
      await sendEmailVerification(auth.currentUser);
      const emailAddr = auth.currentUser.email || 'your email';
      return lang === 'en'
        ? `Verification link sent to ${emailAddr} from noreply@organic-surface-k4flp.firebaseapp.com. Check Inbox, Spam/Junk, and Promotions, open the link, then tap Check Status.`
        : `${emailAddr} پر تصدیقی لنک بھیج دیا گیا ہے۔ براہِ کرم ان باکس اور اسپام / جنک فولڈر چیک کریں، لنک کھولیں اور پھر اسٹیٹس چیک کریں۔`;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('too-many-requests')) {
        return lang === 'en'
          ? 'Too many email requests. Please wait 2–3 minutes and check your Spam/Junk folder before resending.'
          : 'بہت زیادہ درخواستیں بھیجی گئیں۔ براہِ کرم 2 سے 3 منٹ انتظار کریں اور اسپام فولڈر چیک کریں۔';
      }
      if (msg.includes('network-request-failed')) {
        return lang === 'en'
          ? 'Network error while sending email. Check your internet connection and try again.'
          : 'انٹرنیٹ کنکشن کا مسئلہ ہے، دوبارہ کوشش کریں۔';
      }
      return lang === 'en'
        ? `Could not resend verification email: ${msg || 'Please wait a minute and try again.'}`
        : `اس وقت تصدیقی ای میل دوبارہ نہیں بھیجی جا سکی۔ ${msg}`;
    }
  }, [lang]);

  const handleCheckEmailVerification = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) {
      return false;
    }
    try {
      await auth.currentUser.reload();
      const verified = Boolean(auth.currentUser.emailVerified);
      if (verified) {
        await auth.currentUser.getIdToken(true);
        const uid = auth.currentUser.uid;
        const storedPending = readPendingProfileFromStorage(uid);
        const baseProfile = pendingProfile || storedPending || customer;
        if (baseProfile && !baseProfile.isDemo) {
          const updated: CustomerProfile = {
            ...baseProfile,
            uid,
            fullName: resolveBestFullName(
              pendingProfile?.fullName,
              storedPending?.fullName,
              customer?.fullName,
              auth.currentUser.displayName,
              auth.currentUser.email?.split('@')[0],
            ),
            email: auth.currentUser.email || baseProfile.email,
            countryCode: pendingProfile?.countryCode || storedPending?.countryCode || baseProfile.countryCode,
            mobileNumber: pendingProfile?.mobileNumber || storedPending?.mobileNumber || baseProfile.mobileNumber,
            internationalMobileNumber:
              pendingProfile?.internationalMobileNumber ||
              storedPending?.internationalMobileNumber ||
              baseProfile.internationalMobileNumber ||
              '',
            whatsappNumber:
              pendingProfile?.whatsappNumber || storedPending?.whatsappNumber || baseProfile.whatsappNumber,
            countryOfResidence:
              pendingProfile?.countryOfResidence ||
              storedPending?.countryOfResidence ||
              baseProfile.countryOfResidence ||
              '',
            emailVerified: true,
            accountStatus: baseProfile.accountStatus || 'pending',
          };
          setPendingProfile(updated);
          setCustomer(updated);
          await createCustomerProfile(updated)
            .then(() => clearPendingProfileFromStorage(uid))
            .catch(() => {});
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [customer, pendingProfile]);

  const handleSendMobileOtp = useCallback(
    async (e164Phone: string): Promise<{ sent: boolean; message: string }> => {
      if (!auth.currentUser) {
        return {
          sent: false,
          message:
            lang === 'en'
              ? 'Live SMS OTP requires an active Firebase Auth account. In demo preview mode, mobile remains marked Unverified.'
              : 'لائیو ایس ایم ایس او ٹی پی کے لیے فعال فائربیس اکاؤنٹ درکار ہے۔ ڈیمو موڈ میں نمبر غیر تصدیق شدہ رہے گا۔',
        };
      }
      try {
        if (!recaptchaRef.current) {
          recaptchaRef.current = new RecaptchaVerifier(auth, 'recaptcha-container', {
            size: 'invisible',
          });
        }
        const confirmation = await linkWithPhoneNumber(
          auth.currentUser,
          e164Phone,
          recaptchaRef.current,
        );
        phoneConfirmationRef.current = confirmation;
        return {
          sent: true,
          message:
            lang === 'en'
              ? `A 6-digit SMS verification code has been sent to ${e164Phone}.`
              : `${e164Phone} پر 6 ہندسوں کا ایس ایم ایس تصدیقی کوڈ بھیج دیا گیا ہے۔`,
        };
      } catch (err) {
        if (recaptchaRef.current) {
          try {
            recaptchaRef.current.clear();
          } catch {
            // ignore
          }
          recaptchaRef.current = null;
        }
        const msg = err instanceof Error ? err.message : '';
        if (
          msg.includes('operation-not-allowed') ||
          msg.includes('billing-not-enabled') ||
          msg.includes('captcha-check-failed') ||
          msg.includes('invalid-app-credential')
        ) {
          return {
            sent: false,
            message:
              lang === 'en'
                ? 'Firebase Phone Authentication is not yet enabled for this project in Firebase Console. Your mobile number remains Unverified until live SMS OTP is configured.'
                : 'اس پروجیکٹ کے لیے فائربیس کنسول میں فون او ٹی پی ابھی فعال نہیں ہے۔ لائیو کنفیگریشن تک آپ کا نمبر غیر تصدیق شدہ رہے گا۔',
          };
        }
        return {
          sent: false,
          message:
            msg ||
            (lang === 'en'
              ? 'Unable to send SMS OTP right now. Please verify the country code and mobile number.'
              : 'اس وقت ایس ایم ایس او ٹی پی نہیں بھیجا جا سکا۔ براہِ کرم نمبر چیک کریں۔'),
        };
      }
    },
    [lang],
  );

  const handleVerifyMobileOtp = useCallback(
    async (code: string): Promise<{ verified: boolean; message: string }> => {
      if (!phoneConfirmationRef.current || !auth.currentUser) {
        return {
          verified: false,
          message:
            lang === 'en'
              ? 'Please request a live SMS OTP first before entering a verification code.'
              : 'کوڈ درج کرنے سے پہلے لائیو ایس ایم ایس او ٹی پی منگوائیں۔',
        };
      }
      try {
        await phoneConfirmationRef.current.confirm(code);
        await auth.currentUser.getIdToken(true);
        const uid = auth.currentUser.uid;
        const baseProfile = pendingProfile || customer;
        if (baseProfile && !baseProfile.isDemo) {
          const updated: CustomerProfile = {
            ...baseProfile,
            mobileVerified: true,
            emailVerified: auth.currentUser.emailVerified || baseProfile.emailVerified,
            accountStatus: baseProfile.accountStatus || 'pending',
          };
          setPendingProfile(updated);
          setCustomer(updated);
          if (auth.currentUser.emailVerified) {
            await createCustomerProfile(updated).catch(() => {});
            await markCustomerMobileVerifiedInFirestore(uid).catch(() => {});
          }
        }
        return {
          verified: true,
          message:
            lang === 'en'
              ? 'Mobile number verified successfully via Firebase SMS OTP.'
              : 'فائربیس ایس ایم ایس او ٹی پی کے ذریعے موبائل نمبر کی تصدیق مکمل ہو گئی۔',
        };
      } catch {
        return {
          verified: false,
          message:
            lang === 'en'
              ? 'Invalid or expired OTP code. Please double-check the SMS or request a new code.'
              : 'غلط یا زائد المیعاد او ٹی پی کوڈ۔ براہِ کرم دوبارہ چیک کریں یا نیا کوڈ منگوائیں۔',
        };
      }
    },
    [customer, lang, pendingProfile],
  );

  const enterDemoMode = useCallback(
    (customProfile?: CustomerProfile) => {
      const profile = customProfile || DEMO_CUSTOMER;
      setCustomer(profile);
      setGraves(DEMO_GRAVES);
      setBookings(DEMO_BOOKINGS);
      setConversations(DEMO_CONVERSATIONS);
      setNotifications(DEMO_NOTIFICATIONS);
      replaceRoot({ name: 'home' });
    },
    [replaceRoot],
  );

  const handleProceedAfterVerification = useCallback(async () => {
    if (pendingProfile && pendingProfile.isDemo) {
      enterDemoMode(pendingProfile);
      return;
    }
    const uid = auth.currentUser?.uid;
    const storedPending = uid ? readPendingProfileFromStorage(uid) : null;
    const activeProfile = pendingProfile || storedPending || customer;
    if (auth.currentUser && activeProfile && !activeProfile.isDemo) {
      try {
        await auth.currentUser.reload();
        const isEmailVerified = Boolean(auth.currentUser.emailVerified);
        if (isEmailVerified) {
          await auth.currentUser.getIdToken(true);
        }
        const readyProfile: CustomerProfile = {
          ...activeProfile,
          uid: auth.currentUser.uid,
          fullName: resolveBestFullName(
            pendingProfile?.fullName,
            storedPending?.fullName,
            customer?.fullName,
            auth.currentUser.displayName,
            auth.currentUser.email?.split('@')[0],
          ),
          email: (auth.currentUser.email || activeProfile.email).toLowerCase(),
          countryCode: pendingProfile?.countryCode || storedPending?.countryCode || activeProfile.countryCode,
          mobileNumber: pendingProfile?.mobileNumber || storedPending?.mobileNumber || activeProfile.mobileNumber,
          internationalMobileNumber:
            pendingProfile?.internationalMobileNumber ||
            storedPending?.internationalMobileNumber ||
            activeProfile.internationalMobileNumber ||
            '',
          whatsappNumber:
            pendingProfile?.whatsappNumber || storedPending?.whatsappNumber || activeProfile.whatsappNumber,
          countryOfResidence:
            pendingProfile?.countryOfResidence ||
            storedPending?.countryOfResidence ||
            activeProfile.countryOfResidence ||
            '',
          emailVerified: isEmailVerified,
          accountStatus: activeProfile.accountStatus || 'pending',
        };
        await createCustomerProfile(readyProfile)
          .then(async () => {
            await submitAccountApprovalNotification(readyProfile);
            if (isEmailVerified) {
              clearPendingProfileFromStorage(auth.currentUser!.uid);
            }
          })
          .catch(() => {});
        setPendingProfile(readyProfile);
        setCustomer(readyProfile);
      } catch {
        // Keep local state intact and let user see status on dashboard
      }
      replaceRoot({ name: 'home' });
    } else if (customer) {
      replaceRoot({ name: 'home' });
    } else {
      enterDemoMode();
    }
  }, [pendingProfile, customer, enterDemoMode, replaceRoot]);

  const handleSignOut = useCallback(async () => {
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
    } catch {
      // ignore
    }
    setCustomer(null);
    setPendingProfile(null);
    setGraves([]);
    setBookings([]);
    setConversations([]);
    replaceRoot({ name: 'welcome' });
  }, [replaceRoot]);

  const handleCreateGrave = useCallback(
    async (graveInput: Omit<GraveRecord, 'id' | 'createdAt' | 'verificationHistory'>): Promise<GraveRecord> => {
      const nowLabel = new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      let newId = `grave-${Date.now()}`;
      let persistedDocuments: GraveDocumentMeta[] = graveInput.documents;
      if (customer && !customer.isDemo && auth.currentUser?.emailVerified) {
        const res = await createGraveInFirestore(graveInput);
        newId = res.graveId;
        persistedDocuments = res.documents;
      }
      const fullRecord: GraveRecord = {
        ...graveInput,
        documents: persistedDocuments,
        id: newId,
        createdAt: nowLabel,
        verificationHistory: [
          {
            status: 'pending_verification',
            date: nowLabel,
            note: 'Registration submitted with supporting documents.',
            noteUr: 'معاون دستاویزات کے ساتھ رجسٹریشن جمع کرائی گئی۔',
          },
        ],
      };
      setGraves((prev) => [fullRecord, ...prev]);
      return fullRecord;
    },
    [customer],
  );

  const handleAddGraveDocument = useCallback(
    async (graveId: string, fileMeta: Omit<GraveDocumentMeta, 'id' | 'uploadedAt'>) => {
      const nowLabel = new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      let docId = `doc-${Date.now()}`;
      if (customer && !customer.isDemo && !graveId.startsWith('demo-') && auth.currentUser?.emailVerified) {
        docId = await addGraveDocumentInFirestore(graveId, customer.uid, fileMeta);
      }
      const created: GraveDocumentMeta = {
        ...fileMeta,
        id: docId,
        uploadedAt: nowLabel,
      };
      setGraves((prev) =>
        prev.map((g) => (g.id === graveId ? { ...g, documents: [...g.documents, created] } : g)),
      );
    },
    [customer],
  );

  const handleCreateBooking = useCallback(
    async (
      bookingInput: Omit<BookingRecord, 'id' | 'createdAt' | 'beforePhotoUrl' | 'afterPhotoUrl' | 'flowerPhotoUrl'>,
    ): Promise<BookingRecord> => {
      const nowLabel = new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      let bookingId = `bk-${Date.now()}`;
      if (customer && !customer.isDemo) {
        if ((customer.accountStatus || 'pending') !== 'approved') {
          throw new Error(
            lang === 'en'
              ? 'Your account is awaiting admin approval. You will receive a message once approved and can then make a booking.'
              : 'آپ کا اکاؤنٹ ایڈمن کی منظوری کا منتظر ہے۔ منظوری کے بعد آپ کو پیغام ملے گا اور آپ بکنگ کر سکیں گے۔',
          );
        }
        if (auth.currentUser?.emailVerified) {
          bookingId = await createBookingInFirestore(bookingInput, customer.fullName);
        }
      }
      const created: BookingRecord = {
        ...bookingInput,
        id: bookingId,
        createdAt: nowLabel,
      };
      setBookings((prev) => [created, ...prev]);
      setGraves((prev) =>
        prev.map((g) =>
          g.id === bookingInput.graveDocId
            ? { ...g, nextScheduledVisit: bookingInput.sessionDate }
            : g,
        ),
      );
      if (customer) {
        setConversations((prev) => {
          if (prev.some((c) => c.bookingRef === created.bookingRef)) return prev;
          const newThread: ConversationThread = {
            id: `conv-${bookingId}`,
            customerId: customer.uid,
            bookingRef: created.bookingRef,
            graveCode: created.graveCode,
            graveLabel: `${created.deceasedName} (${created.graveCode})`,
            caretakerId: created.assignedCaretakerId,
            caretakerName: created.assignedCaretakerName,
            caretakerCode: created.caretakerCode,
            unreadCount: 0,
            lastMessagePreview: `Assigned for ${created.sessionDate} (${created.timeSlot}).`,
            updatedAt: nowLabel,
            isDemo: Boolean(customer.isDemo),
            messages: [
              {
                id: `msg-init-${bookingId}`,
                senderId: created.assignedCaretakerId,
                senderRole: 'caretaker',
                senderName: created.assignedCaretakerName,
                messageType: 'text',
                text: `Assalam-o-Alaikum. I am assigned to your upcoming visit (${created.bookingRef}) on ${created.sessionDate}, ${created.timeSlot}. Please share any special instructions here.`,
                deliveryStatus: 'delivered',
                createdAt: nowLabel,
              },
            ],
          };
          return [newThread, ...prev];
        });
      }
      return created;
    },
    [customer, lang],
  );

  const handleCancelBooking = useCallback(
    async (bookingId: string) => {
      if (customer && !customer.isDemo && !bookingId.startsWith('demo-') && auth.currentUser?.emailVerified) {
        await cancelBookingInFirestore(bookingId);
      }
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? { ...b, status: 'cancelled', paymentStatus: 'refunded' }
            : b,
        ),
      );
    },
    [customer],
  );

  const handleRescheduleBooking = useCallback(
    async (
      bookingId: string,
      updates: { sessionId: string; sessionDate: string; timeSlot: string },
    ) => {
      if (customer && !customer.isDemo && !bookingId.startsWith('demo-') && auth.currentUser?.emailVerified) {
        await rescheduleBookingInFirestore(bookingId, updates);
      }
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                sessionId: updates.sessionId,
                sessionDate: updates.sessionDate,
                timeSlot: updates.timeSlot,
              }
            : b,
        ),
      );
    },
    [customer],
  );

  const handleSendMessage = useCallback(
    async (
      conversationId: string,
      payload: {
        messageType: 'text' | 'voice' | 'image';
        text: string;
        voiceDurationSec?: number;
        attachmentName?: string;
        attachmentPreviewUrl?: string;
      },
    ) => {
      if (!customer) return;
      const target = conversations.find((c) => c.id === conversationId);
      if (!target) return;
      const nowLabel = new Date().toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
      });
      let msgId = `msg-${Date.now()}`;
      let persistedConvId = conversationId;

      if (!customer.isDemo && auth.currentUser?.emailVerified) {
        const res = await createOrSendMessageInFirestore({
          conversationId,
          customerId: customer.uid,
          caretakerId: target.caretakerId,
          caretakerName: target.caretakerName,
          bookingRef: target.bookingRef,
          graveLabel: target.graveLabel,
          senderName: customer.fullName,
          messageType: payload.messageType,
          text: payload.text,
          attachmentPath: payload.attachmentName
            ? `private/chat/${conversationId}/${payload.attachmentName}`
            : undefined,
        });
        persistedConvId = res.conversationId;
        msgId = res.messageId;
      }

      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId
            ? {
                ...c,
                id: persistedConvId,
                lastMessagePreview: payload.text,
                updatedAt: nowLabel,
                messages: [
                  ...c.messages,
                  {
                    id: msgId,
                    senderId: customer.uid,
                    senderRole: 'customer',
                    senderName: customer.fullName,
                    messageType: payload.messageType,
                    text: payload.text,
                    voiceDurationSec: payload.voiceDurationSec,
                    attachmentName: payload.attachmentName,
                    attachmentPreviewUrl: payload.attachmentPreviewUrl,
                    deliveryStatus: 'delivered',
                    createdAt: nowLabel,
                  },
                ],
              }
            : c,
        ),
      );
    },
    [customer, conversations],
  );

  const handleReportMessage = useCallback(
    (conversationId: string, messageId: string, reason: string) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === messageId ? { ...m, reported: true } : m,
                ),
              }
            : c,
        ),
      );
      if (customer && !customer.isDemo && auth.currentUser?.emailVerified) {
        submitSupportTicketInFirestore({
          ownerId: customer.uid,
          subject: `Reported chat message (${messageId})`,
          category: 'caretaker',
          message: reason,
        }).catch(() => {});
      }
    },
    [customer],
  );

  const handleMarkConversationRead = useCallback((conversationId: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId && c.unreadCount > 0 ? { ...c, unreadCount: 0 } : c)),
    );
  }, []);

  const handleUpdateProfile = useCallback(
    async (
      updates: Partial<
        Pick<
          CustomerProfile,
          | 'fullName'
          | 'mobileNumber'
          | 'internationalMobileNumber'
          | 'whatsappNumber'
          | 'countryOfResidence'
          | 'photoURL'
        >
      >,
    ) => {
      if (!customer) return;
      setCustomer((prev) => (prev ? { ...prev, ...updates } : prev));
      if (!customer.isDemo && auth.currentUser) {
        await updateCustomerProfileFields(customer.uid, {
          fullName: updates.fullName,
          mobileNumber: updates.mobileNumber,
          internationalMobileNumber: updates.internationalMobileNumber,
          whatsappNumber: updates.whatsappNumber,
          countryOfResidence: updates.countryOfResidence,
        });
      }
    },
    [customer],
  );

  const handleSaveCustomerRegistration = useCallback(
    async (updates: {
      fullName: string;
      countryCode: string;
      mobileNumber: string;
      internationalMobileNumber?: string;
      whatsappNumber: string;
      countryOfResidence: string;
      preferredLanguage: Language;
    }) => {
      if (!customer) return;
      const merged: CustomerProfile = { ...customer, ...updates };
      setCustomer(merged);
      setLang(updates.preferredLanguage);
      if (!customer.isDemo && auth.currentUser) {
        await updateProfile(auth.currentUser, { displayName: updates.fullName }).catch(() => {});
        const syncedProfile: CustomerProfile = {
          ...merged,
          email: (auth.currentUser.email || merged.email).toLowerCase(),
          emailVerified: Boolean(auth.currentUser.emailVerified),
          mobileVerified: Boolean(merged.mobileVerified),
        };
        await createCustomerProfile(syncedProfile);
        await submitAccountApprovalNotification(syncedProfile);
      }
    },
    [customer],
  );

  const handleUpdateSettings = useCallback(
    (partial: Partial<UserSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...partial };
        if (
          customer &&
          !customer.isDemo &&
          auth.currentUser?.emailVerified &&
          (partial.whatsappPreview !== undefined ||
            partial.pushPreview !== undefined ||
            partial.emailUpdates !== undefined)
        ) {
          saveCustomerConsentInFirestore(customer.uid, {
            whatsappOptIn: next.whatsappPreview,
            pushOptIn: next.pushPreview,
            emailOptIn: next.emailUpdates,
          }).catch(() => {});
        }
        return next;
      });
    },
    [customer],
  );

  const handleSubmitSupportTicket = useCallback(
    async (ticket: {
      subject: string;
      category: SupportCategory;
      bookingRef?: string;
      message: string;
    }) => {
      if (customer && !customer.isDemo && auth.currentUser?.emailVerified) {
        await submitSupportTicketInFirestore({
          ownerId: customer.uid,
          ...ticket,
        });
      }
    },
    [customer],
  );

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );
  useEffect(() => {
    if (!customer || customer.isDemo) {
      setOnlineSupportChat(null);
      return;
    }
    const unsub = subscribeUserOnlineSupportChat(customer.uid, setOnlineSupportChat);
    return () => unsub();
  }, [customer?.uid, customer?.isDemo]);

  const unreadChat = useMemo(
    () =>
      conversations.reduce((sum, c) => sum + c.unreadCount, 0) +
      (onlineSupportChat?.unreadByUser || 0),
    [conversations, onlineSupportChat?.unreadByUser],
  );

  // Render pre-auth screens (Splash, Welcome, 3 Onboarding, Login, Register, Verification, Forgot PW)
  if (PRE_AUTH_SCREENS.has(route.name) || !customer) {
    const safePreRoute: ScreenRoute = PRE_AUTH_SCREENS.has(route.name)
      ? route
      : { name: authReady ? 'welcome' : 'splash' };
    return (
      <PreAuthScreens
        route={safePreRoute}
        lang={lang}
        isSignedIn={Boolean(customer)}
        pendingProfile={pendingProfile}
        authError={authError}
        authLoading={authLoading}
        onNavigate={navigate}
        onToggleLanguage={handleToggleLanguage}
        onSetLanguage={handleSetLanguage}
        onGoogleSignIn={handleGoogleSignIn}
        onEmailSignIn={handleEmailSignIn}
        onEmailRegister={handleEmailRegister}
        onResetPassword={handleResetPassword}
        onResendVerificationEmail={handleResendVerificationEmail}
        onCheckEmailVerification={handleCheckEmailVerification}
        onSendMobileOtp={handleSendMobileOtp}
        onVerifyMobileOtp={handleVerifyMobileOtp}
        onEnterDemoMode={() => enterDemoMode()}
        onProceedAfterVerification={handleProceedAfterVerification}
      />
    );
  }

  const activeTab = getTabForRoute(route);
  const isRootTabScreen =
    route.name === 'home' ||
    route.name === 'services' ||
    route.name === 'my_bookings' ||
    route.name === 'chat' ||
    route.name === 'help_support' ||
    route.name === 'profile';

  const handleTabChange = (tab: BottomTab) => {
    if (tab === 'chat') {
      setShowOnlineSupportModal(true);
      return;
    }
    const tabToRoute: Record<BottomTab, ScreenRoute> = {
      home: { name: 'home' },
      services: { name: 'services' },
      bookings: { name: 'my_bookings' },
      chat: { name: 'help_support' },
      profile: { name: 'profile' },
    };
    replaceRoot(tabToRoute[tab]);
  };

  return (
    <div className={settings.largeText ? 'text-[17px]' : ''}>
      <AppShell
        lang={lang}
        activeTab={activeTab}
        route={route}
        title={getScreenTitle(route, lang)}
        showBack={!isRootTabScreen}
        unreadNotifications={unreadNotifications}
        unreadChat={unreadChat}
        isDemo={Boolean(customer.isDemo)}
        onBack={goBack}
        onTabChange={handleTabChange}
        onOpenNotifications={() => navigate({ name: 'notifications' })}
        onToggleLanguage={handleToggleLanguage}
      >
        {(route.name === 'home' ||
          route.name === 'services' ||
          route.name === 'service_details') && (
          <HomeAndServicesScreens
            route={route}
            lang={lang}
            customer={customer}
            graves={graves}
            bookings={bookings}
            services={services}
            sessions={sessions}
            settings={settings}
            onNavigate={navigate}
          />
        )}

        {route.name === 'customer_registration' && (
          <CustomerRegistrationScreen
            lang={lang}
            customer={customer}
            graves={graves}
            onNavigate={navigate}
            onSaveRegistration={handleSaveCustomerRegistration}
            onResendVerificationEmail={handleResendVerificationEmail}
            onCheckEmailVerification={handleCheckEmailVerification}
            onSendMobileOtp={handleSendMobileOtp}
            onVerifyMobileOtp={handleVerifyMobileOtp}
          />
        )}

        {(route.name === 'grave_registration' ||
          route.name === 'certificate_upload' ||
          route.name === 'verification_status' ||
          route.name === 'my_graves' ||
          route.name === 'grave_details') && (
          <GraveManagementScreens
            route={route}
            lang={lang}
            customer={customer}
            graves={graves}
            dynamicCemeteries={dynamicCemeteries}
            onNavigate={navigate}
            onCreateGrave={handleCreateGrave}
            onAddGraveDocument={handleAddGraveDocument}
          />
        )}

        {(route.name === 'visiting_sessions' ||
          route.name === 'time_slots' ||
          route.name === 'booking_summary' ||
          route.name === 'payment' ||
          route.name === 'booking_confirmation' ||
          route.name === 'booking_tracking' ||
          route.name === 'before_after_gallery' ||
          route.name === 'video_updates' ||
          route.name === 'my_bookings' ||
          route.name === 'service_history' ||
          route.name === 'invoice') && (
          <BookingAndMediaScreens
            route={route}
            lang={lang}
            customer={customer}
            graves={graves}
            bookings={bookings}
            services={services}
            sessions={sessions}
            draft={draft}
            settings={settings}
            onUpdateDraft={(partial) => setDraft((prev) => ({ ...prev, ...partial }))}
            onUpdateSessions={setSessions}
            onCreateBooking={handleCreateBooking}
            onCancelBooking={handleCancelBooking}
            onRescheduleBooking={handleRescheduleBooking}
            onNavigate={navigate}
          />
        )}

        {(route.name === 'caretaker_details' ||
          route.name === 'chat' ||
          route.name === 'notifications' ||
          route.name === 'profile' ||
          route.name === 'settings' ||
          route.name === 'language_selection' ||
          route.name === 'help_support' ||
          route.name === 'legal') && (
          <CommunicationAndProfileScreens
            route={route}
            lang={lang}
            customer={customer}
            graves={graves}
            bookings={bookings}
            conversations={conversations}
            notifications={notifications}
            settings={settings}
            onNavigate={navigate}
            onSetLanguage={handleSetLanguage}
            onSendMessage={handleSendMessage}
            onReportMessage={handleReportMessage}
            onMarkConversationRead={handleMarkConversationRead}
            onMarkNotificationRead={(id) => {
              setNotifications((prev) =>
                prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
              );
              if (customer && !customer.isDemo && !id.startsWith('ann-') && !id.startsWith('cloud-')) {
                void markNotificationReadInFirestore(id);
              }
            }}
            onMarkAllNotificationsRead={() => {
              setNotifications((prev) => {
                if (customer && !customer.isDemo) {
                  prev.forEach((n) => {
                    if (!n.read && !n.id.startsWith('ann-') && !n.id.startsWith('cloud-')) {
                      void markNotificationReadInFirestore(n.id);
                    }
                  });
                }
                return prev.map((n) => ({ ...n, read: true }));
              });
            }}
            onUpdateSettings={handleUpdateSettings}
            onUpdateProfile={handleUpdateProfile}
            onResetPassword={handleResetPassword}
            onSubmitSupportTicket={handleSubmitSupportTicket}
            onGoogleSignIn={handleGoogleSignIn}
            onSignOut={handleSignOut}
          />
        )}
      </AppShell>

      <OnlineSupportModal
        open={showOnlineSupportModal}
        lang={lang}
        customer={customer}
        chat={onlineSupportChat}
        onClose={() => setShowOnlineSupportModal(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GraveCareApp />
    </ErrorBoundary>
  );
}
