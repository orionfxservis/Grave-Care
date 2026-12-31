import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  BarChart3,
  Bell,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  CreditCard,
  Download,
  FileCheck2,
  FolderKanban,
  Globe,
  HelpCircle,
  Landmark,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Smartphone,
  Sparkles,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import {
  AdminDashboardSnapshot,
  deleteRejectedCustomerAccount,
  fetchAllAdminData,
  getCurrentAdminAccess,
  isAuthorizedAdminEmail,
  reviewCustomerAccount,
  subscribeAdminLiveUpdates,
} from '../lib/adminFirestoreService';
import {
  AccountStatus,
  AdminNavSection,
  AdminPermissionsMap,
  CustomerProfile,
} from '../types/app';
import { AdminOverviewSection } from './AdminOverviewSection';
import { AdminUsersSection } from './AdminUsersSection';
import {
  AdminBookingsSection,
  AdminCaretakersSection,
  AdminCemeteriesSection,
  AdminGraveVerificationSection,
} from './AdminOperationsSections';
import { AdminServicesSection } from './AdminServicesSection';
import { AdminSessionsSection } from './AdminSessionsSection';
import { AdminPaymentsSection } from './AdminPaymentsSection';
import { AdminExpensesSection } from './AdminExpensesSection';
import {
  AdminNotificationsSection,
  AdminReportsSection,
  AdminSettingsSection,
  AdminSupportSection,
} from './AdminFinanceAndCommsSections';
import { ADMIN_INPUT_CLS, ADMIN_LABEL_CLS, exportRowsToCsv } from './adminUi';
import { AdminLandingContentSection } from './AdminLandingContentSection';
import { BrandEmblem } from '../components/BrandEmblem';

interface NavItemConfig {
  id: AdminNavSection;
  label: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'overview',
    label: 'Dashboard Overview',
    subtitle: 'Live business metrics, approvals, bookings, revenue & expenses',
    icon: LayoutDashboard,
  },
  {
    id: 'users',
    label: 'Manage Users',
    subtitle: 'Review customer profiles, verification status, and approve or reject registrations',
    icon: Users,
  },
  {
    id: 'services',
    label: 'Manage Services',
    subtitle: 'Configure grave care services, pricing, and mobile availability',
    icon: Sparkles,
  },
  {
    id: 'sessions',
    label: 'Upcoming Visiting Sessions',
    subtitle: 'Announce cemetery visiting dates, booking windows, and slot capacities',
    icon: CalendarClock,
  },
  {
    id: 'bookings',
    label: 'Manage Bookings',
    subtitle: 'Track customer bookings, assign caretakers, and update visit progress',
    icon: ClipboardList,
  },
  {
    id: 'payments',
    label: 'Manage Payments',
    subtitle: 'Inspect verified transactions, payment statuses, and refunds',
    icon: CreditCard,
  },
  {
    id: 'expenses',
    label: 'Expenses',
    subtitle: 'Record operational costs, receipts, and view daily/monthly expense reports',
    icon: Wallet,
  },
  {
    id: 'expense_heads',
    label: 'Expense Heads',
    subtitle: 'Manage dynamic expense categories and view category expenditure history',
    icon: FolderKanban,
  },
  {
    id: 'cemeteries',
    label: 'Manage Cemeteries',
    subtitle: 'Maintain active Pakistani cemeteries synced to the mobile app',
    icon: Landmark,
  },
  {
    id: 'caretakers',
    label: 'Manage Caretakers',
    subtitle: 'Manage verified local cemetery caretakers and service zones',
    icon: UserCheck,
  },
  {
    id: 'grave_verification',
    label: 'Grave Verification',
    subtitle: 'Review grave certificates independently of customer account approval',
    icon: FileCheck2,
  },
  {
    id: 'notifications',
    label: 'Notifications & Announcements',
    subtitle: 'Publish live announcements and send customer notifications',
    icon: Bell,
  },
  {
    id: 'support',
    label: 'Customer Support',
    subtitle: 'Respond to customer inquiries and resolve support tickets',
    icon: HelpCircle,
  },
  {
    id: 'reports',
    label: 'Reports & Analytics',
    subtitle: 'Financial margins, expense heads, and geographic customer insights',
    icon: BarChart3,
  },
  {
    id: 'landing_content',
    label: 'Website Content',
    subtitle: 'Manage public landing page hero, about, gallery, reviews, contact & SEO',
    icon: Globe,
  },
  {
    id: 'settings',
    label: 'Admin Settings',
    subtitle: 'Global platform configuration and immutable security audit log',
    icon: Settings,
  },
];

const EMPTY_SNAPSHOT: AdminDashboardSnapshot = {
  users: [],
  graves: [],
  certificates: [],
  services: [],
  additionalCharges: [],
  sessions: [],
  bookings: [],
  payments: [],
  expenseHeads: [],
  expenses: [],
  cemeteries: [],
  caretakers: [],
  notifications: [],
  announcements: [],
  supportTickets: [],
  pendingReviews: [],
  adminUsers: [],
  auditLogs: [],
  customerConsents: [],
  settings: {
    businessName: 'Grave Care Pakistan',
    defaultCurrency: 'PKR',
    taxRatePercent: 5,
    supportEmail: 'gravecaresupport@gmail.com',
    supportWhatsapp: '+92 300 0000000',
    autoApproveAccounts: false,
    updatedAt: '—',
  },
};

export const AdminApp: React.FC<{
  onSwitchToCustomerApp?: () => void;
  onSwitchToLandingPage?: () => void;
}> = ({ onSwitchToCustomerApp, onSwitchToLandingPage }) => {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [adminPermissions, setAdminPermissions] = useState<AdminPermissionsMap>({});

  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [activeSection, setActiveSection] = useState<AdminNavSection>('overview');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [snapshot, setSnapshot] = useState<AdminDashboardSnapshot>(EMPTY_SNAPSHOT);
  const [loadingData, setLoadingData] = useState(false);
  const [selectedUser, setSelectedUser] = useState<CustomerProfile | null>(null);
  const [toast, setToast] = useState<string>('');
  const [globalSearch, setGlobalSearch] = useState('');
  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);
  const [cmsJumpRequest, setCmsJumpRequest] = useState<{
    tab: 'hero' | 'reviews';
    nonce: number;
  }>({ tab: 'hero', nonce: 0 });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 4500);
  }, []);

  const refreshData = useCallback(async () => {
    setLoadingData(true);
    try {
      const fresh = await fetchAllAdminData();
      setSnapshot(fresh);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to refresh live Firebase data.');
    } finally {
      setLoadingData(false);
    }
  }, [showToast]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (!user) {
        setIsAdmin(false);
        setIsSuperAdmin(false);
        setAdminPermissions({});
        setSnapshot(EMPTY_SNAPSHOT);
        setSelectedUser(null);
        setAuthChecking(false);
        return;
      }
      if (!user.emailVerified) {
        setIsAdmin(false);
        setIsSuperAdmin(false);
        setAdminPermissions({});
        setAuthChecking(false);
        setSnapshot(EMPTY_SNAPSHOT);
        setSelectedUser(null);
        return;
      }
      const access = await getCurrentAdminAccess(user.uid, user.email);
      setIsAdmin(access.allowed);
      setIsSuperAdmin(access.isSuperAdmin);
      setAdminPermissions(access.permissions);
      setAuthChecking(false);
      if (access.allowed) {
        await refreshData();
      } else {
        setSnapshot(EMPTY_SNAPSHOT);
        setSelectedUser(null);
      }
    });
    return () => unsub();
  }, [refreshData]);

  // Real-time Firestore listener so mobile registrations, bookings, graves & payments sync automatically
  useEffect(() => {
    if (!isAdmin || !authUser) return;
    return subscribeAdminLiveUpdates(() => {
      refreshData().catch(() => {});
    });
  }, [isAdmin, authUser, refreshData]);

  // Redirect delegated users automatically to their first allowed section
  useEffect(() => {
    if (!isAdmin || isSuperAdmin) return;
    const perm = adminPermissions[activeSection];
    if (perm?.read || perm?.edit) return;
    const firstAllowed = NAV_ITEMS.find(
      (item) => adminPermissions[item.id]?.read || adminPermissions[item.id]?.edit,
    );
    if (firstAllowed) {
      setActiveSection(firstAllowed.id);
    }
  }, [isAdmin, isSuperAdmin, adminPermissions, activeSection]);

  const handleEmailSignIn = async (e: React.FormEvent): Promise<boolean> => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, emailInput.trim(), passwordInput);
      if (!cred.user.emailVerified) {
        setAuthError(
          'Your administrator email is not verified yet. Click "Send Verification Email" in the banner above, verify your inbox link, then refresh.',
        );
        return true;
      }
      return true;
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      if (rawMsg.includes('auth/operation-not-allowed')) {
        setAuthError(
          'Email/Password sign-in is currently disabled in Firebase Authentication. Use "Continue with Authorized Google Account" below, or enable Email/Password in Firebase Console → Authentication → Sign-in method.',
        );
      } else if (
        rawMsg.includes('auth/invalid-credential') ||
        rawMsg.includes('auth/user-not-found') ||
        rawMsg.includes('auth/wrong-password')
      ) {
        setAuthError(
          'Invalid email or password, or this account has not been created in Firebase Authentication yet.',
        );
      } else {
        setAuthError(rawMsg || 'Sign-in failed. Check your credentials.');
      }
      return false;
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSendAdminVerificationEmail = async () => {
    if (!authUser) return;
    setAuthBusy(true);
    try {
      await sendEmailVerification(authUser);
      showToast(`Verification email sent to ${authUser.email}. Click the link in your inbox, then click Refresh Status.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send verification email.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRefreshVerificationStatus = async () => {
    if (!authUser) return;
    setAuthBusy(true);
    try {
      await authUser.reload();
      await authUser.getIdToken(true);
      const access = authUser.emailVerified
        ? await getCurrentAdminAccess(authUser.uid, authUser.email)
        : { allowed: false, isSuperAdmin: false, permissions: {} };
      setIsAdmin(access.allowed);
      setIsSuperAdmin(access.isSuperAdmin);
      setAdminPermissions(access.permissions);
      if (access.allowed) {
        await refreshData();
        showToast('Administrator email verified and connected.');
      } else if (!authUser.emailVerified) {
        showToast('Email is still not verified yet. Please click the verification link in your inbox first.');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to refresh verification status.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleSignIn = async (): Promise<boolean> => {
    setAuthError('');
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
      return false;
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoToCustomerApp = () => {
    if (onSwitchToCustomerApp) {
      onSwitchToCustomerApp();
    } else {
      window.dispatchEvent(new CustomEvent('gravecare:switch-view', { detail: 'customer' }));
    }
  };

  const requireAdminOrPrompt = useCallback((): boolean => {
    if (authUser && isAdmin) return true;
    showToast('Please sign in with your verified Administrator account to modify live Firebase records.');
    return false;
  }, [authUser, isAdmin, showToast]);

  const handleReviewUserAccount = async (
    user: CustomerProfile,
    status: AccountStatus,
    note: string,
  ) => {
    if (!requireAdminOrPrompt() || !authUser) return;
    if (status === 'rejected') {
      await deleteRejectedCustomerAccount({
        user,
        note,
        adminUid: authUser.uid,
        adminEmail: authUser.email || '',
      });
      if (selectedUser?.uid === user.uid) {
        setSelectedUser(null);
      }
      await refreshData();
      showToast(`Customer account "${user.fullName}" rejected and deleted from the database.`);
      return;
    }
    await reviewCustomerAccount({
      user,
      newStatus: status,
      note,
      adminUid: authUser.uid,
      adminEmail: authUser.email || '',
    });
    await refreshData();
    showToast(`Customer account "${user.fullName}" marked as ${status.replace(/_/g, ' ')}.`);
  };

  const currentNav = NAV_ITEMS.find((n) => n.id === activeSection) || NAV_ITEMS[0];
  const pendingUsersCount = snapshot.users.filter((u) => (u.accountStatus || 'pending') === 'pending').length;
  const pendingGravesCount = snapshot.graves.filter(
    (g) => g.verificationStatus === 'pending_verification' || g.verificationStatus === 'under_review',
  ).length;
  const openTicketsCount = snapshot.supportTickets.filter((t) => t.status !== 'resolved').length;
  const pendingReviewsCount = snapshot.pendingReviews.length;
  const unreadAdminAlerts = snapshot.notifications.filter(
    (n) =>
      (n.eventType === 'account_login_hold' || n.eventType === 'contact_administrator_request') &&
      !n.read,
  );
  const unreadAdminAlertsCount = unreadAdminAlerts.length;
  const totalActionAlerts =
    pendingUsersCount +
    pendingGravesCount +
    openTicketsCount +
    pendingReviewsCount +
    unreadAdminAlertsCount;

  const globalSearchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (q.length < 2) return [];
    const results: Array<{
      id: string;
      type: string;
      label: string;
      sub: string;
      onOpen: () => void;
    }> = [];
    for (const u of snapshot.users) {
      if (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.countryOfResidence.toLowerCase().includes(q)
      ) {
        results.push({
          id: `u-${u.uid}`,
          type: 'Customer',
          label: u.fullName,
          sub: `${u.email} · ${u.accountStatus || 'pending'}`,
          onOpen: () => {
            setSelectedUser(u);
            setActiveSection('users');
            setGlobalSearch('');
          },
        });
      }
      if (results.length >= 4) break;
    }
    for (const b of snapshot.bookings) {
      if (
        b.bookingRef.toLowerCase().includes(q) ||
        b.deceasedName.toLowerCase().includes(q) ||
        b.graveCode.toLowerCase().includes(q)
      ) {
        results.push({
          id: `b-${b.id}`,
          type: 'Booking',
          label: `${b.bookingRef} · ${b.deceasedName}`,
          sub: `${b.cemeteryName} · ${b.sessionDate}`,
          onOpen: () => {
            setActiveSection('bookings');
            setGlobalSearch('');
          },
        });
      }
      if (results.length >= 7) break;
    }
    for (const p of snapshot.payments) {
      if (
        p.transactionRef.toLowerCase().includes(q) ||
        (p.customerName || '').toLowerCase().includes(q)
      ) {
        results.push({
          id: `p-${p.id}`,
          type: 'Payment',
          label: p.transactionRef,
          sub: `${p.customerName || p.ownerId} · PKR ${p.amountPkr.toLocaleString('en-PK')}`,
          onOpen: () => {
            setActiveSection('payments');
            setGlobalSearch('');
          },
        });
      }
      if (results.length >= 10) break;
    }
    return results;
  }, [globalSearch, snapshot.bookings, snapshot.payments, snapshot.users]);

  const actor = { uid: authUser?.uid || '', email: authUser?.email || '' };

  const handleExportOverview = () => {
    exportRowsToCsv(
      'grave-care-dashboard-summary.csv',
      ['Metric', 'Value'],
      [
        ['Total Registered Users', snapshot.users.length],
        ['Pending User Approvals', pendingUsersCount],
        ['Registered Graves', snapshot.graves.length],
        ['Pending Grave Verifications', pendingGravesCount],
        ['Total Services', snapshot.services.length],
        ['Upcoming Visiting Sessions', snapshot.sessions.length],
        ['Total Bookings', snapshot.bookings.length],
        ['Total Payments Count', snapshot.payments.length],
        ['Total Expenses Count', snapshot.expenses.length],
      ],
    );
  };

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F5EF] p-6 text-[#183F32]">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#E6DFD1] bg-white px-8 py-7 shadow-sm">
          <BrandEmblem size={48} />
          <p className="text-xs font-semibold tracking-wide text-[#414B47]">
            Checking administrator session…
          </p>
        </div>
      </div>
    );
  }

  if (!authUser || !isAdmin) {
    const needsVerification =
      Boolean(authUser) && isAuthorizedAdminEmail(authUser?.email) && !authUser?.emailVerified;

    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F5EF] p-4 sm:p-6">
        <div className="w-full max-w-md rounded-2xl border border-[#E6DFD1] bg-white p-6 shadow-lg sm:p-7">
          <div className="flex flex-col items-center text-center">
            <BrandEmblem size={56} />
            <h1 className="mt-4 font-display text-2xl font-bold text-[#183F32]">
              Grave Care Admin Login
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#65716B]">
              Sign in with your authorized administrator email and password to access the dashboard.
            </p>
          </div>

          {authError ? (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs leading-relaxed text-rose-800">
              {authError}
            </div>
          ) : null}

          {toast ? (
            <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-[#D8C7A2] bg-[#EFE8D8] px-3.5 py-2.5 text-xs font-medium text-[#183F32]">
              <span>{toast}</span>
              <button type="button" onClick={() => setToast('')} className="text-[#183F32]">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          {authUser ? (
            <div className="mt-5 space-y-3 rounded-xl border border-[#D8C7A2]/80 bg-[#F7F5EF] p-4 text-xs">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#183F32]" />
                <div>
                  {needsVerification ? (
                    <>
                      <p className="font-semibold text-[#1F2623]">
                        Verify Administrator Email ({authUser.email})
                      </p>
                      <p className="mt-1 leading-relaxed text-[#65716B]">
                        Your email is authorized, but Firebase requires verification before unlocking
                        the Admin Dashboard. Send a verification email, click the link in your inbox,
                        then refresh.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold text-[#1F2623]">
                        Signed in as {authUser.email}
                      </p>
                      <p className="mt-1 leading-relaxed text-[#65716B]">
                        This account does not have administrator access. Sign out and log in with
                        your authorized administrator account.
                      </p>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                {needsVerification ? (
                  <>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={handleSendAdminVerificationEmail}
                      className="h-9 w-full rounded-lg bg-[#183F32] text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
                    >
                      Send Verification Email
                    </button>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={handleRefreshVerificationStatus}
                      className="h-9 w-full rounded-lg border border-[#D8C7A2] bg-white text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8]/60 disabled:opacity-50"
                    >
                      Refresh Status
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="h-9 w-full rounded-lg border border-[#E6DFD1] bg-white text-xs font-semibold text-[#1F2623] hover:bg-[#F7F5EF]"
                >
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <>
              <form
                onSubmit={async (e) => {
                  await handleEmailSignIn(e);
                }}
                className="mt-5 space-y-3.5"
              >
                <div>
                  <label htmlFor="admin-login-email" className={ADMIN_LABEL_CLS}>
                    Administrator Email
                  </label>
                  <input
                    id="admin-login-email"
                    required
                    type="email"
                    autoComplete="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="admin@orionfx.net"
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
                <div>
                  <label htmlFor="admin-login-password" className={ADMIN_LABEL_CLS}>
                    Password
                  </label>
                  <input
                    id="admin-login-password"
                    required
                    type="password"
                    autoComplete="current-password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••"
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#183F32] text-xs font-semibold text-[#F7F5EF] transition-colors hover:bg-[#112D23] disabled:opacity-50"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>{authBusy ? 'Signing in…' : 'Sign In'}</span>
                </button>
              </form>

              <div className="my-4 flex items-center gap-2 text-[11px] text-[#65716B]">
                <div className="h-px flex-1 bg-[#E6DFD1]" />
                <span>OR</span>
                <div className="h-px flex-1 bg-[#E6DFD1]" />
              </div>

              <button
                type="button"
                disabled={authBusy}
                onClick={handleGoogleSignIn}
                className="h-10 w-full rounded-xl border border-[#D8C7A2] bg-white text-xs font-semibold text-[#183F32] transition-colors hover:bg-[#EFE8D8]/60 disabled:opacity-50"
              >
                {authBusy ? 'Signing in…' : 'Continue with Authorized Google Account'}
              </button>
            </>
          )}

          {onSwitchToLandingPage ? (
            <button
              type="button"
              onClick={onSwitchToLandingPage}
              className="mt-5 w-full text-center text-xs font-medium text-[#65716B] hover:text-[#183F32]"
            >
              ← Back to Website
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#F7F5EF] text-[#1F2623]">
      {/* Fixed Dark Green Desktop Sidebar (Only inner menu nav scrolls up & down) */}
      <aside
        className={`hidden h-full shrink-0 flex-col overflow-hidden border-r border-[#112D23] bg-[#183F32] text-[#F7F5EF] transition-all duration-200 lg:flex ${
          collapsed ? 'w-[76px]' : 'w-[260px]'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/12 px-4">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="shrink-0">
              <BrandEmblem size={38} inverted />
            </div>
            {!collapsed ? (
              <div className="min-w-0">
                <p className="truncate text-[13px] font-bold tracking-wide text-[#F7F5EF]">
                  GRAVE CARE
                </p>
                <p className="truncate text-[11px] font-medium text-[#D8C7A2]">Admin Panel</p>
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label="Toggle sidebar"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/20 text-[#F7F5EF]/80 hover:bg-white/10 hover:text-[#F7F5EF]"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav
          aria-label="Admin navigation"
          className="flex-1 min-h-0 space-y-1 overflow-y-auto overscroll-contain px-3 py-3"
        >
          {!collapsed ? (
            <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#D8C7A2]/80">
              Menu
            </p>
          ) : null}
          {NAV_ITEMS.filter((item) => {
            if (isSuperAdmin) return true;
            const perm = adminPermissions[item.id];
            return Boolean(perm?.read || perm?.edit);
          }).map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            const badge =
              item.id === 'users'
                ? pendingUsersCount
                : item.id === 'grave_verification'
                  ? pendingGravesCount
                  : item.id === 'support'
                    ? openTicketsCount
                    : item.id === 'landing_content'
                      ? pendingReviewsCount
                      : item.id === 'notifications'
                        ? unreadAdminAlertsCount
                        : 0;

            return (
              <button
                key={item.id}
                type="button"
                title={collapsed ? item.label : undefined}
                onClick={() => {
                  setActiveSection(item.id);
                  if (item.id !== 'users') setSelectedUser(null);
                }}
                className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left text-[12.5px] transition-colors ${
                  active
                    ? 'bg-[#F7F5EF] font-semibold text-[#183F32] shadow-xs'
                    : 'font-medium text-[#F7F5EF]/80 hover:bg-white/10 hover:text-[#F7F5EF]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-[#183F32]' : 'text-[#D8C7A2]/90'
                    }`}
                  />
                  {!collapsed ? <span className="truncate">{item.label}</span> : null}
                </span>
                {!collapsed && badge > 0 ? (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      active
                        ? 'bg-[#183F32]/12 text-[#183F32]'
                        : 'bg-[#D8C7A2]/25 text-[#F7F5EF]'
                    }`}
                  >
                    {badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0 space-y-1.5 border-t border-white/12 p-3">
          {onSwitchToLandingPage ? (
            <button
              type="button"
              onClick={onSwitchToLandingPage}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-3 py-2 text-xs font-semibold text-[#F7F5EF] hover:bg-white/15"
            >
              <Globe className="h-3.5 w-3.5 shrink-0 text-[#D8C7A2]" />
              {!collapsed ? <span>Public Website</span> : null}
            </button>
          ) : null}
          <button
            type="button"
            onClick={handleGoToCustomerApp}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-[#F7F5EF] hover:bg-white/15"
          >
            <Smartphone className="h-3.5 w-3.5 shrink-0 text-[#D8C7A2]" />
            {!collapsed ? <span>Customer Mobile App</span> : null}
          </button>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#F7F5EF]/75 hover:bg-white/10 hover:text-[#F7F5EF]"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!collapsed ? <span>Sign Out</span> : null}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Sidebar (Dark Green + Off-White Selector) */}
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="flex h-screen w-72 flex-col bg-[#183F32] text-[#F7F5EF] shadow-2xl">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/12 px-4">
              <div className="flex items-center gap-2.5">
                <BrandEmblem size={34} inverted />
                <div>
                  <p className="text-xs font-bold tracking-wide text-[#F7F5EF]">GRAVE CARE</p>
                  <p className="text-[11px] text-[#D8C7A2]">Admin Panel</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1 text-[#F7F5EF]/80 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 min-h-0 space-y-1 overflow-y-auto p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs ${
                      active
                        ? 'bg-[#F7F5EF] font-semibold text-[#183F32]'
                        : 'font-medium text-[#F7F5EF]/80 hover:bg-white/10 hover:text-[#F7F5EF]'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${active ? 'text-[#183F32]' : 'text-[#D8C7A2]/90'}`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="shrink-0 border-t border-white/12 p-3">
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  handleGoToCustomerApp();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-[#F7F5EF]"
              >
                <Smartphone className="h-3.5 w-3.5 text-[#D8C7A2]" /> Customer Mobile App
              </button>
            </div>
          </div>
          <div className="flex-1 bg-[#112D23]/45" onClick={() => setMobileNavOpen(false)} />
        </div>
      ) : null}

      {/* Main Workspace Canvas (Scrolls independently while left sidebar remains fixed) */}
      <div
        className={`flex h-full min-w-0 flex-1 flex-col overscroll-contain ${
          activeSection === 'sessions' ? 'overflow-hidden' : 'overflow-y-auto'
        }`}
      >
        {/* Top Header Bar */}
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#E6DFD1] bg-[#F7F5EF]/95 px-5 backdrop-blur">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg border border-[#E6DFD1] bg-white p-1.5 text-[#183F32] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-[#183F32]">{currentNav.label}</h1>
              <p className="hidden truncate text-xs text-[#65716B] sm:block">
                {currentNav.subtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Global Admin Search */}
            <div className="relative hidden w-56 xl:block">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#65716B]" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search users, bookings, TXN..."
                className="h-9 w-full rounded-xl border border-[#E6DFD1] bg-white pl-8 pr-3 text-xs text-[#1F2623] placeholder:text-[#65716B]/75 focus:border-[#183F32] focus:outline-none focus:ring-2 focus:ring-[#183F32]/15"
              />
              {globalSearchResults.length > 0 ? (
                <div className="absolute right-0 top-10 z-40 w-80 overflow-hidden rounded-xl border border-[#E6DFD1] bg-white shadow-xl">
                  <div className="border-b border-[#EFE8D8] bg-[#F7F5EF] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#65716B]">
                    Quick Search Results
                  </div>
                  <div className="max-h-72 divide-y divide-[#EFE8D8] overflow-y-auto">
                    {globalSearchResults.map((res) => (
                      <button
                        key={res.id}
                        type="button"
                        onClick={res.onOpen}
                        className="flex w-full items-start justify-between gap-2 px-3 py-2 text-left hover:bg-[#F7F5EF]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#183F32]">{res.label}</p>
                          <p className="truncate text-[11px] text-[#65716B]">{res.sub}</p>
                        </div>
                        <span className="shrink-0 rounded bg-[#EFE8D8] px-1.5 py-0.5 text-[10px] font-semibold text-[#183F32]">
                          {res.type}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Admin Notification Centre Popover */}
            <div className="relative">
              <button
                type="button"
                aria-label="Notification centre"
                onClick={() => setNotifPopoverOpen((o) => !o)}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6DFD1] bg-white text-[#183F32] hover:bg-[#EFE8D8]/60"
              >
                <Bell className="h-4 w-4" />
                {totalActionAlerts > 0 ? (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#183F32] px-1 text-[9px] font-bold text-[#F7F5EF] tabular-nums">
                    {totalActionAlerts}
                  </span>
                ) : null}
              </button>
              {notifPopoverOpen ? (
                <div className="absolute right-0 top-11 z-40 w-80 overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-[#EFE8D8] bg-[#F7F5EF] px-4 py-2.5">
                    <span className="text-xs font-bold text-[#183F32]">Notification Centre</span>
                    <button
                      type="button"
                      onClick={() => setNotifPopoverOpen(false)}
                      className="text-[#65716B] hover:text-[#183F32]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="divide-y divide-[#EFE8D8] text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSection('users');
                        setNotifPopoverOpen(false);
                      }}
                      className="flex w-full items-center justify-between px-4 py-2.5 text-left hover:bg-[#F7F5EF]"
                    >
                      <span className="font-medium text-[#1F2623]">Pending User Approvals</span>
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 font-bold text-amber-800 tabular-nums">
                        {pendingUsersCount}
                      </span>
                    </button>
                    {snapshot.users
                      .filter((u) => (u.accountStatus || 'pending') === 'pending')
                      .slice(0, 3)
                      .map((u) => (
                        <button
                          key={`pending-alert-${u.uid}`}
                          type="button"
                          onClick={() => {
                            setSelectedUser(u);
                            setActiveSection('users');
                            setNotifPopoverOpen(false);
                          }}
                          className="flex w-full flex-col gap-0.5 bg-amber-50/40 px-4 py-2 text-left hover:bg-amber-50"
                        >
                          <span className="font-semibold text-[#183F32] truncate">
                            {u.fullName}
                          </span>
                          <span className="text-[11px] text-[#65716B] truncate">
                            {u.email} · {u.emailVerified ? 'Email Verified' : 'Email Pending'}
                          </span>
                        </button>
                      ))}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSection('landing_content');
                        setCmsJumpRequest((prev) => ({ tab: 'reviews', nonce: prev.nonce + 1 }));
                        setNotifPopoverOpen(false);
                      }}
                      className="flex w-full items-center justify-between px-4 py-2.5 text-left hover:bg-[#F7F5EF]"
                    >
                      <span className="font-medium text-[#1F2623]">Pending Review Approvals</span>
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 font-bold text-amber-800 tabular-nums">
                        {pendingReviewsCount}
                      </span>
                    </button>
                    {snapshot.pendingReviews.slice(0, 3).map((rev) => (
                      <button
                        key={`pending-rev-${rev.id}`}
                        type="button"
                        onClick={() => {
                          setActiveSection('landing_content');
                          setCmsJumpRequest((prev) => ({ tab: 'reviews', nonce: prev.nonce + 1 }));
                          setNotifPopoverOpen(false);
                        }}
                        className="flex w-full flex-col gap-0.5 bg-amber-50/40 px-4 py-2 text-left hover:bg-amber-50"
                      >
                        <span className="truncate font-semibold text-[#183F32]">
                          {rev.displayName} ({rev.rating}/5 ★)
                        </span>
                        <span className="truncate text-[11px] text-[#65716B]">
                          {rev.serviceCategory} · Pending Approval
                        </span>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSection('grave_verification');
                        setNotifPopoverOpen(false);
                      }}
                      className="flex w-full items-center justify-between px-4 py-2.5 text-left hover:bg-[#F7F5EF]"
                    >
                      <span className="font-medium text-[#1F2623]">Pending Grave Verifications</span>
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 font-bold text-amber-800 tabular-nums">
                        {pendingGravesCount}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSection('support');
                        setNotifPopoverOpen(false);
                      }}
                      className="flex w-full items-center justify-between px-4 py-2.5 text-left hover:bg-[#F7F5EF]"
                    >
                      <span className="font-medium text-[#1F2623]">Open Support Tickets</span>
                      <span className="rounded-md bg-[#EFE8D8] px-2 py-0.5 font-bold text-[#183F32] tabular-nums">
                        {openTicketsCount}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSection('notifications');
                        setNotifPopoverOpen(false);
                      }}
                      className="flex w-full items-center justify-between px-4 py-2.5 text-left hover:bg-[#F7F5EF]"
                    >
                      <span className="font-medium text-[#1F2623]">Account Hold & Admin Messages</span>
                      <span
                        className={`rounded-md px-2 py-0.5 font-bold tabular-nums ${
                          unreadAdminAlertsCount > 0
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-[#EFE8D8] text-[#183F32]'
                        }`}
                      >
                        {unreadAdminAlertsCount}
                      </span>
                    </button>
                    {unreadAdminAlerts.slice(0, 4).map((alert) => {
                      const isHold = alert.eventType === 'account_login_hold';
                      return (
                        <button
                          key={`admin-alert-${alert.id}`}
                          type="button"
                          onClick={() => {
                            setActiveSection('notifications');
                            setNotifPopoverOpen(false);
                          }}
                          className={`flex w-full flex-col gap-0.5 px-4 py-2 text-left ${
                            isHold
                              ? 'bg-rose-50/50 hover:bg-rose-50'
                              : 'bg-amber-50/50 hover:bg-amber-50'
                          }`}
                        >
                          <span
                            className={`truncate font-semibold ${
                              isHold ? 'text-rose-800' : 'text-[#183F32]'
                            }`}
                          >
                            {alert.titleEn}
                          </span>
                          <span className="truncate text-[11px] text-[#65716B]">
                            {alert.bodyEn}
                          </span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSection('notifications');
                        setNotifPopoverOpen(false);
                      }}
                      className="w-full bg-[#F7F5EF]/70 px-4 py-2 text-center text-[11px] font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
                    >
                      Open Notifications & Announcements →
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            {authUser && isAdmin ? (
              <button
                type="button"
                onClick={refreshData}
                disabled={loadingData}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#D8C7A2] bg-white px-3 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8]/60 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{loadingData ? 'Syncing…' : 'Sync Firebase'}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={handleGoogleSignIn}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#D8C7A2] bg-white px-3 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8]/70 disabled:opacity-50"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>{authBusy ? 'Signing in…' : 'Admin Sign In'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportOverview}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#183F32] px-3.5 text-xs font-semibold text-[#F7F5EF] shadow-xs hover:bg-[#112D23]"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export Report</span>
            </button>

            {authUser ? (
              <div className="hidden items-center gap-2 rounded-xl border border-[#E6DFD1] bg-white px-3 py-1.5 md:flex">
                <span
                  className={`h-2 w-2 rounded-full ${isAdmin ? 'bg-[#183F32]' : 'bg-amber-500'}`}
                />
                <span className="max-w-[160px] truncate text-[11px] font-semibold text-[#1F2623]">
                  {authUser.email}
                </span>
              </div>
            ) : null}
          </div>
        </header>

        {/* Live Toast Banner */}
        {toast ? (
          <div className="mx-5 mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#D8C7A2] bg-[#EFE8D8] px-4 py-2.5 text-xs font-medium text-[#183F32] lg:mx-6">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#183F32]" />
              {toast}
            </span>
            <button type="button" onClick={() => setToast('')} className="text-[#183F32]">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {/* Active Section Body */}
        <main
          className={`mx-auto w-full max-w-[1440px] flex-1 p-5 lg:p-6 ${
            activeSection === 'sessions' ? 'flex min-h-0 flex-col overflow-hidden' : ''
          }`}
        >
          {!isSuperAdmin && !adminPermissions[activeSection]?.edit ? (
            <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-950">
              <Lock className="h-4 w-4 shrink-0 text-amber-700" />
              <span>
                <strong>Read-Only Access:</strong> You can view this section, but Edit permission
                has not been granted by the administrator.
              </span>
            </div>
          ) : null}

          {!isSuperAdmin &&
          !adminPermissions[activeSection]?.read &&
          !adminPermissions[activeSection]?.edit ? (
            <div className="rounded-2xl border border-[#E6DFD1] bg-white p-8 text-center space-y-2">
              <Lock className="mx-auto h-6 w-6 text-amber-600" />
              <h3 className="text-sm font-bold text-[#183F32]">Access Not Assigned</h3>
              <p className="text-xs text-[#65716B]">
                Please select one of your assigned sections from the menu or contact the system
                administrator.
              </p>
            </div>
          ) : null}

          {(isSuperAdmin ||
            adminPermissions[activeSection]?.read ||
            adminPermissions[activeSection]?.edit) && (
            <div
              className={`${
                activeSection === 'sessions' ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : ''
              } ${
                !isSuperAdmin && !adminPermissions[activeSection]?.edit
                  ? 'select-text [&_button[type=submit]]:opacity-45 [&_button[type=submit]]:pointer-events-none'
                  : ''
              }`}
            >
          {activeSection === 'overview' && (
            <AdminOverviewSection
              data={snapshot}
              onNavigate={(sec) => {
                setSelectedUser(null);
                setActiveSection(sec);
              }}
              onInspectUser={(u) => {
                setSelectedUser(u);
                setActiveSection('users');
              }}
              onQuickApproveUser={(u) =>
                handleReviewUserAccount(u, 'approved', 'Approved from Dashboard Overview.')
              }
            />
          )}

          {activeSection === 'users' && (
            <AdminUsersSection
              data={snapshot}
              actor={actor}
              isSuperAdmin={isSuperAdmin}
              selectedUser={selectedUser}
              onSelectUser={setSelectedUser}
              onReviewAccount={handleReviewUserAccount}
              onRefresh={refreshData}
              onToast={showToast}
              onOpenGraveVerification={() => {
                setSelectedUser(null);
                setActiveSection('grave_verification');
              }}
            />
          )}

          {activeSection === 'services' && (
            <AdminServicesSection
              data={snapshot}
              actor={actor}
              onRefresh={refreshData}
              onToast={showToast}
            />
          )}

          {activeSection === 'sessions' && (
            <AdminSessionsSection
              data={snapshot}
              actor={actor}
              onRefresh={refreshData}
              onToast={showToast}
            />
          )}

          {activeSection === 'bookings' && (
            <AdminBookingsSection
              data={snapshot}
              actor={actor}
              onRefresh={refreshData}
              onToast={showToast}
            />
          )}

          {activeSection === 'payments' && (
            <AdminPaymentsSection
              data={snapshot}
              actor={actor}
              onRefresh={refreshData}
              onToast={showToast}
            />
          )}

          {(activeSection === 'expenses' || activeSection === 'expense_heads') && (
            <AdminExpensesSection
              data={snapshot}
              actor={actor}
              initialTab={activeSection === 'expense_heads' ? 'heads' : 'entry'}
              onRefresh={refreshData}
              onToast={showToast}
            />
          )}

          {activeSection === 'cemeteries' && (
            <AdminCemeteriesSection
              data={snapshot}
              actor={actor}
              onRefresh={refreshData}
              onToast={showToast}
            />
          )}

          {activeSection === 'caretakers' && (
            <AdminCaretakersSection
              data={snapshot}
              actor={actor}
              onRefresh={refreshData}
              onToast={showToast}
            />
          )}

          {activeSection === 'grave_verification' && (
            <AdminGraveVerificationSection
              data={snapshot}
              actor={actor}
              onRefresh={refreshData}
              onToast={showToast}
            />
          )}

          {activeSection === 'notifications' && (
            <AdminNotificationsSection
              data={snapshot}
              actor={actor}
              onRefresh={refreshData}
              onToast={showToast}
            />
          )}

          {activeSection === 'support' && (
            <AdminSupportSection
              data={snapshot}
              actor={actor}
              onRefresh={refreshData}
              onToast={showToast}
            />
          )}

          {activeSection === 'reports' && <AdminReportsSection data={snapshot} />}

          {activeSection === 'landing_content' && (
            <AdminLandingContentSection
              data={snapshot}
              actor={actor}
              onToast={showToast}
              onPreviewPublicSite={onSwitchToLandingPage}
              jumpRequest={cmsJumpRequest}
              onReviewsChanged={refreshData}
            />
          )}

          {activeSection === 'settings' && (
            <AdminSettingsSection
              data={snapshot}
              actor={actor}
              onRefresh={refreshData}
              onToast={showToast}
            />
          )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
