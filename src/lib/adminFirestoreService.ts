import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  type Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth, db } from './firebase';
import {
  type AdditionalChargeConfig,
  type AdditionalChargePricingMode,
  normalizeServiceCategory,
  PROPOSED_CARE_SERVICES,
  RECOMMENDED_ADDITIONAL_CHARGES,
} from '../data/servicesCatalog';
import { requestAuthorizedGatewayRefund } from './apiClient';
import { formatSessionDateEn, formatSessionDateUr } from './sessionDates';
import {
  AccountStatus,
  AdminAnnouncement,
  AdminAuditLog,
  AdminCaretaker,
  AdminCemetery,
  AdminCustomerConsent,
  AdminNavSection,
  AdminNotificationRecord,
  AdminPaymentRecord,
  AdminPermissionsMap,
  AdminSettings,
  AdminSupportTicket,
  BookingRecord,
  BookingServiceSnapshot,
  BookingStatus,
  CareService,
  CustomerProfile,
  DelegatedAdminRecord,
  ExpenseHead,
  ExpenseRecord,
  GraveDocumentMeta,
  GraveRecord,
  PaymentRefundEntry,
  PaymentStatus,
  PublicCustomerReview,
  ServicePriceHistoryEntry,
  SessionNotificationSummary,
  VerificationStatus,
  VisitingSession,
} from '../types/app';

export interface FinancialSummary {
  grossCollectionsPkr: number;
  refundsTotalPkr: number;
  netRevenuePkr: number;
  totalExpensesPkr: number;
  operatingSurplusPkr: number;
  pendingPaymentsPkr: number;
  pendingPaymentsCount: number;
  failedPaymentsCount: number;
  successfulPaymentsCount: number;
  refundedPaymentsCount: number;
  expenseCount: number;
  expenseByHead: {
    headId: string;
    headName: string;
    totalPkr: number;
    count: number;
    pct: number;
  }[];
}

export function getMonthKeyFromMs(ms: number): string {
  if (!ms || Number.isNaN(ms)) return '';
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getExpenseMonthKey(e: ExpenseRecord): string {
  if (e.expenseDate && /^\d{4}-\d{2}/.test(e.expenseDate)) {
    return e.expenseDate.slice(0, 7);
  }
  const parsed = e.expenseDate ? Date.parse(e.expenseDate) : e.createdAtMs;
  return getMonthKeyFromMs(Number.isNaN(parsed) ? e.createdAtMs : parsed);
}

/**
 * Strict accounting engine:
 * - Uses payments and expenses as completely separate data sources.
 * - NEVER counts pending, processing, or failed payments as revenue.
 * - Separates Gross Payment Collections, Refunds, Net Revenue, Operating Expenses, and Operating Surplus/Deficit.
 */
export function computeFinancialSummary(
  payments: AdminPaymentRecord[],
  expenses: ExpenseRecord[],
  monthKey?: string,
): FinancialSummary {
  const filteredPayments = monthKey
    ? payments.filter((p) => getMonthKeyFromMs(p.createdAtMs) === monthKey)
    : payments;

  const filteredExpenses = monthKey
    ? expenses.filter((e) => getExpenseMonthKey(e) === monthKey)
    : expenses;

  let grossCollectionsPkr = 0;
  let refundsTotalPkr = 0;
  let pendingPaymentsPkr = 0;
  let pendingPaymentsCount = 0;
  let failedPaymentsCount = 0;
  let successfulPaymentsCount = 0;
  let refundedPaymentsCount = 0;

  for (const p of filteredPayments) {
    if (p.status === 'successful') {
      grossCollectionsPkr += p.amountPkr;
      successfulPaymentsCount += 1;
    } else if (p.status === 'refunded') {
      grossCollectionsPkr += p.amountPkr;
      const refundedAmt =
        typeof p.refundAmountPkr === 'number' && p.refundAmountPkr > 0
          ? Math.min(p.refundAmountPkr, p.amountPkr)
          : p.amountPkr;
      refundsTotalPkr += refundedAmt;
      refundedPaymentsCount += 1;
    } else if (p.status === 'partially_refunded') {
      grossCollectionsPkr += p.amountPkr;
      const refundedAmt =
        typeof p.refundAmountPkr === 'number' && p.refundAmountPkr > 0
          ? Math.min(p.refundAmountPkr, p.amountPkr)
          : 0;
      refundsTotalPkr += refundedAmt;
      refundedPaymentsCount += 1;
    } else if (p.status === 'pending' || p.status === 'processing') {
      pendingPaymentsPkr += p.amountPkr;
      pendingPaymentsCount += 1;
    } else if (p.status === 'failed') {
      failedPaymentsCount += 1;
    }
  }

  const netRevenuePkr = Math.max(0, grossCollectionsPkr - refundsTotalPkr);

  let totalExpensesPkr = 0;
  const headMap = new Map<string, { headId: string; headName: string; totalPkr: number; count: number }>();

  for (const e of filteredExpenses) {
    totalExpensesPkr += e.amountPkr;
    const key = e.expenseHeadId || e.expenseHeadName || 'uncategorized';
    const existing = headMap.get(key) || {
      headId: e.expenseHeadId,
      headName: e.expenseHeadName || 'Uncategorized',
      totalPkr: 0,
      count: 0,
    };
    existing.totalPkr += e.amountPkr;
    existing.count += 1;
    headMap.set(key, existing);
  }

  const expenseByHead = Array.from(headMap.values())
    .sort((a, b) => b.totalPkr - a.totalPkr)
    .map((row) => ({
      ...row,
      pct: totalExpensesPkr > 0 ? Math.round((row.totalPkr / totalExpensesPkr) * 100) : 0,
    }));

  return {
    grossCollectionsPkr,
    refundsTotalPkr,
    netRevenuePkr,
    totalExpensesPkr,
    operatingSurplusPkr: netRevenuePkr - totalExpensesPkr,
    pendingPaymentsPkr,
    pendingPaymentsCount,
    failedPaymentsCount,
    successfulPaymentsCount,
    refundedPaymentsCount,
    expenseCount: filteredExpenses.length,
    expenseByHead,
  };
}

export const STANDARD_GRAVE_CARE_EXPENSE_HEADS: { code: string; name: string; description: string }[] = [
  { code: 'EXP-CTK', name: 'Caretaker Payments', description: 'Service personnel payments' },
  { code: 'EXP-TRN', name: 'Transportation', description: 'Travel and fuel' },
  { code: 'EXP-FLW', name: 'Flowers Purchase', description: 'Fresh flowers' },
  { code: 'EXP-CLN', name: 'Cleaning Supplies', description: 'Maintenance material' },
  { code: 'EXP-EQP', name: 'Equipment', description: 'Tools and equipment' },
  { code: 'EXP-MKT', name: 'Marketing', description: 'Advertising' },
  { code: 'EXP-TEC', name: 'Software & Hosting', description: 'Technology expenses' },
  { code: 'EXP-COM', name: 'Communication', description: 'Phone and internet' },
  { code: 'EXP-OFF', name: 'Office Expenses', description: 'General administration' },
  { code: 'EXP-MSC', name: 'Miscellaneous', description: 'Other expenses' },
];

export const AUTHORIZED_ADMIN_EMAIL = 'iMFaisalHussain@gmail.com';
export const AUTHORIZED_ADMIN_EMAILS = [
  'iMFaisalHussain@gmail.com',
  'admin@orionfx.net',
];

export function isAuthorizedAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return AUTHORIZED_ADMIN_EMAILS.some((allowed) => allowed.toLowerCase() === normalized);
}

export const ADMIN_SECTION_CATALOG: Array<{ id: AdminNavSection; label: string; group: string }> = [
  { id: 'overview', label: 'Dashboard Overview', group: 'Core' },
  { id: 'users', label: 'Manage Users', group: 'Core' },
  { id: 'services', label: 'Manage Services', group: 'Operations' },
  { id: 'sessions', label: 'Upcoming Visiting Sessions', group: 'Operations' },
  { id: 'bookings', label: 'Manage Bookings', group: 'Operations' },
  { id: 'cemeteries', label: 'Manage Cemeteries', group: 'Operations' },
  { id: 'caretakers', label: 'Manage Caretakers', group: 'Operations' },
  { id: 'grave_verification', label: 'Grave Verification', group: 'Operations' },
  { id: 'payments', label: 'Manage Payments', group: 'Finance' },
  { id: 'expenses', label: 'Expenses', group: 'Finance' },
  { id: 'expense_heads', label: 'Expense Heads', group: 'Finance' },
  { id: 'reports', label: 'Reports & Analytics', group: 'Finance' },
  { id: 'notifications', label: 'Notifications & Announcements', group: 'Communication' },
  { id: 'support', label: 'Customer Support', group: 'Communication' },
  { id: 'landing_content', label: 'Website Content', group: 'Website & System' },
  { id: 'settings', label: 'Admin Settings', group: 'Website & System' },
];

export interface AdminAccessContext {
  allowed: boolean;
  isSuperAdmin: boolean;
  permissions: AdminPermissionsMap;
}

export async function getCurrentAdminAccess(
  uid: string,
  email: string | null | undefined,
): Promise<AdminAccessContext> {
  if (isAuthorizedAdminEmail(email)) {
    return { allowed: true, isSuperAdmin: true, permissions: {} };
  }
  try {
    const [snapAdmins, snapAdminUsers] = await Promise.all([
      getDoc(doc(db, 'admins', uid)).catch(() => null),
      getDoc(doc(db, 'admin_users', uid)).catch(() => null),
    ]);
    if (snapAdmins && snapAdmins.exists()) {
      return { allowed: true, isSuperAdmin: true, permissions: {} };
    }
    if (snapAdminUsers && snapAdminUsers.exists() && snapAdminUsers.data()?.active !== false) {
      const rawPerms = (snapAdminUsers.data()?.permissions || {}) as Record<
        string,
        { read?: boolean; edit?: boolean }
      >;
      const normalized: AdminPermissionsMap = {};
      for (const sec of ADMIN_SECTION_CATALOG) {
        const entry = rawPerms[sec.id];
        if (entry && (entry.read || entry.edit)) {
          normalized[sec.id] = {
            read: Boolean(entry.read || entry.edit),
            edit: Boolean(entry.edit),
          };
        }
      }
      const hasAny = Object.keys(normalized).length > 0;
      return {
        allowed: hasAny,
        isSuperAdmin: false,
        permissions: normalized,
      };
    }
    return { allowed: false, isSuperAdmin: false, permissions: {} };
  } catch {
    return { allowed: false, isSuperAdmin: false, permissions: {} };
  }
}

export async function checkIsAdminAccount(uid: string, email: string | null | undefined): Promise<boolean> {
  const access = await getCurrentAdminAccess(uid, email);
  return access.allowed;
}

/**
 * Lightweight real-time admin synchronization watcher:
 * Listens for live mobile registrations, graves, bookings, payments, and support tickets
 * and triggers a debounced refresh (skipping initial mount snapshots to conserve quota).
 */
export function subscribeAdminLiveUpdates(onRemoteChange: () => void): Unsubscribe {
  const watchedCollections = [
    'customers',
    'graves',
    'bookings',
    'payments',
    'supportTickets',
    'notifications',
    'public_reviews',
    'admin_users',
  ];
  let timer: number | null = null;
  const trigger = () => {
    if (timer !== null) window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = null;
      onRemoteChange();
    }, 650);
  };

  const unsubs = watchedCollections.map((colName) => {
    let initialized = false;
    return onSnapshot(
      query(collection(db, colName), limit(25)),
      () => {
        if (!initialized) {
          initialized = true;
          return;
        }
        trigger();
      },
      () => {
        // Non-blocking if rules deny or offline
      },
    );
  });

  return () => {
    if (timer !== null) window.clearTimeout(timer);
    for (const u of unsubs) u();
  };
}

function formatDate(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  if (typeof ts === 'string' && ts.trim()) return ts;
  return '—';
}

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function clamp(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

export interface AdminDashboardSnapshot {
  users: CustomerProfile[];
  customerConsents: AdminCustomerConsent[];
  graves: GraveRecord[];
  certificates: (GraveDocumentMeta & { graveDocId?: string })[];
  services: CareService[];
  additionalCharges: AdditionalChargeConfig[];
  sessions: VisitingSession[];
  bookings: BookingRecord[];
  payments: AdminPaymentRecord[];
  expenseHeads: ExpenseHead[];
  expenses: ExpenseRecord[];
  cemeteries: AdminCemetery[];
  caretakers: AdminCaretaker[];
  notifications: AdminNotificationRecord[];
  announcements: AdminAnnouncement[];
  supportTickets: AdminSupportTicket[];
  pendingReviews: PublicCustomerReview[];
  adminUsers: DelegatedAdminRecord[];
  auditLogs: AdminAuditLog[];
  settings: AdminSettings;
}

const DEFAULT_ADMIN_SETTINGS: AdminSettings = {
  businessName: 'Grave Care Pakistan',
  defaultCurrency: 'PKR',
  taxRatePercent: 5,
  supportEmail: 'gravecaresupport@gmail.com',
  supportWhatsapp: '+92 300 0000000',
  autoApproveAccounts: false,
  updatedAt: '—',
};

async function safeGetDocs(collectionName: string, maxItems = 250) {
  try {
    return await getDocs(query(collection(db, collectionName), limit(maxItems)));
  } catch {
    return null;
  }
}

export async function fetchAllAdminData(): Promise<AdminDashboardSnapshot> {
  const [
    customersSnap,
    usersSnap,
    consentsSnap,
    gravesSnap,
    certsSnap,
    servicesSnap,
    additionalChargesSnap,
    sessionsSnap,
    bookingsSnap,
    paymentsSnap,
    expenseHeadsSnap,
    expensesSnap,
    cemeteriesSnap,
    caretakersSnap,
    notificationsSnap,
    announcementsSnap,
    ticketsSnapA,
    ticketsSnapB,
    reviewsSnap,
    adminUsersSnap,
    auditSnap,
    settingsSnap,
  ] = await Promise.all([
    safeGetDocs('customers', 300),
    safeGetDocs('users', 300),
    safeGetDocs('customer_consents', 300),
    safeGetDocs('graves', 300),
    safeGetDocs('grave_certificates', 300),
    safeGetDocs('services', 100),
    safeGetDocs('additional_charges', 100),
    safeGetDocs('visiting_sessions', 150),
    safeGetDocs('bookings', 300),
    safeGetDocs('payments', 300),
    safeGetDocs('expense_heads', 100),
    safeGetDocs('expenses', 300),
    safeGetDocs('cemeteries', 150),
    safeGetDocs('caretakers', 150),
    safeGetDocs('notifications', 300),
    safeGetDocs('announcements', 100),
    safeGetDocs('supportTickets', 200),
    safeGetDocs('support_tickets', 200),
    safeGetDocs('public_reviews', 100),
    safeGetDocs('admin_users', 200),
    safeGetDocs('audit_logs', 200),
    getDoc(doc(db, 'admin_settings', 'global')).catch(() => null),
  ]);

  // Merge customers + users by UID (customers takes precedence)
  const userMap = new Map<string, CustomerProfile>();
  const ingestUserSnap = (snap: Awaited<ReturnType<typeof safeGetDocs>>) => {
    if (!snap) return;
    for (const d of snap.docs) {
      const data = d.data();
      const uid = String(data.uid || d.id);
      if (userMap.has(uid)) continue;
      userMap.set(uid, {
        uid,
        fullName: String(data.fullName || 'Unnamed Customer'),
        email: String(data.email || ''),
        countryCode: String(data.countryCode || '+92'),
        mobileNumber: String(data.mobileNumber || ''),
        internationalMobileNumber: String(data.internationalMobileNumber || ''),
        whatsappNumber: String(data.whatsappNumber || ''),
        countryOfResidence: String(data.countryOfResidence || ''),
        preferredLanguage: data.preferredLanguage === 'ur' ? 'ur' : 'en',
        role: (data.role as CustomerProfile['role']) || 'customer',
        emailVerified: Boolean(data.emailVerified),
        mobileVerified: Boolean(data.mobileVerified),
        accountStatus: (data.accountStatus as AccountStatus) || 'pending',
        accountStatusNote: String(data.accountStatusNote || ''),
        reviewedBy: String(data.reviewedBy || ''),
        reviewedAt: data.reviewedAt ? formatDate(data.reviewedAt) : '',
        createdAt: formatDate(data.createdAt),
        createdAtMs: toMillis(data.createdAt),
        isDemo: false,
      });
    }
  };
  ingestUserSnap(customersSnap);
  ingestUserSnap(usersSnap);
  const users = Array.from(userMap.values()).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

  const customerConsents: AdminCustomerConsent[] = consentsSnap
    ? consentsSnap.docs.map((d) => {
        const data = d.data();
        return {
          ownerId: String(data.ownerId || d.id),
          whatsappOptIn: Boolean(data.whatsappOptIn),
          pushOptIn: Boolean(data.pushOptIn),
          emailOptIn: Boolean(data.emailOptIn),
          updatedAt: formatDate(data.updatedAt),
        };
      })
    : [];

  const certificates: (GraveDocumentMeta & { graveDocId?: string })[] = certsSnap
    ? certsSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId || ''),
          graveDocId: data.graveDocId ? String(data.graveDocId) : undefined,
          docType: (data.docType as GraveDocumentMeta['docType']) || 'grave_certificate',
          fileName: String(data.fileName || 'document'),
          mimeType: (data.mimeType as GraveDocumentMeta['mimeType']) || 'application/pdf',
          fileSizeBytes: Number(data.fileSizeBytes) || 0,
          storagePath: String(data.storagePath || ''),
          uploadedAt: formatDate(data.createdAt),
        };
      })
    : [];

  const certsByGrave = new Map<string, GraveDocumentMeta[]>();
  for (const cert of certificates) {
    if (!cert.graveDocId) continue;
    const arr = certsByGrave.get(cert.graveDocId) || [];
    arr.push(cert);
    certsByGrave.set(cert.graveDocId, arr);
  }

  const graves: GraveRecord[] = gravesSnap
    ? gravesSnap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            graveCode: String(data.graveCode || ''),
            registrationRef: String(data.registrationRef || ''),
            ownerId: String(data.ownerId || ''),
            deceasedFullName: String(data.deceasedFullName || ''),
            fatherOrSpouseName: String(data.fatherOrSpouseName || ''),
            dateOfBirth: String(data.dateOfBirth || ''),
            dateOfDeath: String(data.dateOfDeath || ''),
            gender: (data.gender as GraveRecord['gender']) || 'unspecified',
            relationship: String(data.relationship || ''),
            additionalInfo: String(data.additionalInfo || ''),
            country: String(data.country || 'Pakistan'),
            city: String(data.city || 'Karachi'),
            cemeteryName: String(data.cemeteryName || ''),
            cemeteryAddress: String(data.cemeteryAddress || ''),
            block: String(data.block || ''),
            section: String(data.section || ''),
            graveNumber: String(data.graveNumber || ''),
            rowNumber: String(data.rowNumber || ''),
            plotNumber: String(data.plotNumber || ''),
            nearbyLandmark: String(data.nearbyLandmark || ''),
            gpsCoordinates: String(data.gpsCoordinates || ''),
            verificationStatus: (data.verificationStatus as VerificationStatus) || 'pending_verification',
            reviewNote: String(data.reviewNote || ''),
            declarationAccepted: Boolean(data.declarationAccepted),
            lastMaintenanceDate: String(data.lastMaintenanceDate || ''),
            nextScheduledVisit: String(data.nextScheduledVisit || ''),
            documents: certsByGrave.get(d.id) || [],
            verificationHistory: [],
            createdAt: formatDate(data.createdAt),
            createdAtMs: toMillis(data.createdAt),
            isDemo: false,
          };
        })
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
    : [];

  const services: CareService[] = servicesSnap
    ? servicesSnap.docs
        .map((d, idx) => {
          const data = d.data();
          const rawHistory = Array.isArray(data.priceHistory) ? data.priceHistory : [];
          const priceHistory: ServicePriceHistoryEntry[] = rawHistory.map(
            (h: Record<string, unknown>) => ({
              version: Number(h.version) || 1,
              pricePkr: Number(h.pricePkr) || 0,
              additionalChargePkr: Number(h.additionalChargePkr) || 0,
              changedBy: String(h.changedBy || 'Admin'),
              changedAt: String(h.changedAt || '—'),
              reason: h.reason ? String(h.reason) : undefined,
            }),
          );
          return {
            id: d.id,
            serviceCode: String(data.serviceCode || d.id.toUpperCase()),
            category: normalizeServiceCategory(String(data.category || 'cleaning')),
            titleEn: String(data.titleEn || ''),
            titleUr: String(data.titleUr || ''),
            shortEn: String(data.shortEn || data.descriptionEn || ''),
            shortUr: String(data.shortUr || data.descriptionUr || ''),
            descriptionEn: String(data.descriptionEn || ''),
            descriptionUr: String(data.descriptionUr || ''),
            inclusionsEn: Array.isArray(data.inclusionsEn) ? data.inclusionsEn.map(String) : [],
            inclusionsUr: Array.isArray(data.inclusionsUr) ? data.inclusionsUr.map(String) : [],
            durationMinutes: Number(data.durationMinutes) || 40,
            pricePkr: Number(data.pricePkr) || 0,
            estimatedRangePkr: data.estimatedRangePkr ? String(data.estimatedRangePkr) : undefined,
            currency: 'PKR' as const,
            availabilityStatus: (data.availabilityStatus as CareService['availabilityStatus']) || 'available',
            publishStatus: (data.publishStatus as CareService['publishStatus']) || 'published',
            displayOrder: typeof data.displayOrder === 'number' ? data.displayOrder : idx + 1,
            version: Number(data.version) || 1,
            priceHistory,
            additionalChargePkr: Number(data.additionalChargePkr) || 0,
            additionalChargeLabelEn: data.additionalChargeLabelEn ? String(data.additionalChargeLabelEn) : '',
            additionalChargeLabelUr: data.additionalChargeLabelUr ? String(data.additionalChargeLabelUr) : '',
            samplePricing: Boolean(data.samplePricing),
            imageUrl: String(data.imageUrl || './src/assets/images/grave_after_care_1798215663699.jpg'),
            updatedAt: formatDate(data.updatedAt),
          };
        })
        .sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999))
    : [];

  const sessions: VisitingSession[] = sessionsSnap
    ? sessionsSnap.docs
        .map((d) => {
          const data = d.data();
          const publishStatus = (data.publishStatus as VisitingSession['publishStatus']) ||
            (data.status === 'closed' ? 'closed' : data.status === 'cancelled' ? 'cancelled' : 'published');
          const status = (data.status as VisitingSession['status']) || 'open';
          const rawSlots = Array.isArray(data.timeSlots) ? data.timeSlots : [];
          const timeSlots = rawSlots.map((sl: Record<string, unknown>, idx: number) => {
            const capacity = Number(sl.capacity) || 4;
            const bookedCount = Number(sl.bookedCount) || 0;
            const spotsLeft = Math.max(0, capacity - bookedCount);
            return {
              id: String(sl.id || `slot-${idx + 1}`),
              startTime: String(sl.startTime || '09:00'),
              endTime: String(sl.endTime || '09:30'),
              labelEn: String(sl.labelEn || `${sl.startTime || '09:00'}–${sl.endTime || '09:30'}`),
              labelUr: String(sl.labelUr || sl.labelEn || '09:00–09:30'),
              capacity,
              bookedCount,
              spotsLeft,
              available: spotsLeft > 0 && status === 'open' && publishStatus === 'published',
            };
          });
          const totalCapacity =
            Number(data.totalCapacity) || timeSlots.reduce((acc, sl) => acc + sl.capacity, 0);
          const slotsRemaining =
            typeof data.slotsRemaining === 'number'
              ? data.slotsRemaining
              : timeSlots.reduce((acc, sl) => acc + sl.spotsLeft, 0);
          const rawNotifSummary =
            data.notificationSummary && typeof data.notificationSummary === 'object'
              ? (data.notificationSummary as SessionNotificationSummary)
              : undefined;
          return {
            id: d.id,
            sessionCode: String(data.sessionCode || `SES-${d.id.slice(0, 6).toUpperCase()}`),
            title: String(data.title || `${data.cemeteryName || 'Karachi'} Visiting Session`),
            dateIso: String(data.dateIso || ''),
            displayDateEn: String(data.displayDateEn || data.dateIso || ''),
            displayDateUr: String(data.displayDateUr || data.displayDateEn || data.dateIso || ''),
            startTime: String(data.startTime || '09:00'),
            endTime: String(data.endTime || '13:00'),
            bookingOpensAt: String(data.bookingOpensAt || ''),
            bookingClosesAt: String(data.bookingClosesAt || ''),
            city: String(data.city || 'Karachi'),
            cemeteryName: String(data.cemeteryName || ''),
            cemeteryAddress: String(data.cemeteryAddress || ''),
            cemeteries: Array.isArray(data.cemeteries)
              ? data.cemeteries.map(String)
              : [String(data.cemeteryName || '')],
            totalCapacity,
            slotsRemaining,
            slotDurationMinutes: Number(data.slotDurationMinutes) || 30,
            availableServiceIds: Array.isArray(data.availableServiceIds)
              ? data.availableServiceIds.map(String)
              : [],
            description: String(data.description || ''),
            instructions: String(data.instructions || ''),
            imageUrl: data.imageUrl ? String(data.imageUrl) : '',
            caretakerTeam: String(data.caretakerTeam || 'Karachi Care Team'),
            publishStatus,
            status,
            cancellationReason: data.cancellationReason ? String(data.cancellationReason) : '',
            rescheduleNote: data.rescheduleNote ? String(data.rescheduleNote) : '',
            notifiedUserIds: Array.isArray(data.notifiedUserIds)
              ? data.notifiedUserIds.map(String)
              : [],
            notificationSummary: rawNotifSummary,
            timeSlots,
          };
        })
        .sort((a, b) => a.dateIso.localeCompare(b.dateIso))
    : [];

  const bookings: BookingRecord[] = bookingsSnap
    ? bookingsSnap.docs
        .map((d) => {
          const data = d.data();
          const rawSnaps = Array.isArray(data.serviceSnapshots) ? data.serviceSnapshots : [];
          const serviceSnapshots: BookingServiceSnapshot[] | undefined =
            rawSnaps.length > 0
              ? rawSnaps.map((sn: Record<string, unknown>) => ({
                  serviceId: String(sn.serviceId || ''),
                  serviceCode: String(sn.serviceCode || ''),
                  titleEn: String(sn.titleEn || ''),
                  titleUr: String(sn.titleUr || sn.titleEn || ''),
                  version: Number(sn.version) || 1,
                  pricePkr: Number(sn.pricePkr) || 0,
                  additionalChargePkr: Number(sn.additionalChargePkr) || 0,
                }))
              : undefined;
          return {
            id: d.id,
            bookingRef: String(data.bookingRef || ''),
            ownerId: String(data.ownerId || ''),
            graveDocId: String(data.graveDocId || ''),
            graveCode: String(data.graveCode || ''),
            deceasedName: String(data.deceasedName || ''),
            cemeteryName: String(data.cemeteryName || ''),
            city: String(data.city || 'Karachi'),
            sessionId: String(data.sessionId || ''),
            sessionDate: String(data.sessionDate || ''),
            timeSlot: String(data.timeSlot || ''),
            serviceIds: Array.isArray(data.serviceIds) ? data.serviceIds.map(String) : [],
            serviceNames: Array.isArray(data.serviceNames) ? data.serviceNames.map(String) : [],
            serviceSnapshots,
            subtotalPkr: typeof data.subtotalPkr === 'number' ? data.subtotalPkr : undefined,
            additionalChargesPkr:
              typeof data.additionalChargesPkr === 'number' ? data.additionalChargesPkr : undefined,
            additionalChargesLabel: data.additionalChargesLabel
              ? String(data.additionalChargesLabel)
              : undefined,
            taxPkr: typeof data.taxPkr === 'number' ? data.taxPkr : undefined,
            discountPkr: typeof data.discountPkr === 'number' ? data.discountPkr : undefined,
            discountCode: data.discountCode ? String(data.discountCode) : undefined,
            totalPkr: Number(data.totalPkr) || 0,
            specialInstructions: String(data.specialInstructions || ''),
            status: (data.status as BookingStatus) || 'booking_confirmed',
            paymentStatus: (data.paymentStatus as PaymentStatus) || 'pending',
            invoiceNumber: `INV-${String(data.bookingRef || d.id)}`,
            assignedCaretakerId: String(data.assignedCaretakerId || ''),
            assignedCaretakerName: String(data.assignedCaretakerName || 'Unassigned'),
            createdAt: formatDate(data.createdAt),
            isDemo: false,
            _ms: toMillis(data.createdAt),
          };
        })
        .sort((a, b) => b._ms - a._ms)
        .map(({ _ms: _unused, ...rest }) => rest)
    : [];

  const payments: AdminPaymentRecord[] = paymentsSnap
    ? paymentsSnap.docs
        .map((d) => {
          const data = d.data();
          const rawRefunds = Array.isArray(data.refundHistory) ? data.refundHistory : [];
          const refundHistory: PaymentRefundEntry[] = rawRefunds.map((rf: Record<string, unknown>) => ({
            refundRef: String(rf.refundRef || ''),
            amountPkr: Number(rf.amountPkr) || 0,
            reason: String(rf.reason || ''),
            processedBy: String(rf.processedBy || ''),
            processedAt: String(rf.processedAt || ''),
            gatewayStatus:
              rf.gatewayStatus === 'partially_refunded' ? 'partially_refunded' : 'refunded',
          }));
          return {
            id: d.id,
            paymentCode: String(data.paymentCode || `PAY-${d.id.slice(0, 8).toUpperCase()}`),
            ownerId: String(data.ownerId || ''),
            bookingId: String(data.bookingId || ''),
            bookingRef: data.bookingRef ? String(data.bookingRef) : undefined,
            graveId: data.graveId ? String(data.graveId) : undefined,
            graveCode: data.graveCode ? String(data.graveCode) : undefined,
            customerName: data.customerName ? String(data.customerName) : undefined,
            transactionRef: String(data.transactionRef || d.id),
            invoiceNumber: data.invoiceNumber
              ? String(data.invoiceNumber)
              : data.bookingRef
                ? `INV-${String(data.bookingRef)}`
                : undefined,
            amountPkr: Number(data.amountPkr) || 0,
            currency: (data.currency as AdminPaymentRecord['currency']) || 'PKR',
            method: data.method ? String(data.method) : 'Card / Gateway',
            gatewayProvider: data.gatewayProvider ? String(data.gatewayProvider) : 'Verified Gateway',
            gatewayVerified: Boolean(data.gatewayVerified ?? data.status === 'successful'),
            status: (data.status as AdminPaymentRecord['status']) || 'pending',
            refundAmountPkr:
              typeof data.refundAmountPkr === 'number' ? data.refundAmountPkr : undefined,
            refundRef: data.refundRef ? String(data.refundRef) : undefined,
            refundReason: data.refundReason ? String(data.refundReason) : undefined,
            refundedAt: data.refundedAt ? formatDate(data.refundedAt) : undefined,
            refundHistory,
            createdAt: formatDate(data.createdAt),
            createdAtMs: toMillis(data.createdAt),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs)
    : [];

  const expenseHeads: ExpenseHead[] = expenseHeadsSnap
    ? expenseHeadsSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          code: String(data.code || ''),
          name: String(data.name || ''),
          description: String(data.description || ''),
          active: Boolean(data.active),
          createdAt: formatDate(data.createdAt),
        };
      })
    : [];

  const expenses: ExpenseRecord[] = expensesSnap
    ? expensesSnap.docs
        .map((d) => {
          const data = d.data();
          const desc = String(data.description || data.referenceNote || '');
          return {
            id: d.id,
            expenseCode: String(data.expenseCode || `EXP-${d.id.slice(0, 6).toUpperCase()}`),
            expenseHeadId: String(data.expenseHeadId || ''),
            expenseHeadName: String(data.expenseHeadName || ''),
            title: String(data.title || desc.slice(0, 60) || 'Expense Entry'),
            amountPkr: Number(data.amountPkr) || 0,
            expenseDate: String(data.expenseDate || ''),
            paymentMethod: String(data.paymentMethod || 'Cash'),
            paidTo: String(data.paidTo || ''),
            referenceNumber: String(data.referenceNumber || ''),
            description: desc,
            referenceNote: String(data.referenceNote || desc),
            receiptFileName: data.receiptFileName ? String(data.receiptFileName) : undefined,
            receiptMimeType: data.receiptMimeType ? String(data.receiptMimeType) : undefined,
            receiptDataUrl: data.receiptDataUrl ? String(data.receiptDataUrl) : undefined,
            createdBy: String(data.createdBy || ''),
            addedByEmail: data.addedByEmail ? String(data.addedByEmail) : undefined,
            createdAt: formatDate(data.createdAt),
            createdAtMs: toMillis(data.createdAt) || toMillis(data.expenseDate),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs)
    : [];

  const cemeteries: AdminCemetery[] = cemeteriesSnap
    ? cemeteriesSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          cemeteryId: String(data.cemeteryId || d.id),
          name: String(data.name || ''),
          city: String(data.city || 'Karachi'),
          address: String(data.address || ''),
          sections: Array.isArray(data.sections) ? data.sections.map(String) : [],
          gpsLocation: data.gpsLocation ? String(data.gpsLocation) : '',
          active: Boolean(data.active),
          updatedAt: formatDate(data.updatedAt),
        };
      })
    : [];

  const caretakers: AdminCaretaker[] = caretakersSnap
    ? caretakersSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          caretakerCode: String(data.caretakerCode || ''),
          fullName: String(data.fullName || ''),
          city: String(data.city || 'Karachi'),
          phone: data.phone ? String(data.phone) : '',
          verificationStatus:
            (data.verificationStatus as AdminCaretaker['verificationStatus']) || 'verified',
          assignedCemeteries: Array.isArray(data.assignedCemeteries)
            ? data.assignedCemeteries.map(String)
            : [],
          active: Boolean(data.active),
          updatedAt: formatDate(data.updatedAt),
        };
      })
    : [];

  const notifications: AdminNotificationRecord[] = notificationsSnap
    ? notificationsSnap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId || ''),
            channel: (data.channel as AdminNotificationRecord['channel']) || 'in_app',
            eventType: String(data.eventType || 'system'),
            sessionId: data.sessionId ? String(data.sessionId) : undefined,
            templateName: data.templateName ? String(data.templateName) : undefined,
            titleEn: String(data.titleEn || ''),
            titleUr: data.titleUr ? String(data.titleUr) : undefined,
            bodyEn: String(data.bodyEn || ''),
            bodyUr: data.bodyUr ? String(data.bodyUr) : undefined,
            deliveryStatus:
              (data.deliveryStatus as AdminNotificationRecord['deliveryStatus']) ||
              (data.read ? 'read' : 'delivered'),
            failureReason: data.failureReason ? String(data.failureReason) : undefined,
            read: Boolean(data.read),
            createdAt: formatDate(data.createdAt),
            createdAtMs: toMillis(data.createdAt),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs)
    : [];

  const announcements: AdminAnnouncement[] = announcementsSnap
    ? announcementsSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          titleEn: String(data.titleEn || ''),
          titleUr: data.titleUr ? String(data.titleUr) : '',
          bodyEn: String(data.bodyEn || ''),
          bodyUr: data.bodyUr ? String(data.bodyUr) : '',
          audience: (data.audience as AdminAnnouncement['audience']) || 'all_customers',
          active: Boolean(data.active),
          createdAt: formatDate(data.createdAt),
        };
      })
    : [];

  const ticketMap = new Map<string, AdminSupportTicket>();
  const ingestTickets = (snap: Awaited<ReturnType<typeof safeGetDocs>>) => {
    if (!snap) return;
    for (const d of snap.docs) {
      if (ticketMap.has(d.id)) continue;
      const data = d.data();
      ticketMap.set(d.id, {
        id: d.id,
        ownerId: String(data.ownerId || ''),
        subject: String(data.subject || ''),
        category: (data.category as AdminSupportTicket['category']) || 'general_inquiry',
        bookingRef: data.bookingRef ? String(data.bookingRef) : undefined,
        message: String(data.message || ''),
        status: (data.status as AdminSupportTicket['status']) || 'open',
        adminReply: data.adminReply ? String(data.adminReply) : '',
        createdAt: formatDate(data.createdAt),
        createdAtMs: toMillis(data.createdAt),
      });
    }
  };
  ingestTickets(ticketsSnapA);
  ingestTickets(ticketsSnapB);
  const supportTickets = Array.from(ticketMap.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);

  const auditLogs: AdminAuditLog[] = auditSnap
    ? auditSnap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            actorId: String(data.actorId || ''),
            actorEmail: data.actorEmail ? String(data.actorEmail) : '',
            action: String(data.action || ''),
            resourcePath: String(data.resourcePath || ''),
            details: data.details ? String(data.details) : '',
            createdAt: formatDate(data.createdAt),
            createdAtMs: toMillis(data.createdAt),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs)
    : [];

  const settingsData = settingsSnap && settingsSnap.exists() ? settingsSnap.data() : null;
  const settings: AdminSettings = settingsData
    ? {
        businessName: String(settingsData.businessName || DEFAULT_ADMIN_SETTINGS.businessName),
        defaultCurrency:
          (settingsData.defaultCurrency as AdminSettings['defaultCurrency']) || 'PKR',
        taxRatePercent: Number(settingsData.taxRatePercent ?? 5),
        supportEmail: (() => {
          const rawEmail = String(settingsData.supportEmail || '').trim();
          if (!rawEmail || rawEmail.toLowerCase() === 'support@gravecare.pk') {
            return DEFAULT_ADMIN_SETTINGS.supportEmail;
          }
          return rawEmail;
        })(),
        supportWhatsapp: String(
          settingsData.supportWhatsapp || DEFAULT_ADMIN_SETTINGS.supportWhatsapp,
        ),
        autoApproveAccounts: Boolean(settingsData.autoApproveAccounts),
        updatedAt: formatDate(settingsData.updatedAt),
      }
    : DEFAULT_ADMIN_SETTINGS;

  const additionalCharges: AdditionalChargeConfig[] = additionalChargesSnap
    ? additionalChargesSnap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            code: String(data.code || d.id.toUpperCase()),
            nameEn: String(data.nameEn || 'Additional Charge'),
            nameUr: String(data.nameUr || ''),
            suggestedChargeLabel: String(data.suggestedChargeLabel || 'Quotation before work'),
            pricingMode: (data.pricingMode as AdditionalChargePricingMode) || 'range_pkr',
            amountPkr: Number(data.amountPkr) || 0,
            unitLabel: String(data.unitLabel || ''),
            notesEn: String(data.notesEn || ''),
            active: data.active !== false,
            displayOrder: Number(data.displayOrder) || 99,
            updatedAt: formatDate(data.updatedAt),
          };
        })
        .sort((a, b) => a.displayOrder - b.displayOrder)
    : [];

  const pendingReviews: PublicCustomerReview[] = reviewsSnap
    ? reviewsSnap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            displayName: String(data.displayName || 'Customer'),
            rating: Math.min(5, Math.max(1, Number(data.rating) || 5)),
            reviewText: String(data.reviewText || ''),
            serviceCategory: String(data.serviceCategory || 'Grave Care'),
            reviewDate: String(data.reviewDate || ''),
            approvedForPublic: Boolean(data.approvedForPublic),
            published: Boolean(data.published),
            createdAt: formatDate(data.createdAt),
            updatedAt: formatDate(data.updatedAt),
          };
        })
        .filter((r) => !r.approvedForPublic || !r.published)
        .sort((a, b) => b.reviewDate.localeCompare(a.reviewDate))
    : [];

  const adminUsers: DelegatedAdminRecord[] = adminUsersSnap
    ? adminUsersSnap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const rawPerms = (data.permissions || {}) as Record<
          string,
          { read?: boolean; edit?: boolean }
        >;
        const permissions: AdminPermissionsMap = {};
        for (const sec of ADMIN_SECTION_CATALOG) {
          const entry = rawPerms[sec.id];
          if (entry && (entry.read || entry.edit)) {
            permissions[sec.id] = {
              read: Boolean(entry.read || entry.edit),
              edit: Boolean(entry.edit),
            };
          }
        }
        return {
          uid: String(data.uid || d.id),
          email: String(data.email || ''),
          fullName: String(data.fullName || 'Delegated User'),
          role: 'delegated_admin',
          active: data.active !== false,
          permissions,
          updatedBy: String(data.updatedBy || ''),
          updatedAt: data.updatedAt ? formatDate(data.updatedAt) : '—',
        };
      })
    : [];

  return {
    users,
    customerConsents,
    graves,
    certificates,
    services,
    additionalCharges,
    sessions,
    bookings,
    payments,
    expenseHeads,
    expenses,
    cemeteries,
    caretakers,
    notifications,
    announcements,
    supportTickets,
    pendingReviews,
    adminUsers,
    auditLogs,
    settings,
  };
}

export async function appendAdminAuditLog(params: {
  actorId: string;
  actorEmail?: string;
  action: string;
  resourcePath: string;
  details?: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'audit_logs'), {
      actorId: clamp(params.actorId, 128),
      actorEmail: clamp(params.actorEmail, 180),
      action: clamp(params.action, 120),
      resourcePath: clamp(params.resourcePath, 240),
      details: clamp(params.details, 400),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit logging
  }
}

export async function sendAdminCustomerNotification(params: {
  ownerId: string;
  channel: 'push' | 'whatsapp' | 'in_app';
  eventType: string;
  sessionId?: string;
  templateName?: string;
  deliveryStatus?: AdminNotificationRecord['deliveryStatus'];
  failureReason?: string;
  titleEn: string;
  titleUr?: string;
  bodyEn: string;
  bodyUr?: string;
}): Promise<void> {
  const payload: Record<string, unknown> = {
    ownerId: clamp(params.ownerId, 128),
    channel: params.channel,
    eventType: clamp(params.eventType, 64),
    titleEn: clamp(params.titleEn, 140),
    titleUr: clamp(params.titleUr || params.titleEn, 160),
    bodyEn: clamp(params.bodyEn, 500),
    bodyUr: clamp(params.bodyUr || params.bodyEn, 500),
    deliveryStatus: params.deliveryStatus || 'delivered',
    read: false,
    createdAt: serverTimestamp(),
  };
  if (params.sessionId) payload.sessionId = clamp(params.sessionId, 128);
  if (params.templateName) payload.templateName = clamp(params.templateName, 96);
  if (params.failureReason) payload.failureReason = clamp(params.failureReason, 240);
  await addDoc(collection(db, 'notifications'), payload);
}

export async function markAdminNotificationRead(notificationId: string): Promise<void> {
  await updateDoc(doc(db, 'notifications', notificationId), {
    read: true,
    deliveryStatus: 'read',
  });
}

// -----------------------------------------------------------------------------
// 1. User Account Approval Workflow (Strictly Separate from Grave Verification)
// -----------------------------------------------------------------------------
export async function reviewCustomerAccount(params: {
  user: CustomerProfile;
  newStatus: AccountStatus;
  note: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const cleanNote = clamp(params.note, 500);
  const updatePayload = {
    accountStatus: params.newStatus,
    accountStatusNote: cleanNote,
    reviewedBy: clamp(params.adminEmail || params.adminUid, 128),
    reviewedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await Promise.all([
    updateDoc(doc(db, 'customers', params.user.uid), updatePayload).catch(() => {}),
    updateDoc(doc(db, 'users', params.user.uid), updatePayload).catch(() => {}),
  ]);

  const titles: Record<AccountStatus, { en: string; ur: string; bodyEn: string; bodyUr: string }> = {
    approved: {
      en: 'Account Successfully Approved',
      ur: 'آپ کا اکاؤنٹ کامیابی سے منظور ہو گیا ہے',
      bodyEn: 'Your account has been successfully approved. Now you can make a booking.',
      bodyUr: 'آپ کا اکاؤنٹ کامیابی سے منظور ہو گیا ہے، اب آپ بکنگ کر سکتے ہیں۔',
    },
    rejected: {
      en: 'Account Registration Rejected',
      ur: 'اکاؤنٹ رجسٹریشن مسترد کر دی گئی',
      bodyEn: cleanNote
        ? `Your account registration could not be approved. Reason: ${cleanNote}`
        : 'Your account registration could not be approved. Please contact support.',
      bodyUr: cleanNote
        ? `آپ کا اکاؤنٹ منظور نہ ہو سکا۔ وجہ: ${cleanNote}`
        : 'آپ کا اکاؤنٹ منظور نہ ہو سکا۔ براہِ کرم سپورٹ سے رابطہ کریں۔',
    },
    info_requested: {
      en: 'Additional Information Requested for Your Account',
      ur: 'آپ کے اکاؤنٹ کے لیے مزید معلومات درکار ہیں',
      bodyEn: cleanNote
        ? `Our team requires additional details to approve your account: ${cleanNote}`
        : 'Please update your profile details so our team can complete your account review.',
      bodyUr: cleanNote
        ? `اکاؤنٹ کی منظوری کے لیے درج ذیل معلومات درکار ہیں: ${cleanNote}`
        : 'براہِ کرم اپنے پروفائل کی تفصیلات مکمل کریں۔',
    },
    pending: {
      en: 'Account Moved to Pending Review',
      ur: 'اکاؤنٹ دوبارہ جائزے میں ہے',
      bodyEn: 'Your customer account status is currently pending administrative review.',
      bodyUr: 'آپ کا اکاؤنٹ فی الحال انتظامی جائزے کے مراحل میں ہے۔',
    },
    suspended: {
      en: 'Account Temporarily Suspended',
      ur: 'آپ کا اکاؤنٹ عارضی طور پر معطل کر دیا گیا ہے',
      bodyEn: cleanNote
        ? `Your account has been suspended by administration. Reason: ${cleanNote}`
        : 'Your account has been temporarily suspended. Please contact Grave Care support for assistance.',
      bodyUr: cleanNote
        ? `انتظامیہ نے آپ کا اکاؤنٹ عارضی طور پر معطل کر دیا ہے۔ وجہ: ${cleanNote}`
        : 'آپ کا اکاؤنٹ عارضی طور پر معطل کر دیا گیا ہے۔ براہِ کرم سپورٹ سے رابطہ کریں۔',
    },
  };

  const msg = titles[params.newStatus];
  await sendAdminCustomerNotification({
    ownerId: params.user.uid,
    channel: 'in_app',
    eventType: `account_${params.newStatus}`,
    titleEn: msg.en,
    titleUr: msg.ur,
    bodyEn: msg.bodyEn,
    bodyUr: msg.bodyUr,
  });

  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: `USER_ACCOUNT_${params.newStatus.toUpperCase()}`,
    resourcePath: `customers/${params.user.uid}`,
    details: cleanNote || `Updated account status for ${params.user.email} to ${params.newStatus}`,
  });
}

export async function updateAdminCustomerProfile(params: {
  user: CustomerProfile;
  updates: {
    fullName: string;
    countryCode: string;
    mobileNumber: string;
    internationalMobileNumber?: string;
    whatsappNumber: string;
    countryOfResidence: string;
    preferredLanguage: 'en' | 'ur';
    accountStatus: AccountStatus;
    accountStatusNote?: string;
  };
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const fullName = clamp(params.updates.fullName, 120);
  if (fullName.length < 2) {
    throw new Error('Full name must be at least 2 characters.');
  }
  const payload = {
    fullName,
    countryCode: clamp(params.updates.countryCode, 12),
    mobileNumber: clamp(params.updates.mobileNumber, 32),
    internationalMobileNumber: clamp(params.updates.internationalMobileNumber, 32),
    whatsappNumber: clamp(params.updates.whatsappNumber, 32),
    countryOfResidence: clamp(params.updates.countryOfResidence, 80),
    preferredLanguage: params.updates.preferredLanguage === 'ur' ? 'ur' : 'en',
    accountStatus: params.updates.accountStatus,
    accountStatusNote: clamp(params.updates.accountStatusNote, 500),
    reviewedBy: clamp(params.adminEmail || params.adminUid, 128),
    reviewedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const results = await Promise.allSettled([
    updateDoc(doc(db, 'customers', params.user.uid), payload),
    updateDoc(doc(db, 'users', params.user.uid), payload),
  ]);
  const bothFailed = results.every((r) => r.status === 'rejected');
  if (bothFailed) {
    const firstErr = results[0].status === 'rejected' ? results[0].reason : null;
    throw firstErr instanceof Error
      ? firstErr
      : new Error('Could not update user profile. Please verify admin permissions.');
  }

  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: 'USER_PROFILE_UPDATED_BY_ADMIN',
    resourcePath: `customers/${params.user.uid}`,
    details: `Updated profile details for ${params.user.email} (${fullName})`,
  });
}

export async function sendAdminUserPasswordReset(params: {
  userEmail: string;
  userUid?: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const cleanEmail = params.userEmail.trim();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('This user does not have a valid email address for password reset.');
  }
  await sendPasswordResetEmail(auth, cleanEmail);
  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: 'USER_PASSWORD_RESET_SENT',
    resourcePath: params.userUid ? `customers/${params.userUid}` : `users/${cleanEmail}`,
    details: `Password reset email sent to ${cleanEmail}`,
  });
}

export async function saveAdminUserRights(params: {
  user: CustomerProfile;
  permissions: AdminPermissionsMap;
  adminUid: string;
  adminEmail: string;
}): Promise<{ revoked: boolean; sectionsCount: number }> {
  const cleanPerms: Record<string, { read: boolean; edit: boolean }> = {};
  for (const sec of ADMIN_SECTION_CATALOG) {
    const entry = params.permissions[sec.id];
    if (entry && (entry.read || entry.edit)) {
      cleanPerms[sec.id] = {
        read: Boolean(entry.read || entry.edit),
        edit: Boolean(entry.edit),
      };
    }
  }
  const sectionsCount = Object.keys(cleanPerms).length;
  const targetRef = doc(db, 'admin_users', params.user.uid);

  if (sectionsCount === 0) {
    await deleteDoc(targetRef).catch(() => {});
    await appendAdminAuditLog({
      actorId: params.adminUid,
      actorEmail: params.adminEmail,
      action: 'USER_ADMIN_RIGHTS_REVOKED',
      resourcePath: `admin_users/${params.user.uid}`,
      details: `Revoked all delegated admin rights for ${params.user.email}`,
    });
    return { revoked: true, sectionsCount: 0 };
  }

  await setDoc(targetRef, {
    uid: params.user.uid,
    email: clamp(params.user.email, 180),
    fullName: clamp(params.user.fullName || 'Delegated User', 140),
    role: 'delegated_admin',
    active: true,
    permissions: cleanPerms,
    updatedBy: clamp(params.adminEmail || params.adminUid, 160),
    updatedAt: serverTimestamp(),
  });

  const summary = Object.entries(cleanPerms)
    .map(([k, v]) => `${k}:${v.edit ? 'edit' : 'read'}`)
    .join(', ');

  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: 'USER_ADMIN_RIGHTS_UPDATED',
    resourcePath: `admin_users/${params.user.uid}`,
    details: `Assigned admin rights for ${params.user.email}: ${summary}`,
  });

  return { revoked: false, sectionsCount };
}

/**
 * Permanently deletes a rejected customer's profile and ID records from Firestore
 * (`customers/{uid}`, `users/{uid}`, optional `customer_consents/{uid}`, and
 * associated notifications) so they no longer appear in Manage Users or the All tab.
 * Appends an immutable audit log entry for administrative traceability.
 */
export async function deleteRejectedCustomerAccount(params: {
  user: CustomerProfile;
  note: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const uid = params.user.uid;
  const cleanNote = clamp(params.note, 500);

  // Primary user records must be deleted without swallowing errors so the admin sees real failures.
  await Promise.all([
    deleteDoc(doc(db, 'customers', uid)),
    deleteDoc(doc(db, 'users', uid)),
  ]);

  // Best-effort cleanup of related consent and notification records (including approval request alert).
  await Promise.allSettled([
    deleteDoc(doc(db, 'customer_consents', uid)),
    deleteDoc(doc(db, 'notifications', `approval_req_${uid}`)),
    getDocs(query(collection(db, 'notifications'), where('ownerId', '==', uid))).then((snap) =>
      Promise.allSettled(snap.docs.map((d) => deleteDoc(d.ref))),
    ),
  ]);

  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: 'USER_ACCOUNT_REJECTED_DELETED',
    resourcePath: `customers/${uid}`,
    details: clamp(
      `Deleted rejected account "${params.user.fullName}" (${params.user.email}). Reason: ${cleanNote || 'Rejected by administrator'}`,
      400,
    ),
  });
}

// -----------------------------------------------------------------------------
// 2. Grave Verification Workflow (Strictly Separate from User Account Approval)
// -----------------------------------------------------------------------------
export async function updateGraveVerification(params: {
  grave: GraveRecord;
  newStatus: VerificationStatus;
  reviewNote: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const cleanNote = clamp(params.reviewNote, 500);
  await updateDoc(doc(db, 'graves', params.grave.id), {
    verificationStatus: params.newStatus,
    reviewNote: cleanNote,
    updatedAt: serverTimestamp(),
  });

  await sendAdminCustomerNotification({
    ownerId: params.grave.ownerId,
    channel: 'in_app',
    eventType: `grave_${params.newStatus}`,
    titleEn: `Grave Verification Update (${params.grave.graveCode})`,
    titleUr: `قبر کی تصدیق کی اپڈیٹ (${params.grave.graveCode})`,
    bodyEn: cleanNote
      ? `Grave for ${params.grave.deceasedFullName} is now "${params.newStatus.replace(/_/g, ' ')}". Note: ${cleanNote}`
      : `Grave for ${params.grave.deceasedFullName} has been marked as "${params.newStatus.replace(/_/g, ' ')}".`,
    bodyUr: cleanNote || `قبر (${params.grave.graveCode}) کی تصدیقی حیثیت اپڈیٹ ہو گئی ہے۔`,
  });

  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: `GRAVE_${params.newStatus.toUpperCase()}`,
    resourcePath: `graves/${params.grave.id}`,
    details: `${params.grave.graveCode}: ${cleanNote || params.newStatus}`,
  });
}

// -----------------------------------------------------------------------------
// 3. Services Management (Versioning, Price Snapshots, Draft/Published, Delete Guard)
// -----------------------------------------------------------------------------
export async function saveAdminService(params: {
  id?: string;
  existingService?: CareService | null;
  serviceCode: string;
  category: CareService['category'];
  titleEn: string;
  titleUr: string;
  shortEn: string;
  shortUr: string;
  descriptionEn: string;
  descriptionUr: string;
  durationMinutes: number;
  pricePkr: number;
  additionalChargePkr: number;
  availabilityStatus: CareService['availabilityStatus'];
  publishStatus: 'draft' | 'published';
  displayOrder: number;
  imageUrl?: string;
  inclusionsEn: string[];
  priceChangeReason?: string;
  adminUid: string;
  adminEmail: string;
}): Promise<{ version: number; priceChanged: boolean }> {
  const docId =
    params.id ||
    clamp(params.serviceCode.toLowerCase().replace(/[^a-z0-9_-]/g, '_'), 64) ||
    `srv_${Date.now()}`;

  const prev = params.existingService;
  const newPrice = Math.max(0, Number(params.pricePkr) || 0);
  const newAddOn = Math.max(0, Number(params.additionalChargePkr) || 0);
  const priceChanged = Boolean(
    prev && (prev.pricePkr !== newPrice || prev.additionalChargePkr !== newAddOn),
  );
  const prevVersion = prev?.version || 1;
  const nextVersion = prev ? (priceChanged ? prevVersion + 1 : prevVersion) : 1;

  const nowIso = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const existingHistory = Array.isArray(prev?.priceHistory) ? prev.priceHistory : [];
  const nextHistory: ServicePriceHistoryEntry[] = !prev
    ? [
        {
          version: 1,
          pricePkr: newPrice,
          additionalChargePkr: newAddOn,
          changedBy: params.adminEmail || params.adminUid,
          changedAt: nowIso,
          reason: 'Initial service creation',
        },
      ]
    : priceChanged
      ? [
          {
            version: nextVersion,
            pricePkr: newPrice,
            additionalChargePkr: newAddOn,
            changedBy: params.adminEmail || params.adminUid,
            changedAt: nowIso,
            reason: clamp(params.priceChangeReason, 200) || `Price updated from PKR ${prev.pricePkr} to PKR ${newPrice}`,
          },
          ...existingHistory,
        ].slice(0, 20)
      : existingHistory;

  await setDoc(
    doc(db, 'services', docId),
    {
      serviceCode: clamp(params.serviceCode, 32),
      category: params.category,
      titleEn: clamp(params.titleEn, 120),
      titleUr: clamp(params.titleUr || params.titleEn, 120),
      shortEn: clamp(params.shortEn || params.descriptionEn, 240),
      shortUr: clamp(params.shortUr || params.descriptionUr || params.shortEn, 240),
      descriptionEn: clamp(params.descriptionEn, 1200),
      descriptionUr: clamp(params.descriptionUr || params.descriptionEn, 1200),
      inclusionsEn: params.inclusionsEn.slice(0, 10),
      inclusionsUr: params.inclusionsEn.slice(0, 10),
      durationMinutes: Math.max(10, Number(params.durationMinutes) || 40),
      pricePkr: newPrice,
      additionalChargePkr: newAddOn,
      currency: 'PKR',
      availabilityStatus: params.availabilityStatus,
      publishStatus: params.publishStatus,
      displayOrder: Math.max(1, Number(params.displayOrder) || 1),
      version: nextVersion,
      priceHistory: nextHistory,
      samplePricing: false,
      imageUrl:
        (params.imageUrl || prev?.imageUrl || './src/assets/images/grave_after_care_1798215663699.jpg').slice(
          0,
          260000,
        ),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: !prev
      ? 'SERVICE_CREATED'
      : priceChanged
        ? 'SERVICE_PRICE_VERSIONED'
        : 'SERVICE_UPDATED',
    resourcePath: `services/${docId}`,
    details: `${params.titleEn} v${nextVersion} — PKR ${newPrice} [${params.publishStatus}/${params.availabilityStatus}]`,
  });

  return { version: nextVersion, priceChanged };
}

export async function updateAdminServiceQuickState(params: {
  service: CareService;
  availabilityStatus?: CareService['availabilityStatus'];
  publishStatus?: 'draft' | 'published';
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (params.availabilityStatus) payload.availabilityStatus = params.availabilityStatus;
  if (params.publishStatus) payload.publishStatus = params.publishStatus;

  await updateDoc(doc(db, 'services', params.service.id), payload);
  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: params.publishStatus ? `SERVICE_${params.publishStatus.toUpperCase()}` : 'SERVICE_AVAILABILITY_UPDATED',
    resourcePath: `services/${params.service.id}`,
    details: `${params.service.titleEn}: publish=${params.publishStatus ?? params.service.publishStatus}, avail=${params.availabilityStatus ?? params.service.availabilityStatus}`,
  });
}

export async function deleteAdminService(
  serviceId: string,
  referencedBookingsCount: number,
  adminUid: string,
  adminEmail: string,
): Promise<void> {
  if (referencedBookingsCount > 0) {
    throw new Error(
      `Cannot delete service: referenced by ${referencedBookingsCount} existing booking(s). Deactivate or Unpublish it instead so historical bookings and invoices remain intact.`,
    );
  }
  await deleteDoc(doc(db, 'services', serviceId));
  await appendAdminAuditLog({
    actorId: adminUid,
    actorEmail: adminEmail,
    action: 'SERVICE_DELETED',
    resourcePath: `services/${serviceId}`,
  });
}

export async function importProposedServicesCatalog(params: {
  existingServiceIds: string[];
  adminUid: string;
  adminEmail: string;
}): Promise<{ addedCount: number; skippedCount: number }> {
  const existingSet = new Set(params.existingServiceIds);
  const toImport = PROPOSED_CARE_SERVICES.filter((srv) => !existingSet.has(srv.id));
  if (toImport.length === 0) {
    return { addedCount: 0, skippedCount: PROPOSED_CARE_SERVICES.length };
  }

  const nowIso = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const batch = writeBatch(db);
  for (const srv of toImport) {
    batch.set(
      doc(db, 'services', srv.id),
      {
        serviceCode: srv.serviceCode,
        category: srv.category,
        titleEn: srv.titleEn,
        titleUr: srv.titleUr,
        shortEn: srv.shortEn,
        shortUr: srv.shortUr,
        descriptionEn: srv.descriptionEn,
        descriptionUr: srv.descriptionUr,
        inclusionsEn: srv.inclusionsEn,
        inclusionsUr: srv.inclusionsUr,
        durationMinutes: srv.durationMinutes,
        pricePkr: srv.pricePkr,
        ...(srv.estimatedRangePkr ? { estimatedRangePkr: srv.estimatedRangePkr } : {}),
        additionalChargePkr: srv.additionalChargePkr,
        ...(srv.additionalChargeLabelEn
          ? { additionalChargeLabelEn: srv.additionalChargeLabelEn }
          : {}),
        ...(srv.additionalChargeLabelUr
          ? { additionalChargeLabelUr: srv.additionalChargeLabelUr }
          : {}),
        currency: 'PKR',
        availabilityStatus: srv.availabilityStatus,
        publishStatus: 'published',
        displayOrder: srv.displayOrder ?? 1,
        version: 1,
        priceHistory: [
          {
            version: 1,
            pricePkr: srv.pricePkr,
            additionalChargePkr: srv.additionalChargePkr,
            changedBy: params.adminEmail || params.adminUid,
            changedAt: nowIso,
            reason: 'Imported from proposed 31-service catalog',
          },
        ],
        samplePricing: true,
        imageUrl: srv.imageUrl,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  }
  await batch.commit();

  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: 'SERVICES_CATALOG_IMPORTED',
    resourcePath: 'services',
    details: `Imported ${toImport.length} proposed Grave Care services (${PROPOSED_CARE_SERVICES.length - toImport.length} already present skipped).`,
  });

  return {
    addedCount: toImport.length,
    skippedCount: PROPOSED_CARE_SERVICES.length - toImport.length,
  };
}

export async function saveAdminAdditionalCharge(params: {
  id?: string;
  code: string;
  nameEn: string;
  nameUr?: string;
  suggestedChargeLabel: string;
  pricingMode: AdditionalChargePricingMode;
  amountPkr: number;
  unitLabel?: string;
  notesEn?: string;
  active: boolean;
  displayOrder: number;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const docId =
    params.id ||
    clamp(params.code.toLowerCase().replace(/[^a-z0-9_-]/g, '_'), 64) ||
    `add_${Date.now()}`;

  await setDoc(
    doc(db, 'additional_charges', docId),
    {
      code: clamp(params.code, 32),
      nameEn: clamp(params.nameEn, 140),
      nameUr: clamp(params.nameUr, 160),
      suggestedChargeLabel: clamp(params.suggestedChargeLabel, 120),
      pricingMode: params.pricingMode,
      amountPkr: Math.max(0, Number(params.amountPkr) || 0),
      unitLabel: clamp(params.unitLabel, 64),
      notesEn: clamp(params.notesEn, 320),
      active: Boolean(params.active),
      displayOrder: Math.max(1, Math.min(500, Number(params.displayOrder) || 1)),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: params.id ? 'ADDITIONAL_CHARGE_UPDATED' : 'ADDITIONAL_CHARGE_CREATED',
    resourcePath: `additional_charges/${docId}`,
    details: `${params.nameEn}: ${params.suggestedChargeLabel} [${params.active ? 'active' : 'inactive'}]`,
  });
}

export async function deleteAdminAdditionalCharge(
  chargeId: string,
  adminUid: string,
  adminEmail: string,
): Promise<void> {
  await deleteDoc(doc(db, 'additional_charges', chargeId));
  await appendAdminAuditLog({
    actorId: adminUid,
    actorEmail: adminEmail,
    action: 'ADDITIONAL_CHARGE_DELETED',
    resourcePath: `additional_charges/${chargeId}`,
  });
}

export async function importRecommendedAdditionalCharges(params: {
  existingIds: string[];
  adminUid: string;
  adminEmail: string;
}): Promise<{ addedCount: number; skippedCount: number }> {
  const existingSet = new Set(params.existingIds);
  const toImport = RECOMMENDED_ADDITIONAL_CHARGES.filter((c) => !existingSet.has(c.id));
  if (toImport.length === 0) {
    return { addedCount: 0, skippedCount: RECOMMENDED_ADDITIONAL_CHARGES.length };
  }

  const batch = writeBatch(db);
  for (const item of toImport) {
    batch.set(
      doc(db, 'additional_charges', item.id),
      {
        code: item.code,
        nameEn: item.nameEn,
        nameUr: item.nameUr,
        suggestedChargeLabel: item.suggestedChargeLabel,
        pricingMode: item.pricingMode,
        amountPkr: item.amountPkr,
        unitLabel: item.unitLabel,
        notesEn: item.notesEn,
        active: item.active,
        displayOrder: item.displayOrder,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  }
  await batch.commit();

  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: 'ADDITIONAL_CHARGES_IMPORTED',
    resourcePath: 'additional_charges',
    details: `Imported ${toImport.length} recommended additional charges.`,
  });

  return {
    addedCount: toImport.length,
    skippedCount: RECOMMENDED_ADDITIONAL_CHARGES.length - toImport.length,
  };
}

// -----------------------------------------------------------------------------
// 4. Visiting Sessions Management (Auto Slot Generation, Lifecycle & Consent-Aware Notifications)
// -----------------------------------------------------------------------------
function parseMinutes(hhmm: string): number {
  const clean = hhmm.trim();
  // Support both 24h ("09:00") and 12h ("09:00 AM")
  const m12 = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (m12) {
    let h = Number(m12[1]) % 12;
    if (m12[3].toUpperCase() === 'PM') h += 12;
    return h * 60 + Number(m12[2]);
  }
  const m24 = clean.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) {
    return Number(m24[1]) * 60 + Number(m24[2]);
  }
  return 9 * 60;
}

function formatMinutes24(totalMins: number): string {
  const h = Math.floor(totalMins / 60) % 24;
  const m = totalMins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function generateSessionTimeSlots(params: {
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
  totalSlots: number;
  existingSlots?: { id: string; bookedCount: number }[];
}): {
  id: string;
  startTime: string;
  endTime: string;
  labelEn: string;
  capacity: number;
  bookedCount: number;
}[] {
  const startM = parseMinutes(params.startTime);
  let endM = parseMinutes(params.endTime);
  if (endM <= startM) endM = startM + 120;
  const dur = Math.max(15, Math.min(240, Number(params.slotDurationMinutes) || 30));
  const rawWindows: { start: string; end: string }[] = [];
  for (let cur = startM; cur + dur <= endM && rawWindows.length < 24; cur += dur) {
    rawWindows.push({
      start: formatMinutes24(cur),
      end: formatMinutes24(cur + dur),
    });
  }
  if (rawWindows.length === 0) {
    rawWindows.push({ start: formatMinutes24(startM), end: formatMinutes24(endM) });
  }

  const parsedTotal = Number(params.totalSlots);
  const desiredTotal =
    Number.isFinite(parsedTotal) && parsedTotal >= 0 ? Math.floor(parsedTotal) : rawWindows.length;
  const totalExistingBooked = rawWindows.reduce(
    (sum, _, idx) => sum + (params.existingSlots?.[idx]?.bookedCount ?? 0),
    0,
  );
  const targetTotal = Math.max(desiredTotal, totalExistingBooked);
  const extraNeeded = Math.max(0, targetTotal - totalExistingBooked);

  const capacities = rawWindows.map((_, idx) => params.existingSlots?.[idx]?.bookedCount ?? 0);
  if (rawWindows.length > 0 && extraNeeded > 0) {
    const baseAdd = Math.floor(extraNeeded / rawWindows.length);
    let remainder = extraNeeded % rawWindows.length;
    for (let i = 0; i < rawWindows.length; i += 1) {
      capacities[i] += baseAdd + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;
    }
  }

  return rawWindows
    .map((w, idx) => {
      const prevBooked = params.existingSlots?.[idx]?.bookedCount ?? 0;
      const cap = capacities[idx];
      return {
        id: `slot-${idx + 1}`,
        startTime: w.start,
        endTime: w.end,
        labelEn: `${w.start}–${w.end}`,
        capacity: cap,
        bookedCount: prevBooked,
      };
    })
    .filter((slot) => slot.capacity > 0 || slot.bookedCount > 0);
}

export async function saveAdminSession(params: {
  id?: string;
  sessionCode?: string;
  title: string;
  cemeteryName: string;
  cemeteryAddress: string;
  city: string;
  dateIso: string;
  startTime: string;
  endTime: string;
  bookingOpensAt: string;
  bookingClosesAt: string;
  slotDurationMinutes: number;
  availableServiceIds: string[];
  description: string;
  instructions: string;
  imageUrl?: string;
  caretakerTeam: string;
  publishStatus: 'draft' | 'published' | 'closed' | 'cancelled';
  timeSlots: { id: string; startTime: string; endTime: string; labelEn: string; capacity: number; bookedCount: number }[];
  adminUid: string;
  adminEmail: string;
}): Promise<string> {
  const displayDateEn = formatSessionDateEn(params.dateIso, params.dateIso);
  const displayDateUr = formatSessionDateUr(params.dateIso, displayDateEn);
  const totalCapacity = params.timeSlots.reduce((acc, s) => acc + Number(s.capacity || 0), 0);
  const totalBooked = params.timeSlots.reduce((acc, s) => acc + Number(s.bookedCount || 0), 0);
  const slotsRemaining = Math.max(0, totalCapacity - totalBooked);

  const mappedStatus: VisitingSession['status'] =
    params.publishStatus === 'cancelled'
      ? 'cancelled'
      : params.publishStatus === 'closed'
        ? 'closed'
        : slotsRemaining === 0
          ? 'full'
          : 'open';

  const autoCode =
    params.sessionCode ||
    `SES-${(params.city || 'KHI').slice(0, 3).toUpperCase()}-${new Date().getFullYear()}-${String(
      Math.floor(100 + Math.random() * 900),
    )}`;

  const payload = {
    sessionCode: clamp(autoCode, 36),
    title: clamp(params.title || `${params.cemeteryName} Visit`, 160),
    cemeteryName: clamp(params.cemeteryName, 140),
    cemeteryAddress: clamp(params.cemeteryAddress, 240),
    cemeteries: [clamp(params.cemeteryName, 140)],
    city: clamp(params.city || 'Karachi', 60),
    dateIso: clamp(params.dateIso, 20),
    displayDateEn,
    displayDateUr,
    startTime: clamp(params.startTime, 20),
    endTime: clamp(params.endTime, 20),
    bookingOpensAt: clamp(params.bookingOpensAt, 32),
    bookingClosesAt: clamp(params.bookingClosesAt, 32),
    slotDurationMinutes: Math.max(15, Number(params.slotDurationMinutes) || 30),
    availableServiceIds: params.availableServiceIds.slice(0, 20),
    description: clamp(params.description, 1000),
    instructions: clamp(params.instructions, 1000),
    imageUrl: (params.imageUrl || '').slice(0, 260000),
    caretakerTeam: clamp(params.caretakerTeam || 'Karachi Care Team', 120),
    totalCapacity,
    slotsRemaining,
    publishStatus: params.publishStatus,
    status: mappedStatus,
    timeSlots: params.timeSlots.map((sl) => ({
      ...sl,
      labelUr: sl.labelEn,
    })),
    updatedAt: serverTimestamp(),
  };

  let targetId = params.id;
  if (targetId) {
    await setDoc(doc(db, 'visiting_sessions', targetId), payload, { merge: true });
  } else {
    const ref = await addDoc(collection(db, 'visiting_sessions'), payload);
    targetId = ref.id;
  }

  // Mirror individual time slots into canonical time_slots collection for atomic reservation sync
  for (const sl of params.timeSlots) {
    const slotDocId = `${targetId}_${sl.id}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    const slotCap = Math.max(1, Number(sl.capacity) || 4);
    const slotBooked = Math.max(0, Number(sl.bookedCount) || 0);
    const slotStatus =
      params.publishStatus === 'closed' || params.publishStatus === 'cancelled'
        ? 'closed'
        : slotBooked >= slotCap
          ? 'full'
          : 'open';
    await setDoc(
      doc(db, 'time_slots', slotDocId),
      {
        sessionId: targetId,
        labelEn: clamp(sl.labelEn, 48),
        capacity: slotCap,
        bookedCount: slotBooked,
        status: slotStatus,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    ).catch(() => {});
  }

  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: params.id ? 'SESSION_UPDATED' : `SESSION_${params.publishStatus.toUpperCase()}`,
    resourcePath: `visiting_sessions/${targetId}`,
    details: `${payload.title} (${params.cemeteryName}) on ${params.dateIso} — ${totalCapacity} slots [${params.publishStatus}]`,
  });

  return targetId;
}

export async function dispatchSessionAnnouncementNotifications(params: {
  sessionId: string;
  sessionTitle: string;
  cemeteryName: string;
  city: string;
  dateLabel: string;
  startTime: string;
  endTime: string;
  audienceMode: 'cemetery_eligible' | 'all_opted_in';
  sendPushChannel: boolean;
  sendWhatsappChannel: boolean;
  whatsappTemplateName?: string;
  users: CustomerProfile[];
  graves: GraveRecord[];
  customerConsents: AdminCustomerConsent[];
  existingNotifiedUserIds?: string[];
  existingNotifications: AdminNotificationRecord[];
  adminUid: string;
  adminEmail: string;
}): Promise<SessionNotificationSummary> {
  const consentByUid = new Map(params.customerConsents.map((c) => [c.ownerId, c]));
  const alreadyNotified = new Set<string>(params.existingNotifiedUserIds || []);
  for (const n of params.existingNotifications) {
    if (n.sessionId === params.sessionId && n.eventType === 'new_session_published') {
      alreadyNotified.add(n.ownerId);
    }
  }

  // Determine cemetery/location eligible UIDs (customers who own graves in this cemetery or city)
  const cemeteryNorm = params.cemeteryName.trim().toLowerCase();
  const cityNorm = params.city.trim().toLowerCase();
  const eligibleUids = new Set<string>();
  for (const g of params.graves) {
    if (
      g.cemeteryName.toLowerCase().includes(cemeteryNorm) ||
      cemeteryNorm.includes(g.cemeteryName.toLowerCase()) ||
      g.city.toLowerCase() === cityNorm
    ) {
      eligibleUids.add(g.ownerId);
    }
  }

  const candidateUsers =
    params.audienceMode === 'cemetery_eligible' && eligibleUids.size > 0
      ? params.users.filter((u) => eligibleUids.has(u.uid))
      : params.users;

  let pushSent = 0;
  let pushSkippedOptOut = 0;
  let pushDuplicateSkipped = 0;
  let pushFailed = 0;
  let whatsappSent = 0;
  let whatsappSkippedNoConsent = 0;
  const newlyNotifiedUids = new Set<string>(alreadyNotified);

  for (const user of candidateUsers) {
    if (alreadyNotified.has(user.uid)) {
      pushDuplicateSkipped += 1;
      continue;
    }

    const consent = consentByUid.get(user.uid);
    // Strict opt-in enforcement: never auto-send to users who disabled notifications or have no push opt-in
    const hasPushOptIn = consent ? consent.pushOptIn === true : false;
    const hasWhatsappOptIn = consent ? consent.whatsappOptIn === true : false;

    const recordDelivery = async (
      channel: 'push' | 'whatsapp' | 'in_app',
      eventType: string,
      status: 'delivered' | 'queued' | 'failed' | 'skipped_opted_out' | 'duplicate_prevented',
      failureReason?: string,
    ) => {
      const idemKey = `${params.sessionId}_${user.uid}_${channel}_${eventType}`
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 120);
      await setDoc(doc(db, 'notification_deliveries', idemKey), {
        idempotencyKey: idemKey,
        ownerId: clamp(user.uid, 128),
        sessionId: clamp(params.sessionId, 128),
        channel,
        eventType: clamp(eventType, 64),
        status,
        ...(failureReason ? { failureReason: clamp(failureReason, 240) } : {}),
        createdAt: serverTimestamp(),
      }).catch(() => {});
    };

    if (params.sendPushChannel) {
      if (!hasPushOptIn) {
        pushSkippedOptOut += 1;
        await recordDelivery('push', 'new_session_published', 'skipped_opted_out', 'Customer opted out of push notifications');
      } else {
        try {
          await sendAdminCustomerNotification({
            ownerId: user.uid,
            channel: 'push',
            eventType: 'new_session_published',
            sessionId: params.sessionId,
            deliveryStatus: 'delivered',
            titleEn: `New Visiting Session: ${params.sessionTitle}`,
            titleUr: `نیا وزٹنگ سیشن: ${params.cemeteryName}`,
            bodyEn: `Bookings are now open for ${params.cemeteryName} (${params.city}) on ${params.dateLabel}, ${params.startTime}–${params.endTime}. Reserve your slot early.`,
            bodyUr: `${params.cemeteryName} (${params.city}) کے لیے ${params.dateLabel} کو نیا سیشن شائع کر دیا گیا ہے۔`,
          });
          await recordDelivery('push', 'new_session_published', 'delivered');
          pushSent += 1;
          newlyNotifiedUids.add(user.uid);
        } catch (err) {
          pushFailed += 1;
          const errMsg = err instanceof Error ? err.message.slice(0, 200) : 'Push dispatch error';
          await recordDelivery('push', 'new_session_published', 'failed', errMsg);
          await sendAdminCustomerNotification({
            ownerId: user.uid,
            channel: 'in_app',
            eventType: 'new_session_published',
            sessionId: params.sessionId,
            deliveryStatus: 'failed',
            failureReason: errMsg,
            titleEn: `New Visiting Session: ${params.sessionTitle}`,
            bodyEn: `Delivery retry queued for ${params.cemeteryName} on ${params.dateLabel}.`,
          }).catch(() => {});
        }
      }
    }

    if (params.sendWhatsappChannel) {
      if (!hasWhatsappOptIn) {
        whatsappSkippedNoConsent += 1;
        await recordDelivery('whatsapp', 'new_session_whatsapp', 'skipped_opted_out', 'Customer opted out of WhatsApp updates');
      } else {
        try {
          await sendAdminCustomerNotification({
            ownerId: user.uid,
            channel: 'whatsapp',
            eventType: 'new_session_whatsapp',
            sessionId: params.sessionId,
            templateName: params.whatsappTemplateName || 'gravecare_session_announcement_v1',
            deliveryStatus: 'queued',
            titleEn: `WhatsApp Template: ${params.sessionTitle}`,
            titleUr: `واٹس ایپ اطلاع: ${params.cemeteryName}`,
            bodyEn: `[Template: ${params.whatsappTemplateName || 'gravecare_session_announcement_v1'}] Visiting session announced at ${params.cemeteryName} on ${params.dateLabel} (${params.startTime}–${params.endTime}).`,
            bodyUr: `${params.cemeteryName} میں ${params.dateLabel} کو وزٹنگ سیشن کا اعلان کیا گیا ہے۔`,
          });
          await recordDelivery('whatsapp', 'new_session_whatsapp', 'queued');
          whatsappSent += 1;
          newlyNotifiedUids.add(user.uid);
        } catch {
          pushFailed += 1;
          await recordDelivery('whatsapp', 'new_session_whatsapp', 'failed', 'WhatsApp queue error');
        }
      }
    }
  }

  const summary: SessionNotificationSummary = {
    lastSentAt: new Date().toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    pushSent,
    pushSkippedOptOut,
    pushDuplicateSkipped,
    pushFailed,
    whatsappSent,
    whatsappSkippedNoConsent,
    ...(params.sendWhatsappChannel
      ? {
          whatsappTemplate:
            params.whatsappTemplateName || 'gravecare_session_announcement_v1',
        }
      : {}),
    audienceMode: params.audienceMode,
  };

  await updateDoc(doc(db, 'visiting_sessions', params.sessionId), {
    notifiedUserIds: Array.from(newlyNotifiedUids).slice(0, 500),
    notificationSummary: summary,
    updatedAt: serverTimestamp(),
  });

  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: 'SESSION_NOTIFICATIONS_DISPATCHED',
    resourcePath: `visiting_sessions/${params.sessionId}`,
    details: `Push sent: ${pushSent}, Opt-out skipped: ${pushSkippedOptOut}, Duplicate skipped: ${pushDuplicateSkipped}, Failed: ${pushFailed}, WhatsApp queued: ${whatsappSent}`,
  });

  return summary;
}

export async function updateAdminSessionLifecycle(params: {
  session: VisitingSession;
  action: 'publish' | 'close' | 'cancel' | 'reschedule';
  reason?: string;
  rescheduleFields?: {
    dateIso: string;
    startTime: string;
    endTime: string;
    bookingOpensAt: string;
    bookingClosesAt: string;
  };
  affectedBookings?: BookingRecord[];
  customerConsents?: AdminCustomerConsent[];
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const consentByUid = new Map((params.customerConsents || []).map((c) => [c.ownerId, c]));
  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };

  if (params.action === 'publish') {
    updates.publishStatus = 'published';
    updates.status = params.session.slotsRemaining > 0 ? 'open' : 'full';
  } else if (params.action === 'close') {
    updates.publishStatus = 'closed';
    updates.status = 'closed';
  } else if (params.action === 'cancel') {
    updates.publishStatus = 'cancelled';
    updates.status = 'cancelled';
    updates.cancellationReason = clamp(params.reason, 400);
  } else if (params.action === 'reschedule' && params.rescheduleFields) {
    const displayDateEn = formatSessionDateEn(
      params.rescheduleFields.dateIso,
      params.rescheduleFields.dateIso,
    );
    const displayDateUr = formatSessionDateUr(params.rescheduleFields.dateIso, displayDateEn);
    const regenerated = generateSessionTimeSlots({
      startTime: params.rescheduleFields.startTime,
      endTime: params.rescheduleFields.endTime,
      slotDurationMinutes: params.session.slotDurationMinutes || 30,
      totalSlots: params.session.totalCapacity,
      existingSlots: params.session.timeSlots,
    });
    updates.dateIso = clamp(params.rescheduleFields.dateIso, 20);
    updates.displayDateEn = displayDateEn;
    updates.displayDateUr = displayDateUr;
    updates.startTime = clamp(params.rescheduleFields.startTime, 20);
    updates.endTime = clamp(params.rescheduleFields.endTime, 20);
    updates.bookingOpensAt = clamp(params.rescheduleFields.bookingOpensAt, 32);
    updates.bookingClosesAt = clamp(params.rescheduleFields.bookingClosesAt, 32);
    updates.rescheduleNote = clamp(params.reason, 400);
    updates.timeSlots = regenerated.map((sl) => ({ ...sl, labelUr: sl.labelEn }));
  }

  await updateDoc(doc(db, 'visiting_sessions', params.session.id), updates);

  // Sync canonical time_slots statuses on close/cancel/publish
  if (params.action === 'close' || params.action === 'cancel' || params.action === 'publish') {
    for (const sl of params.session.timeSlots) {
      const slotDocId = `${params.session.id}_${sl.id}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
      const nextSlotStatus =
        params.action === 'publish'
          ? sl.bookedCount >= sl.capacity
            ? 'full'
            : 'open'
          : 'closed';
      await setDoc(
        doc(db, 'time_slots', slotDocId),
        {
          sessionId: params.session.id,
          labelEn: clamp(sl.labelEn, 48),
          capacity: sl.capacity,
          bookedCount: sl.bookedCount,
          status: nextSlotStatus,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      ).catch(() => {});
    }
  }

  // Propagate cancel/reschedule directly to affected customer bookings AND notify customers
  if (
    (params.action === 'cancel' || params.action === 'reschedule') &&
    params.affectedBookings &&
    params.affectedBookings.length > 0
  ) {
    const newDisplayDate =
      typeof updates.displayDateEn === 'string'
        ? updates.displayDateEn
        : params.rescheduleFields?.dateIso || params.session.displayDateEn;

    for (const bk of params.affectedBookings) {
      if (bk.status === 'cancelled' || bk.status === 'service_completed' || bk.status === 'photos_uploaded') {
        continue;
      }
      if (params.action === 'cancel') {
        await updateDoc(doc(db, 'bookings', bk.id), {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      } else if (params.action === 'reschedule') {
        await updateDoc(doc(db, 'bookings', bk.id), {
          sessionDate: clamp(newDisplayDate, 48),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    }

    const uniqueOwners = Array.from(new Set(params.affectedBookings.map((b) => b.ownerId)));
    for (const ownerId of uniqueOwners) {
      const consent = consentByUid.get(ownerId);
      const channel = consent?.pushOptIn ? 'push' : 'in_app';
      const eventType = params.action === 'cancel' ? 'session_cancelled' : 'session_rescheduled';
      await sendAdminCustomerNotification({
        ownerId,
        channel,
        eventType,
        sessionId: params.session.id,
        titleEn:
          params.action === 'cancel'
            ? `Session Cancelled: ${params.session.title || params.session.cemeteryName}`
            : `Session Rescheduled: ${params.session.title || params.session.cemeteryName}`,
        titleUr:
          params.action === 'cancel'
            ? `وزٹنگ سیشن منسوخ: ${params.session.cemeteryName}`
            : `وزٹنگ سیشن کی نئی تاریخ: ${params.session.cemeteryName}`,
        bodyEn:
          params.action === 'cancel'
            ? `Your visiting session at ${params.session.cemeteryName} on ${params.session.displayDateEn} has been cancelled and your booking status updated. ${params.reason || 'Please contact support to reschedule or request a refund.'}`
            : `Your visiting session at ${params.session.cemeteryName} has been rescheduled to ${newDisplayDate} (${params.rescheduleFields?.startTime}–${params.rescheduleFields?.endTime}). Your booking schedule has been updated automatically. ${params.reason || ''}`,
        bodyUr:
          params.action === 'cancel'
            ? `${params.session.cemeteryName} کا وزٹنگ سیشن منسوخ کر دیا گیا ہے اور آپ کی بکنگ اپڈیٹ کر دی گئی ہے۔`
            : `${params.session.cemeteryName} کا وزٹنگ سیشن ${newDisplayDate} کو منتقل کر دیا گیا ہے اور آپ کی بکنگ خودکار طور پر اپڈیٹ ہو گئی ہے۔`,
      }).catch(() => {});

      const delivId = `${params.session.id}_${ownerId}_${eventType}_${Date.now()}`
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 120);
      await setDoc(doc(db, 'notification_deliveries', delivId), {
        idempotencyKey: delivId,
        ownerId: clamp(ownerId, 128),
        sessionId: clamp(params.session.id, 128),
        channel,
        eventType,
        status: 'delivered',
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }
  }

  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: `SESSION_${params.action.toUpperCase()}`,
    resourcePath: `visiting_sessions/${params.session.id}`,
    details: clamp(
      `${params.reason || `${params.session.cemeteryName} -> ${params.action}`} (${params.affectedBookings?.length || 0} booking(s) synced)`,
      350,
    ),
  });
}

export async function deleteAdminSession(sessionId: string, adminUid: string, adminEmail: string): Promise<void> {
  await deleteDoc(doc(db, 'visiting_sessions', sessionId));
  await appendAdminAuditLog({
    actorId: adminUid,
    actorEmail: adminEmail,
    action: 'SESSION_DELETED',
    resourcePath: `visiting_sessions/${sessionId}`,
  });
}

// -----------------------------------------------------------------------------
// 5. Bookings Management (Payment status is gateway-verified & read-only here)
// -----------------------------------------------------------------------------
export async function updateAdminBooking(params: {
  booking: BookingRecord;
  status: BookingStatus;
  assignedCaretakerId?: string;
  assignedCaretakerName?: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  await updateDoc(doc(db, 'bookings', params.booking.id), {
    status: params.status,
    assignedCaretakerId: clamp(params.assignedCaretakerId || params.booking.assignedCaretakerId, 128),
    assignedCaretakerName: clamp(
      params.assignedCaretakerName || params.booking.assignedCaretakerName,
      120,
    ),
    updatedAt: serverTimestamp(),
  });

  await sendAdminCustomerNotification({
    ownerId: params.booking.ownerId,
    channel: 'in_app',
    eventType: 'booking_updated',
    titleEn: `Booking Update (${params.booking.bookingRef})`,
    titleUr: `بکنگ کی اپڈیٹ (${params.booking.bookingRef})`,
    bodyEn: `Your booking for ${params.booking.deceasedName} is now "${params.status.replace(/_/g, ' ')}".`,
    bodyUr: `آپ کی بکنگ (${params.booking.bookingRef}) کی کیفیت اپڈیٹ ہو گئی ہے۔`,
  });

  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: 'BOOKING_UPDATED',
    resourcePath: `bookings/${params.booking.id}`,
    details: `${params.booking.bookingRef} -> ${params.status} (Caretaker: ${params.assignedCaretakerName || params.booking.assignedCaretakerName})`,
  });
}

// -----------------------------------------------------------------------------
// 6. Payments Management (Authorized Gateway Refund Only — No Manual Marking Paid)
// -----------------------------------------------------------------------------
export async function processAuthorizedPaymentRefund(params: {
  payment: AdminPaymentRecord;
  refundAmountPkr: number;
  reason: string;
  adminUid: string;
  adminEmail: string;
}): Promise<PaymentRefundEntry> {
  if (params.payment.status !== 'successful' && params.payment.status !== 'partially_refunded') {
    throw new Error('Only gateway-verified successful transactions are eligible for refund.');
  }
  const alreadyRefunded = params.payment.refundAmountPkr || 0;
  const maxRefundable = Math.max(0, params.payment.amountPkr - alreadyRefunded);
  if (params.refundAmountPkr <= 0 || params.refundAmountPkr > maxRefundable) {
    throw new Error(
      `Refund amount must be between PKR 1 and PKR ${maxRefundable.toLocaleString('en-PK')}.`,
    );
  }
  const trimmedReason = clamp(params.reason, 360);
  if (trimmedReason.length < 5) {
    throw new Error('Please enter a refund reason (at least 5 characters).');
  }

  // Step 1: Execute authorized server-side gateway refund process
  const idempotencyKey = `RFD-${params.payment.id}-${Date.now()}`;
  const gatewayResult = await requestAuthorizedGatewayRefund({
    actorUid: params.adminUid,
    adminEmail: params.adminEmail,
    paymentId: params.payment.id,
    transactionRef: params.payment.transactionRef,
    currentStatus: params.payment.status,
    originalAmountPkr: params.payment.amountPkr,
    alreadyRefundedPkr: alreadyRefunded,
    refundAmountPkr: params.refundAmountPkr,
    reason: trimmedReason,
    idempotencyKey,
  });

  const newEntry: PaymentRefundEntry = {
    refundRef: gatewayResult.refundRef,
    amountPkr: gatewayResult.refundAmountPkr,
    reason: gatewayResult.reason,
    processedBy: params.adminEmail || params.adminUid,
    processedAt: gatewayResult.processedAt,
    gatewayStatus: gatewayResult.gatewayStatus,
  };

  const totalRefunded = alreadyRefunded + gatewayResult.refundAmountPkr;
  const updatedHistory = [...(params.payment.refundHistory || []), newEntry].slice(-20);

  // Step 2: Persist gateway-authorized refund receipt on payment record
  await updateDoc(doc(db, 'payments', params.payment.id), {
    status: gatewayResult.gatewayStatus,
    refundAmountPkr: totalRefunded,
    refundRef: gatewayResult.refundRef,
    refundReason: gatewayResult.reason,
    refundedAt: serverTimestamp(),
    refundHistory: updatedHistory,
    updatedAt: serverTimestamp(),
  });

  // Step 3: Mirror refund status on linked booking if present
  if (params.payment.bookingId) {
    await updateDoc(doc(db, 'bookings', params.payment.bookingId), {
      paymentStatus: gatewayResult.gatewayStatus as PaymentStatus,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }

  // Step 4: Notify customer and write immutable audit log
  if (params.payment.ownerId) {
    await sendAdminCustomerNotification({
      ownerId: params.payment.ownerId,
      channel: 'in_app',
      eventType: 'payment_refunded',
      titleEn: `Refund Processed (${gatewayResult.refundRef})`,
      titleUr: `رقم کی واپسی مکمل (${gatewayResult.refundRef})`,
      bodyEn: `A gateway refund of PKR ${gatewayResult.refundAmountPkr.toLocaleString('en-PK')} for transaction ${params.payment.transactionRef} has been processed. Reason: ${gatewayResult.reason}`,
      bodyUr: `ٹرانزیکشن ${params.payment.transactionRef} کے لیے PKR ${gatewayResult.refundAmountPkr.toLocaleString('en-PK')} کی واپسی مکمل کر دی گئی ہے۔`,
    }).catch(() => {});
  }

  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: 'PAYMENT_GATEWAY_REFUNDED',
    resourcePath: `payments/${params.payment.id}`,
    details: `${gatewayResult.refundRef} — PKR ${gatewayResult.refundAmountPkr} (${gatewayResult.gatewayStatus}) | Reason: ${gatewayResult.reason}`,
  });

  return newEntry;
}

// -----------------------------------------------------------------------------
// 7. Expenses & Expense Heads
// -----------------------------------------------------------------------------
export async function createExpenseHead(params: {
  code: string;
  name: string;
  description: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const ref = await addDoc(collection(db, 'expense_heads'), {
    code: clamp(params.code.toUpperCase(), 24),
    name: clamp(params.name, 120),
    description: clamp(params.description, 300),
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: 'EXPENSE_HEAD_CREATED',
    resourcePath: `expense_heads/${ref.id}`,
    details: `${params.code} - ${params.name}`,
  });
}

export async function updateExpenseHead(params: {
  id: string;
  code: string;
  name: string;
  description: string;
  active: boolean;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  await updateDoc(doc(db, 'expense_heads', params.id), {
    code: clamp(params.code.toUpperCase(), 24),
    name: clamp(params.name, 120),
    description: clamp(params.description, 300),
    active: Boolean(params.active),
    updatedAt: serverTimestamp(),
  });
  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: 'EXPENSE_HEAD_UPDATED',
    resourcePath: `expense_heads/${params.id}`,
    details: `${params.code} - ${params.name} (${params.active ? 'Active' : 'Inactive'})`,
  });
}

export async function toggleExpenseHeadActive(
  headId: string,
  active: boolean,
  adminUid: string,
  adminEmail: string,
): Promise<void> {
  await updateDoc(doc(db, 'expense_heads', headId), {
    active,
    updatedAt: serverTimestamp(),
  });
  await appendAdminAuditLog({
    actorId: adminUid,
    actorEmail: adminEmail,
    action: active ? 'EXPENSE_HEAD_ACTIVATED' : 'EXPENSE_HEAD_DEACTIVATED',
    resourcePath: `expense_heads/${headId}`,
  });
}

export async function seedStandardExpenseHeads(
  existingHeads: ExpenseHead[],
  adminUid: string,
  adminEmail: string,
): Promise<number> {
  const existingNames = new Set(existingHeads.map((h) => h.name.trim().toLowerCase()));
  const existingCodes = new Set(existingHeads.map((h) => h.code.trim().toUpperCase()));
  let created = 0;

  for (const item of STANDARD_GRAVE_CARE_EXPENSE_HEADS) {
    if (
      existingNames.has(item.name.toLowerCase()) ||
      existingCodes.has(item.code.toUpperCase())
    ) {
      continue;
    }
    await addDoc(collection(db, 'expense_heads'), {
      code: item.code,
      name: item.name,
      description: item.description,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    created += 1;
  }

  if (created > 0) {
    await appendAdminAuditLog({
      actorId: adminUid,
      actorEmail: adminEmail,
      action: 'EXPENSE_HEADS_STANDARD_LOADED',
      resourcePath: 'expense_heads',
      details: `Added ${created} standard Grave Care expense head(s)`,
    });
  }
  return created;
}

export async function deleteExpenseHead(
  headId: string,
  usedExpensesCount: number,
  adminUid: string,
  adminEmail: string,
): Promise<void> {
  if (usedExpensesCount > 0) {
    throw new Error(
      `This expense head is referenced by ${usedExpensesCount} recorded expense(s) and cannot be deleted. Deactivate it instead to preserve accounting history.`,
    );
  }
  await deleteDoc(doc(db, 'expense_heads', headId));
  await appendAdminAuditLog({
    actorId: adminUid,
    actorEmail: adminEmail,
    action: 'EXPENSE_HEAD_DELETED',
    resourcePath: `expense_heads/${headId}`,
  });
}

export async function createExpenseEntry(params: {
  expenseCode?: string;
  expenseHeadId: string;
  expenseHeadName: string;
  title: string;
  amountPkr: number;
  expenseDate: string;
  paymentMethod: string;
  paidTo: string;
  referenceNumber: string;
  description: string;
  receiptFileName?: string;
  receiptMimeType?: string;
  receiptDataUrl?: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const yr = new Date().getFullYear();
  const rnd = Math.floor(1000 + Math.random() * 9000);
  const expenseCode = clamp(params.expenseCode || `EXP-${yr}-${rnd}`, 40);
  const desc = clamp(params.description, 600);
  const title = clamp(params.title || desc.slice(0, 80) || params.expenseHeadName, 160);

  const payload: Record<string, unknown> = {
    expenseCode,
    expenseHeadId: clamp(params.expenseHeadId, 64),
    expenseHeadName: clamp(params.expenseHeadName, 120),
    title,
    amountPkr: Math.max(1, Number(params.amountPkr)),
    expenseDate: clamp(params.expenseDate, 20),
    paymentMethod: clamp(params.paymentMethod || 'Cash', 48),
    paidTo: clamp(params.paidTo, 140),
    referenceNumber: clamp(params.referenceNumber, 80),
    description: desc,
    referenceNote: clamp(desc, 400),
    createdBy: clamp(params.adminUid, 128),
    addedByEmail: clamp(params.adminEmail, 180),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.receiptFileName && params.receiptDataUrl && params.receiptMimeType) {
    payload.receiptFileName = clamp(params.receiptFileName, 180);
    payload.receiptMimeType = params.receiptMimeType;
    payload.receiptDataUrl = params.receiptDataUrl;
  }

  const ref = await addDoc(collection(db, 'expenses'), payload);
  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: 'EXPENSE_RECORDED',
    resourcePath: `expenses/${ref.id}`,
    details: `${expenseCode} · ${params.expenseHeadName} — PKR ${params.amountPkr} (Paid to: ${params.paidTo || 'N/A'})`,
  });
}

export async function deleteExpenseEntry(expenseId: string, adminUid: string, adminEmail: string): Promise<void> {
  await deleteDoc(doc(db, 'expenses', expenseId));
  await appendAdminAuditLog({
    actorId: adminUid,
    actorEmail: adminEmail,
    action: 'EXPENSE_DELETED',
    resourcePath: `expenses/${expenseId}`,
  });
}

// -----------------------------------------------------------------------------
// 8. Cemeteries & Caretakers
// -----------------------------------------------------------------------------
export async function saveAdminCemetery(params: {
  id?: string;
  name: string;
  city: string;
  address: string;
  sections?: string[];
  gpsLocation?: string;
  active: boolean;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const slug =
    params.id ||
    clamp(
      `${params.city}_${params.name}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, ''),
      60,
    );
  await setDoc(
    doc(db, 'cemeteries', slug),
    {
      cemeteryId: slug,
      name: clamp(params.name, 140),
      city: clamp(params.city, 60),
      address: clamp(params.address, 240),
      sections: (params.sections || []).map((s) => clamp(s, 60)).filter(Boolean).slice(0, 30),
      gpsLocation: clamp(params.gpsLocation || '', 80),
      active: params.active,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: params.id ? 'CEMETERY_UPDATED' : 'CEMETERY_ADDED',
    resourcePath: `cemeteries/${slug}`,
    details: `${params.name} (${params.city}) — ${params.active ? 'Active' : 'Inactive'}`,
  });
}

export async function deleteAdminCemetery(id: string, adminUid: string, adminEmail: string): Promise<void> {
  await deleteDoc(doc(db, 'cemeteries', id));
  await appendAdminAuditLog({
    actorId: adminUid,
    actorEmail: adminEmail,
    action: 'CEMETERY_DELETED',
    resourcePath: `cemeteries/${id}`,
  });
}

export async function saveAdminCaretaker(params: {
  id?: string;
  caretakerCode: string;
  fullName: string;
  city: string;
  phone?: string;
  verificationStatus?: 'verified' | 'pending' | 'suspended';
  assignedCemeteries: string[];
  active: boolean;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const docId =
    params.id || clamp(params.caretakerCode.toLowerCase().replace(/[^a-z0-9_-]/g, '_'), 60);
  await setDoc(
    doc(db, 'caretakers', docId),
    {
      caretakerCode: clamp(params.caretakerCode.toUpperCase(), 32),
      fullName: clamp(params.fullName, 120),
      city: clamp(params.city, 60),
      phone: clamp(params.phone || '', 32),
      verificationStatus: params.verificationStatus || 'verified',
      assignedCemeteries: params.assignedCemeteries.slice(0, 15),
      active: params.active,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: params.id ? 'CARETAKER_UPDATED' : 'CARETAKER_ADDED',
    resourcePath: `caretakers/${docId}`,
    details: `${params.caretakerCode} — ${params.fullName} (${params.verificationStatus || 'verified'})`,
  });
}

export async function deleteAdminCaretaker(id: string, adminUid: string, adminEmail: string): Promise<void> {
  await deleteDoc(doc(db, 'caretakers', id));
  await appendAdminAuditLog({
    actorId: adminUid,
    actorEmail: adminEmail,
    action: 'CARETAKER_DELETED',
    resourcePath: `caretakers/${id}`,
  });
}

// -----------------------------------------------------------------------------
// 9. Announcements, Support Tickets & Settings
// -----------------------------------------------------------------------------
export async function createAdminAnnouncement(params: {
  titleEn: string;
  titleUr: string;
  bodyEn: string;
  bodyUr: string;
  audience: AdminAnnouncement['audience'];
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const ref = await addDoc(collection(db, 'announcements'), {
    titleEn: clamp(params.titleEn, 140),
    titleUr: clamp(params.titleUr || params.titleEn, 160),
    bodyEn: clamp(params.bodyEn, 600),
    bodyUr: clamp(params.bodyUr || params.bodyEn, 600),
    audience: params.audience,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: 'ANNOUNCEMENT_PUBLISHED',
    resourcePath: `announcements/${ref.id}`,
    details: params.titleEn,
  });
}

export async function toggleAnnouncementActive(
  id: string,
  active: boolean,
  adminUid: string,
  adminEmail: string,
): Promise<void> {
  await updateDoc(doc(db, 'announcements', id), {
    active,
    updatedAt: serverTimestamp(),
  });
  await appendAdminAuditLog({
    actorId: adminUid,
    actorEmail: adminEmail,
    action: active ? 'ANNOUNCEMENT_ACTIVATED' : 'ANNOUNCEMENT_ARCHIVED',
    resourcePath: `announcements/${id}`,
  });
}

export async function replyToSupportTicket(params: {
  ticket: AdminSupportTicket;
  status: AdminSupportTicket['status'];
  adminReply: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const payload = {
    status: params.status,
    adminReply: clamp(params.adminReply, 1200),
    updatedAt: serverTimestamp(),
  };
  await Promise.all([
    updateDoc(doc(db, 'supportTickets', params.ticket.id), payload).catch(() => {}),
    updateDoc(doc(db, 'support_tickets', params.ticket.id), payload).catch(() => {}),
  ]);

  if (params.adminReply.trim() && params.ticket.ownerId && params.ticket.ownerId !== 'guest_support') {
    await sendAdminCustomerNotification({
      ownerId: params.ticket.ownerId,
      channel: 'in_app',
      eventType: 'support_reply',
      titleEn: `Support Reply: ${params.ticket.subject}`,
      titleUr: `سپورٹ کا جواب: ${params.ticket.subject}`,
      bodyEn: clamp(params.adminReply, 500),
      bodyUr: clamp(params.adminReply, 500),
    });
  }

  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: 'SUPPORT_TICKET_UPDATED',
    resourcePath: `supportTickets/${params.ticket.id}`,
    details: `Marked ${params.status}`,
  });
}

export async function saveAdminSettings(params: {
  settings: Omit<AdminSettings, 'updatedAt'>;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  await setDoc(
    doc(db, 'admin_settings', 'global'),
    {
      businessName: clamp(params.settings.businessName, 120),
      defaultCurrency: params.settings.defaultCurrency,
      taxRatePercent: Math.min(30, Math.max(0, Number(params.settings.taxRatePercent) || 0)),
      supportEmail: clamp(params.settings.supportEmail, 180),
      supportWhatsapp: clamp(params.settings.supportWhatsapp, 32),
      autoApproveAccounts: Boolean(params.settings.autoApproveAccounts),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
  await appendAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: 'SETTINGS_UPDATED',
    resourcePath: 'admin_settings/global',
    details: `${params.settings.businessName} (${params.settings.defaultCurrency})`,
  });
}
