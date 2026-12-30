import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Globe,
  HelpCircle,
  Landmark,
  Mail,
  MessageSquare,
  Phone,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { AdminDashboardSnapshot } from '../lib/adminFirestoreService';
import { AccountStatus, CustomerProfile } from '../types/app';
import {
  AccountStatusBadge,
  ADMIN_INPUT_CLS,
  ADMIN_LABEL_CLS,
  AdminEmptyState,
  AdminPagination,
  BookingStatusBadge,
  exportRowsToCsv,
  formatPkr,
  GraveStatusBadge,
  PaymentStatusBadge,
} from './adminUi';

interface AdminUsersSectionProps {
  data: AdminDashboardSnapshot;
  selectedUser: CustomerProfile | null;
  onSelectUser: (user: CustomerProfile | null) => void;
  onReviewAccount: (user: CustomerProfile, status: AccountStatus, note: string) => Promise<void>;
  onOpenGraveVerification: () => void;
}

export const AdminUsersSection: React.FC<AdminUsersSectionProps> = ({
  data,
  selectedUser,
  onSelectUser,
  onReviewAccount,
  onOpenGraveVerification,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus>('all');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 15;
  const [modalState, setModalState] = useState<{
    user: CustomerProfile;
    action: 'rejected' | 'info_requested' | 'suspended';
  } | null>(null);
  const [actionNote, setActionNote] = useState('');
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const counts = useMemo(() => {
    const all = data.users.length;
    const pending = data.users.filter((u) => (u.accountStatus || 'pending') === 'pending').length;
    const approved = data.users.filter((u) => u.accountStatus === 'approved').length;
    const rejected = data.users.filter((u) => u.accountStatus === 'rejected').length;
    const info_requested = data.users.filter((u) => u.accountStatus === 'info_requested').length;
    const suspended = data.users.filter((u) => u.accountStatus === 'suspended').length;
    return { all, pending, approved, rejected, info_requested, suspended };
  }, [data.users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.users.filter((u) => {
      const st = u.accountStatus || 'pending';
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        u.uid.toLowerCase().includes(q) ||
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.mobileNumber.toLowerCase().includes(q) ||
        u.whatsappNumber.toLowerCase().includes(q) ||
        u.countryOfResidence.toLowerCase().includes(q)
      );
    });
  }, [data.users, searchQuery, statusFilter]);

  const handleApproveDirect = async (user: CustomerProfile) => {
    setSubmitting(true);
    try {
      await onReviewAccount(user, 'approved', 'Profile reviewed and approved by administrator.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalState || !actionNote.trim()) return;
    setSubmitting(true);
    setModalError('');
    try {
      await onReviewAccount(modalState.user, modalState.action, actionNote.trim());
      if (modalState.action === 'rejected' && statusFilter === 'rejected' && counts.rejected <= 1) {
        setStatusFilter('all');
      }
      setModalState(null);
      setActionNote('');
      setModalError('');
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Could not complete this action. Please verify your admin permissions and try again.';
      setModalError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportUsers = () => {
    exportRowsToCsv(
      'grave-care-users.csv',
      [
        'User ID',
        'Full Name',
        'Email',
        'Phone Number',
        'International Mobile (Optional)',
        'WhatsApp Number',
        'Country',
        'Registration Date',
        'Email Verified',
        'Mobile Verified',
        'Account Status',
      ],
      filteredUsers.map((u) => [
        u.uid,
        u.fullName,
        u.email,
        `${u.countryCode} ${u.mobileNumber}`,
        u.internationalMobileNumber || '—',
        u.whatsappNumber || '—',
        u.countryOfResidence || '—',
        u.createdAt || '—',
        u.emailVerified ? 'Verified' : 'Unverified',
        u.mobileVerified ? 'Verified' : 'Unverified',
        u.accountStatus || 'pending',
      ]),
    );
  };

  // Detailed User Profile View (All 12 Required Sections)
  if (selectedUser) {
    const liveUser = data.users.find((u) => u.uid === selectedUser.uid) || selectedUser;
    const userGraves = data.graves.filter((g) => g.ownerId === liveUser.uid);
    const userCerts = data.certificates.filter((c) => c.ownerId === liveUser.uid);
    const userBookings = data.bookings.filter((b) => b.ownerId === liveUser.uid);
    const userPayments = data.payments.filter((p) => p.ownerId === liveUser.uid);
    const userNotifications = data.notifications.filter((n) => n.ownerId === liveUser.uid);
    const userAudit = data.auditLogs.filter((l) => l.resourcePath.includes(liveUser.uid));

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectUser(null)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6DFD1] bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:border-[#183F32] hover:text-[#183F32]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to All Users
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={submitting || liveUser.accountStatus === 'approved'}
              onClick={() => handleApproveDirect(liveUser)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#183F32] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#112D23] disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Approve Account
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setActionNote('');
                setModalError('');
                setModalState({ user: liveUser, action: 'info_requested' });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100 disabled:opacity-50"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              Request Additional Info
            </button>
            <button
              type="button"
              disabled={submitting || liveUser.accountStatus === 'suspended'}
              onClick={() => {
                setActionNote('');
                setModalError('');
                setModalState({ user: liveUser, action: 'suspended' });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-stone-100 px-3.5 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-200 disabled:opacity-50"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Suspend Account
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setActionNote('');
                setModalError('');
                setModalState({ user: liveUser, action: 'rejected' });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
            >
              <XCircle className="h-3.5 w-3.5" />
              Reject Account
            </button>
          </div>
        </div>

        {/* Separation Notice */}
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-950">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#183F32]" />
          <p>
            <span className="font-semibold">Account Approval vs. Grave Verification:</span>{' '}
            Approving or rejecting a customer account here only controls account access. Each
            registered grave and its uploaded certificates are reviewed separately under{' '}
            <button
              type="button"
              onClick={onOpenGraveVerification}
              className="font-semibold underline hover:text-[#183F32]"
            >
              Grave Verification
            </button>
            .
          </p>
        </div>

        {/* Personal Info & Verification Summary Card */}
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-bold text-stone-900">{liveUser.fullName}</h2>
                <AccountStatusBadge status={liveUser.accountStatus} />
              </div>
              <p className="mt-0.5 font-mono text-xs text-stone-500">User ID: {liveUser.uid}</p>
            </div>
            <div className="text-right text-xs text-stone-500">
              <p>Registered: {liveUser.createdAt || '—'}</p>
              {liveUser.reviewedAt ? (
                <p className="mt-0.5">
                  Reviewed {liveUser.reviewedAt} by {liveUser.reviewedBy || 'Admin'}
                </p>
              ) : null}
            </div>
          </div>

          {liveUser.accountStatusNote ? (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-950">
              <span className="font-semibold">Admin Review Note:</span> {liveUser.accountStatusNote}
            </div>
          ) : null}

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-stone-100 bg-[#F7F5EF]/70 p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-stone-500">
                <Mail className="h-3.5 w-3.5" /> Email & Verification
              </p>
              <p className="mt-1 truncate text-xs font-semibold text-stone-900">{liveUser.email}</p>
              <p
                className={`mt-1 text-[11px] font-semibold ${
                  liveUser.emailVerified ? 'text-[#183F32]' : 'text-amber-700'
                }`}
              >
                {liveUser.emailVerified ? '✓ Email Verified' : '• Email Pending Verification'}
              </p>
            </div>

            <div className="rounded-xl border border-stone-100 bg-[#F7F5EF]/70 p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-stone-500">
                <Phone className="h-3.5 w-3.5" /> Phone & Contact
              </p>
              <p className="mt-1 text-xs font-semibold text-stone-900 tabular-nums">
                {liveUser.countryCode} {liveUser.mobileNumber || '—'}
              </p>
              {liveUser.internationalMobileNumber ? (
                <p className="mt-0.5 text-[11px] text-stone-600 tabular-nums">
                  Intl: {liveUser.internationalMobileNumber}
                </p>
              ) : null}
              <p
                className={`mt-1 text-[11px] font-semibold ${
                  liveUser.mobileVerified ? 'text-[#183F32]' : 'text-amber-700'
                }`}
              >
                {liveUser.mobileVerified ? '✓ Mobile OTP Verified' : '• Phone on file'}
              </p>
            </div>

            <div className="rounded-xl border border-stone-100 bg-[#F7F5EF]/70 p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-stone-500">
                <MessageSquare className="h-3.5 w-3.5" /> WhatsApp Number
              </p>
              <p className="mt-1 text-xs font-semibold text-stone-900 tabular-nums">
                {liveUser.whatsappNumber || 'Not provided'}
              </p>
              <p className="mt-1 text-[11px] text-stone-500">Primary family notification line</p>
            </div>

            <div className="rounded-xl border border-stone-100 bg-[#F7F5EF]/70 p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-stone-500">
                <Globe className="h-3.5 w-3.5" /> Residence & Language
              </p>
              <p className="mt-1 text-xs font-semibold text-stone-900">
                {liveUser.countryOfResidence || 'Not provided'}
              </p>
              <p className="mt-1 text-[11px] text-stone-500">
                Preferred Language:{' '}
                <span className="font-semibold text-stone-800">
                  {liveUser.preferredLanguage === 'ur' ? 'Urdu (اردو)' : 'English'}
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Registered Graves + Grave Certificates */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-stone-900">
                <Landmark className="h-4 w-4 text-[#183F32]" />
                Registered Graves ({userGraves.length})
              </h3>
              <button
                type="button"
                onClick={onOpenGraveVerification}
                className="text-xs font-semibold text-[#183F32] hover:underline"
              >
                Verify Graves →
              </button>
            </div>
            {userGraves.length === 0 ? (
              <p className="text-xs text-stone-500">No graves registered under this customer yet.</p>
            ) : (
              <div className="divide-y divide-[#E6DFD1]/70">
                {userGraves.map((g) => (
                  <div key={g.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div>
                      <p className="text-xs font-semibold text-stone-900">
                        {g.deceasedFullName} ({g.graveCode})
                      </p>
                      <p className="text-[11px] text-stone-500">
                        {g.cemeteryName}, {g.city} · Grave #{g.graveNumber}
                      </p>
                    </div>
                    <GraveStatusBadge status={g.verificationStatus} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-stone-900">
              <FileText className="h-4 w-4 text-[#183F32]" />
              Grave Certificates & Documents ({userCerts.length})
            </h3>
            {userCerts.length === 0 ? (
              <p className="text-xs text-stone-500">
                No grave verification documents uploaded by this customer.
              </p>
            ) : (
              <div className="divide-y divide-[#E6DFD1]/70">
                {userCerts.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-stone-900">{c.fileName}</p>
                      <p className="text-[11px] capitalize text-stone-500">
                        {c.docType.replace(/_/g, ' ')} · {(c.fileSizeBytes / 1024).toFixed(1)} KB ·{' '}
                        {c.uploadedAt}
                      </p>
                    </div>
                    <span className="shrink-0 rounded bg-stone-100 px-2 py-0.5 font-mono text-[10px] text-stone-600">
                      {c.mimeType.split('/')[1]?.toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Booking History + Payment History */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5">
            <h3 className="mb-3 text-sm font-semibold text-stone-900">
              Booking History ({userBookings.length})
            </h3>
            {userBookings.length === 0 ? (
              <p className="text-xs text-stone-500">No service bookings submitted yet.</p>
            ) : (
              <div className="divide-y divide-[#E6DFD1]/70">
                {userBookings.map((b) => (
                  <div key={b.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-stone-900">
                        {b.bookingRef} · {b.deceasedName}
                      </p>
                      <p className="text-[11px] text-stone-500">
                        {b.sessionDate} · {b.serviceNames.join(', ')}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-stone-900 tabular-nums">
                        {formatPkr(b.totalPkr)}
                      </p>
                      <BookingStatusBadge status={b.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5">
            <h3 className="mb-3 text-sm font-semibold text-stone-900">
              Payment History ({userPayments.length})
            </h3>
            {userPayments.length === 0 ? (
              <p className="text-xs text-stone-500">No verified payment records yet.</p>
            ) : (
              <div className="divide-y divide-[#E6DFD1]/70">
                {userPayments.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-stone-900">{p.transactionRef}</p>
                      <p className="text-[11px] text-stone-500">
                        {p.createdAt} · {p.method || 'Gateway'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-stone-900 tabular-nums">
                        {formatPkr(p.amountPkr)}
                      </span>
                      <PaymentStatusBadge status={p.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Account Activity */}
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5">
          <h3 className="mb-3 text-sm font-semibold text-stone-900">
            Account Activity & Notifications ({userAudit.length + userNotifications.length})
          </h3>
          {userAudit.length === 0 && userNotifications.length === 0 ? (
            <p className="text-xs text-stone-500">
              No administrative review actions or notifications recorded yet for this account.
            </p>
          ) : (
            <div className="divide-y divide-[#E6DFD1]/70 text-xs">
              {userAudit.map((log) => (
                <div key={log.id} className="flex items-center justify-between gap-3 py-2">
                  <div>
                    <span className="font-semibold text-stone-900">{log.action}</span>
                    {log.details ? <span className="text-stone-600"> — {log.details}</span> : null}
                  </div>
                  <span className="shrink-0 text-[11px] text-stone-400">{log.createdAt}</span>
                </div>
              ))}
              {userNotifications.slice(0, 8).map((n) => (
                <div key={n.id} className="flex items-center justify-between gap-3 py-2">
                  <div>
                    <span className="font-semibold text-[#183F32]">[{n.channel}] {n.titleEn}</span>
                    <p className="text-[11px] text-stone-500">{n.bodyEn}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-stone-400">
                    {n.read ? 'Read' : 'Delivered'} · {n.createdAt}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Rejection / Additional Info Modal */}
        {modalState ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/45 p-4 backdrop-blur-[1px]">
            <form
              onSubmit={handleModalSubmit}
              className="w-full max-w-md rounded-2xl border border-[#E6DFD1] bg-white p-5 shadow-xl"
            >
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-amber-600" />
                <h3 className="text-sm font-bold text-stone-900">
                  {modalState.action === 'rejected'
                    ? 'Reject Customer Account'
                    : modalState.action === 'suspended'
                      ? 'Suspend Customer Account'
                      : 'Request Additional Information'}
                </h3>
              </div>
              <p className="mt-1 text-xs text-stone-500">
                Customer: <span className="font-semibold text-stone-800">{modalState.user.fullName}</span>{' '}
                ({modalState.user.email}).{' '}
                {modalState.action === 'rejected'
                  ? "Rejecting this account will permanently delete the user's ID and details from the database and remove them from Manage Users."
                  : 'This message will be sent directly to the customer in the mobile app.'}
              </p>
              {modalError ? (
                <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {modalError}
                </div>
              ) : null}
              <div className="mt-4">
                <label className={ADMIN_LABEL_CLS}>
                  {modalState.action === 'rejected'
                    ? 'Rejection Reason (Required)'
                    : modalState.action === 'suspended'
                      ? 'Suspension Reason (Required)'
                      : 'Information Required (Required)'}
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={500}
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder={
                    modalState.action === 'rejected'
                      ? 'Explain why the registration is rejected and deleted...'
                      : modalState.action === 'suspended'
                        ? 'Explain why this account is being temporarily suspended...'
                        : 'Specify which contact or identity details need clarification...'
                  }
                  className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs text-stone-900 focus:border-[#183F32] focus:outline-none focus:ring-2 focus:ring-[#183F32]/15"
                />
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setModalState(null);
                    setModalError('');
                  }}
                  className="rounded-lg border border-[#E6DFD1] px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-[#F7F5EF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !actionNote.trim()}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50 ${
                    modalState.action === 'rejected'
                      ? 'bg-rose-700 hover:bg-rose-800'
                      : modalState.action === 'suspended'
                        ? 'bg-stone-800 hover:bg-stone-900'
                        : 'bg-sky-700 hover:bg-sky-800'
                  }`}
                >
                  {submitting
                    ? modalState.action === 'rejected'
                      ? 'Deleting...'
                      : 'Saving...'
                    : modalState.action === 'rejected'
                      ? 'Confirm Reject & Delete'
                      : modalState.action === 'suspended'
                        ? 'Confirm Suspension'
                        : 'Send Request'}
                </button>
              </div>
            </form>
          </div>
        ) : null}
      </div>
    );
  }

  // Main Manage Users Table View (All 10 Required Columns)
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DFD1] bg-white p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'all', label: `All (${counts.all})` },
              { key: 'pending', label: `Pending Approvals (${counts.pending})` },
              { key: 'approved', label: `Approved (${counts.approved})` },
              { key: 'info_requested', label: `Info Requested (${counts.info_requested})` },
              { key: 'suspended', label: `Suspended (${counts.suspended})` },
              ...(counts.rejected > 0
                ? [{ key: 'rejected' as const, label: `Rejected (${counts.rejected})` }]
                : []),
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setStatusFilter(tab.key);
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === tab.key
                  ? 'bg-[#183F32] text-white'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, country..."
              className={`${ADMIN_INPUT_CLS} pl-8`}
            />
          </div>
          <button
            type="button"
            onClick={handleExportUsers}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E6DFD1] bg-white px-3 text-xs font-semibold text-stone-700 hover:border-[#183F32] hover:text-[#183F32]"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white">
        {filteredUsers.length === 0 ? (
          <div className="p-6">
            <AdminEmptyState
              title="No matching customer accounts"
              description="Registered mobile app users appear here automatically for profile review and approval."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E6DFD1] bg-[#F7F5EF]/90 text-[11px] font-semibold uppercase tracking-wide text-stone-500">
                  <th className="px-4 py-3">User ID</th>
                  <th className="px-4 py-3">Full Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Mobile Number</th>
                  <th className="px-4 py-3">WhatsApp Number</th>
                  <th className="px-4 py-3">Country</th>
                  <th className="px-4 py-3">Registration Date</th>
                  <th className="px-4 py-3">Verification</th>
                  <th className="px-4 py-3">Account Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFD1]/70">
                {filteredUsers.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((u) => (
                  <tr key={u.uid} className="hover:bg-[#F7F5EF]/70">
                    <td className="px-4 py-3 font-mono text-[11px] text-stone-500">
                      {u.uid.slice(0, 10)}…
                    </td>
                    <td className="px-4 py-3 font-semibold text-stone-900">{u.fullName}</td>
                    <td className="px-4 py-3 text-stone-700">{u.email}</td>
                    <td className="px-4 py-3 text-stone-700 tabular-nums">
                      {u.countryCode} {u.mobileNumber || '—'}
                    </td>
                    <td className="px-4 py-3 text-stone-700 tabular-nums">
                      {u.whatsappNumber || '—'}
                    </td>
                    <td className="px-4 py-3 text-stone-700">{u.countryOfResidence || '—'}</td>
                    <td className="px-4 py-3 text-stone-500 tabular-nums">{u.createdAt || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-0.5 text-[11px]">
                        <span
                          className={
                            u.emailVerified
                              ? 'font-medium text-[#183F32]'
                              : 'text-amber-700'
                          }
                        >
                          Email: {u.emailVerified ? 'Verified' : 'Pending'}
                        </span>
                        <span
                          className={
                            u.mobileVerified
                              ? 'font-medium text-[#183F32]'
                              : 'text-stone-400'
                          }
                        >
                          Mobile: {u.mobileVerified ? 'Verified' : 'Pending'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <AccountStatusBadge status={u.accountStatus} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectUser(u)}
                          className="rounded-md border border-[#E6DFD1] px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:border-[#183F32] hover:text-[#183F32]"
                        >
                          View
                        </button>
                        {u.accountStatus !== 'approved' ? (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleApproveDirect(u)}
                            className="rounded-md bg-[#183F32] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#112D23] disabled:opacity-50"
                          >
                            Approve
                          </button>
                        ) : null}
                        {u.accountStatus !== 'suspended' ? (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => {
                              setActionNote('');
                              setModalError('');
                              setModalState({ user: u, action: 'suspended' });
                            }}
                            className="rounded-md border border-stone-300 bg-stone-100 px-2 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-200 disabled:opacity-50"
                          >
                            Suspend
                          </button>
                        ) : null}
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => {
                            setActionNote('');
                            setModalError('');
                            setModalState({ user: u, action: 'rejected' });
                          }}
                          className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <AdminPagination
              page={page}
              pageSize={PAGE_SIZE}
              totalItems={filteredUsers.length}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>

      {/* Inline Rejection / Suspension Modal from table */}
      {modalState ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/45 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleModalSubmit}
            className="w-full max-w-md rounded-2xl border border-[#E6DFD1] bg-white p-5 shadow-xl"
          >
            <h3 className="text-sm font-bold text-stone-900">
              {modalState.action === 'suspended'
                ? 'Suspend Customer Account'
                : 'Reject Customer Account'}
            </h3>
            <p className="mt-1 text-xs text-stone-500">
              {modalState.action === 'suspended' ? (
                <>
                  Provide a clear reason for{' '}
                  <span className="font-semibold text-stone-800">{modalState.user.fullName}</span>.
                </>
              ) : (
                <>
                  Rejecting{' '}
                  <span className="font-semibold text-stone-800">{modalState.user.fullName}</span> (
                  {modalState.user.email}) will permanently delete their user ID and details from
                  the database and remove them from Manage Users and the All tab.
                </>
              )}
            </p>
            {modalError ? (
              <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {modalError}
              </div>
            ) : null}
            <div className="mt-3">
              <label className={ADMIN_LABEL_CLS}>
                {modalState.action === 'suspended' ? 'Suspension Reason' : 'Rejection Reason'}
              </label>
              <textarea
                required
                rows={3}
                maxLength={500}
                value={actionNote}
                onChange={(e) => setActionNote(e.target.value)}
                placeholder={
                  modalState.action === 'suspended'
                    ? 'Reason for suspending this account...'
                    : 'Reason for rejecting and deleting this account...'
                }
                className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs text-stone-900 focus:border-[#183F32] focus:outline-none"
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setModalState(null);
                  setModalError('');
                }}
                className="rounded-lg border border-[#E6DFD1] px-3 py-1.5 text-xs font-semibold text-stone-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !actionNote.trim()}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50 ${
                  modalState.action === 'suspended'
                    ? 'bg-stone-800 hover:bg-stone-900'
                    : 'bg-rose-700 hover:bg-rose-800'
                }`}
              >
                {submitting
                  ? modalState.action === 'suspended'
                    ? 'Saving...'
                    : 'Deleting...'
                  : modalState.action === 'suspended'
                    ? 'Confirm Suspension'
                    : 'Confirm Reject & Delete'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
};
