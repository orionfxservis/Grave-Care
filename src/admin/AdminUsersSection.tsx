import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Globe,
  HelpCircle,
  KeyRound,
  Landmark,
  Lock,
  Mail,
  MessageSquare,
  Pencil,
  Phone,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  UserCog,
  X,
  XCircle,
} from 'lucide-react';
import {
  ADMIN_SECTION_CATALOG,
  AdminDashboardSnapshot,
  AUTHORIZED_ADMIN_EMAILS,
  isAuthorizedAdminEmail,
  saveAdminUserRights,
  sendAdminUserPasswordReset,
  updateAdminCustomerProfile,
} from '../lib/adminFirestoreService';
import { COUNTRY_CODES } from '../data/catalog';
import {
  AccountStatus,
  AdminNavSection,
  AdminPermissionsMap,
  CustomerProfile,
  Language,
} from '../types/app';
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

interface AdminActor {
  uid: string;
  email: string;
}

interface AdminUsersSectionProps {
  data: AdminDashboardSnapshot;
  actor: AdminActor;
  isSuperAdmin: boolean;
  selectedUser: CustomerProfile | null;
  onSelectUser: (user: CustomerProfile | null) => void;
  onReviewAccount: (user: CustomerProfile, status: AccountStatus, note: string) => Promise<void>;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
  onOpenGraveVerification: () => void;
}

interface SystemAdminRow {
  id: string;
  name: string;
  email: string;
  roleLabel: string;
  active: boolean;
  isCurrent: boolean;
  profile: CustomerProfile | null;
}

const ACTION_ICON_BTN =
  'inline-flex h-8 w-8 items-center justify-center rounded-lg text-white shadow-xs transition-transform hover:scale-105 active:scale-95 disabled:opacity-40 disabled:hover:scale-100';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const AdminUsersSection: React.FC<AdminUsersSectionProps> = ({
  data,
  actor,
  isSuperAdmin,
  selectedUser,
  onSelectUser,
  onReviewAccount,
  onRefresh,
  onToast,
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

  // Edit User Profile modal state
  const [editUser, setEditUser] = useState<CustomerProfile | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: '',
    countryCode: '+92',
    mobileNumber: '',
    internationalMobileNumber: '',
    whatsappNumber: '',
    countryOfResidence: '',
    preferredLanguage: 'en' as Language,
    accountStatus: 'pending' as AccountStatus,
    accountStatusNote: '',
  });
  const [editError, setEditError] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  // Reset Password modal state
  const [resetTarget, setResetTarget] = useState<{
    name: string;
    email: string;
    uid?: string;
    isAdmin?: boolean;
  } | null>(null);
  const [resetSending, setResetSending] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetSentMsg, setResetSentMsg] = useState('');

  // Assign Rights modal state
  const [rightsUser, setRightsUser] = useState<CustomerProfile | null>(null);
  const [rightsDraft, setRightsDraft] = useState<AdminPermissionsMap>({});
  const [rightsSaving, setRightsSaving] = useState(false);
  const [rightsError, setRightsError] = useState('');

  const delegatedByUid = useMemo(
    () => new Map((data.adminUsers || []).map((a) => [a.uid, a])),
    [data.adminUsers],
  );

  useEffect(() => {
    if (!modalState && !editUser && !resetTarget && !rightsUser) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [modalState, editUser, resetTarget, rightsUser]);

  const openRightsModal = (user: CustomerProfile) => {
    const existing = delegatedByUid.get(user.uid);
    const next: AdminPermissionsMap = {};
    if (existing?.permissions) {
      for (const sec of ADMIN_SECTION_CATALOG) {
        const p = existing.permissions[sec.id];
        if (p && (p.read || p.edit)) {
          next[sec.id] = { read: Boolean(p.read || p.edit), edit: Boolean(p.edit) };
        }
      }
    }
    setRightsDraft(next);
    setRightsError('');
    setRightsUser(user);
  };

  const toggleSectionRight = (sectionId: AdminNavSection, field: 'read' | 'edit') => {
    setRightsDraft((prev) => {
      const current = prev[sectionId] || { read: false, edit: false };
      if (field === 'read') {
        const nextRead = !current.read;
        if (!nextRead) {
          const copy = { ...prev };
          delete copy[sectionId];
          return copy;
        }
        return { ...prev, [sectionId]: { read: true, edit: false } };
      }
      const nextEdit = !current.edit;
      return {
        ...prev,
        [sectionId]: { read: nextEdit ? true : current.read, edit: nextEdit },
      };
    });
  };

  const setAllRights = (mode: 'clear' | 'read' | 'edit') => {
    if (mode === 'clear') {
      setRightsDraft({});
      return;
    }
    const next: AdminPermissionsMap = {};
    for (const sec of ADMIN_SECTION_CATALOG) {
      next[sec.id] = { read: true, edit: mode === 'edit' };
    }
    setRightsDraft(next);
  };

  const handleSaveRights = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rightsUser) return;
    setRightsSaving(true);
    setRightsError('');
    try {
      const res = await saveAdminUserRights({
        user: rightsUser,
        permissions: rightsDraft,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      await onRefresh();
      onToast(
        res.revoked
          ? `All admin rights removed for "${rightsUser.fullName}".`
          : `Updated admin rights for "${rightsUser.fullName}" (${res.sectionsCount} sections).`,
      );
      setRightsUser(null);
    } catch (err) {
      setRightsError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not save user rights. Make sure you are signed in as a Super Admin.',
      );
    } finally {
      setRightsSaving(false);
    }
  };

  const openEditModal = (user: CustomerProfile) => {
    setEditUser(user);
    setEditForm({
      fullName: user.fullName || '',
      countryCode: user.countryCode || '+92',
      mobileNumber: user.mobileNumber || '',
      internationalMobileNumber: user.internationalMobileNumber || '',
      whatsappNumber: user.whatsappNumber || '',
      countryOfResidence: user.countryOfResidence || '',
      preferredLanguage: user.preferredLanguage === 'ur' ? 'ur' : 'en',
      accountStatus: user.accountStatus || 'pending',
      accountStatusNote: user.accountStatusNote || '',
    });
    setEditError('');
  };

  const openResetModal = (target: { name: string; email: string; uid?: string; isAdmin?: boolean }) => {
    setResetTarget(target);
    setResetError('');
    setResetSentMsg('');
  };

  const handleSaveEditProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    setEditError('');
    if (editForm.fullName.trim().length < 2) {
      setEditError('Please enter a valid full name (at least 2 characters).');
      return;
    }
    setEditSaving(true);
    try {
      await updateAdminCustomerProfile({
        user: editUser,
        updates: editForm,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      await onRefresh();
      onToast(`Profile updated for "${editForm.fullName.trim()}".`);
      setEditUser(null);
    } catch (err) {
      setEditError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not save user profile changes. Please try again.',
      );
    } finally {
      setEditSaving(false);
    }
  };

  const handleConfirmResetPassword = async () => {
    if (!resetTarget) return;
    setResetSending(true);
    setResetError('');
    try {
      await sendAdminUserPasswordReset({
        userEmail: resetTarget.email,
        userUid: resetTarget.uid,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      setResetSentMsg(`Password reset email sent to ${resetTarget.email}.`);
      onToast(`Password reset link sent to ${resetTarget.email}.`);
    } catch (err) {
      setResetError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not send password reset email. Please verify the email address.',
      );
    } finally {
      setResetSending(false);
    }
  };

  const isAdminAccount = (u: CustomerProfile) =>
    u.role === 'admin' || isAuthorizedAdminEmail(u.email);

  const regularUsers = useMemo(
    () => data.users.filter((u) => !isAdminAccount(u)),
    [data.users],
  );

  const systemAdmins = useMemo<SystemAdminRow[]>(() => {
    const byEmail = new Map<string, SystemAdminRow>();
    for (const u of data.users) {
      if (!isAdminAccount(u)) continue;
      const key = u.email.trim().toLowerCase();
      byEmail.set(key, {
        id: u.uid,
        name: u.fullName || 'System Admin',
        email: u.email,
        roleLabel: 'ADMIN',
        active: u.accountStatus !== 'suspended',
        isCurrent: key === actor.email.trim().toLowerCase(),
        profile: u,
      });
    }
    for (const email of AUTHORIZED_ADMIN_EMAILS) {
      const key = email.trim().toLowerCase();
      if (!byEmail.has(key)) {
        byEmail.set(key, {
          id: `sys-${key}`,
          name: 'System Admin',
          email,
          roleLabel: 'ADMIN',
          active: true,
          isCurrent: key === actor.email.trim().toLowerCase(),
          profile: null,
        });
      }
    }
    return Array.from(byEmail.values());
  }, [data.users, actor.email]);

  const counts = useMemo(() => {
    const all = regularUsers.length;
    const pending = regularUsers.filter((u) => (u.accountStatus || 'pending') === 'pending').length;
    const approved = regularUsers.filter((u) => u.accountStatus === 'approved').length;
    const rejected = regularUsers.filter((u) => u.accountStatus === 'rejected').length;
    const info_requested = regularUsers.filter((u) => u.accountStatus === 'info_requested').length;
    const suspended = regularUsers.filter((u) => u.accountStatus === 'suspended').length;
    return { all, pending, approved, rejected, info_requested, suspended };
  }, [regularUsers]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return regularUsers.filter((u) => {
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
  }, [regularUsers, searchQuery, statusFilter]);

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

  const renderEditAndResetModals = () => (
    <>
      {editUser ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/45 p-4 backdrop-blur-[1px]"
          onClick={() => {
            if (!editSaving) setEditUser(null);
          }}
        >
          <form
            onSubmit={handleSaveEditProfile}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white shadow-xl"
          >
            <div className="shrink-0 flex items-center justify-between border-b border-[#EFE8D8] bg-[#F7F5EF] px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-[#183F32]">Edit User Profile</h3>
                <p className="text-[11px] text-[#65716B]">{editUser.email}</p>
              </div>
              <button
                type="button"
                disabled={editSaving}
                onClick={() => setEditUser(null)}
                aria-label="Close"
                className="rounded-lg p-1.5 text-[#65716B] hover:bg-[#EFE8D8] hover:text-[#183F32]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {editError ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {editError}
                </div>
              ) : null}
              <div>
                <label className={ADMIN_LABEL_CLS}>Full Name *</label>
                <input
                  type="text"
                  required
                  value={editForm.fullName}
                  onChange={(e) => setEditForm((f) => ({ ...f, fullName: e.target.value }))}
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className={ADMIN_LABEL_CLS}>Country Code</label>
                  <select
                    value={editForm.countryCode}
                    onChange={(e) => setEditForm((f) => ({ ...f, countryCode: e.target.value }))}
                    className={ADMIN_INPUT_CLS}
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.country})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className={ADMIN_LABEL_CLS}>Mobile Number</label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={editForm.mobileNumber}
                    onChange={(e) => setEditForm((f) => ({ ...f, mobileNumber: e.target.value }))}
                    className={`${ADMIN_INPUT_CLS} tabular-nums`}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={ADMIN_LABEL_CLS}>WhatsApp Number</label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={editForm.whatsappNumber}
                    onChange={(e) => setEditForm((f) => ({ ...f, whatsappNumber: e.target.value }))}
                    className={`${ADMIN_INPUT_CLS} tabular-nums`}
                  />
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLS}>Intl Mobile (Optional)</label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={editForm.internationalMobileNumber}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, internationalMobileNumber: e.target.value }))
                    }
                    className={`${ADMIN_INPUT_CLS} tabular-nums`}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={ADMIN_LABEL_CLS}>Country of Residence</label>
                  <input
                    type="text"
                    value={editForm.countryOfResidence}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, countryOfResidence: e.target.value }))
                    }
                    placeholder="e.g. United Kingdom, Pakistan"
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLS}>Preferred Language</label>
                  <select
                    value={editForm.preferredLanguage}
                    onChange={(e) =>
                      setEditForm((f) => ({
                        ...f,
                        preferredLanguage: e.target.value === 'ur' ? 'ur' : 'en',
                      }))
                    }
                    className={ADMIN_INPUT_CLS}
                  >
                    <option value="en">English</option>
                    <option value="ur">Urdu (اردو)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Account Status</label>
                <select
                  value={editForm.accountStatus}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, accountStatus: e.target.value as AccountStatus }))
                  }
                  className={ADMIN_INPUT_CLS}
                >
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="info_requested">Info Requested</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Admin Note (Optional)</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={editForm.accountStatusNote}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, accountStatusNote: e.target.value }))
                  }
                  placeholder="Optional note regarding this profile update..."
                  className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs text-stone-900 focus:border-[#183F32] focus:outline-none focus:ring-2 focus:ring-[#183F32]/15"
                />
              </div>
            </div>
            <div className="shrink-0 flex justify-end gap-2 border-t border-[#EFE8D8] bg-[#F7F5EF] px-5 py-3">
              <button
                type="button"
                disabled={editSaving}
                onClick={() => setEditUser(null)}
                className="rounded-lg border border-[#E6DFD1] bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-[#EFE8D8]/60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="rounded-lg bg-[#183F32] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#112D23] disabled:opacity-50"
              >
                {editSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {resetTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/45 p-4 backdrop-blur-[1px]"
          onClick={() => {
            if (!resetSending) setResetTarget(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#EFE8D8] bg-[#F7F5EF] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500 text-white">
                  <KeyRound className="h-4 w-4" />
                </span>
                <h3 className="text-sm font-bold text-[#183F32]">Reset User Password</h3>
              </div>
              <button
                type="button"
                disabled={resetSending}
                onClick={() => setResetTarget(null)}
                aria-label="Close"
                className="rounded-lg p-1.5 text-[#65716B] hover:bg-[#EFE8D8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 px-5 py-4 text-xs text-stone-700">
              <p>
                Send a secure password reset link to{' '}
                <span className="font-semibold text-stone-900">{resetTarget.name}</span> at{' '}
                <span className="font-semibold text-[#183F32]">{resetTarget.email}</span>?
              </p>
              <p className="rounded-lg border border-[#E6DFD1] bg-[#F7F5EF] px-3 py-2 text-[11px] text-[#414B47]">
                For security, the user will receive an official email link to choose a new strong
                password directly without exposing passwords to anyone.
              </p>
              {resetError ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {resetError}
                </div>
              ) : null}
              {resetSentMsg ? (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-[#183F32]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{resetSentMsg}</span>
                </div>
              ) : null}
            </div>
            <div className="flex justify-end gap-2 border-t border-[#EFE8D8] bg-[#F7F5EF] px-5 py-3">
              <button
                type="button"
                disabled={resetSending}
                onClick={() => setResetTarget(null)}
                className="rounded-lg border border-[#E6DFD1] bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-[#EFE8D8]/60"
              >
                {resetSentMsg ? 'Close' : 'Cancel'}
              </button>
              {!resetSentMsg ? (
                <button
                  type="button"
                  disabled={resetSending}
                  onClick={handleConfirmResetPassword}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {resetSending ? 'Sending...' : 'Send Reset Link'}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {rightsUser ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/45 p-4 backdrop-blur-[1px]"
          onClick={() => {
            if (!rightsSaving) setRightsUser(null);
          }}
        >
          <form
            onSubmit={handleSaveRights}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white shadow-xl"
          >
            <div className="shrink-0 flex items-center justify-between border-b border-[#EFE8D8] bg-[#F7F5EF] px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white">
                  <UserCog className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#183F32]">
                    Assign Admin Rights — {rightsUser.fullName}
                  </h3>
                  <p className="text-[11px] text-[#65716B]">
                    {rightsUser.email} · Choose Read or Edit access for each admin section
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={rightsSaving}
                onClick={() => setRightsUser(null)}
                aria-label="Close"
                className="rounded-lg p-1.5 text-[#65716B] hover:bg-[#EFE8D8] hover:text-[#183F32]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE8D8] bg-white px-5 py-2.5 text-[11px]">
              <p className="text-[#414B47]">
                Selecting <strong>Edit</strong> automatically grants <strong>Read</strong>. Unchecking all removes Admin Portal access.
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAllRights('read')}
                  className="rounded-md border border-[#E6DFD1] bg-[#F7F5EF] px-2.5 py-1 font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
                >
                  All Read
                </button>
                <button
                  type="button"
                  onClick={() => setAllRights('edit')}
                  className="rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 font-semibold text-teal-800 hover:bg-teal-100"
                >
                  All Edit
                </button>
                <button
                  type="button"
                  onClick={() => setAllRights('clear')}
                  className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                >
                  Clear All
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-3">
              {rightsError ? (
                <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {rightsError}
                </div>
              ) : null}
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 bg-[#F7F5EF]">
                  <tr className="border-b border-[#E6DFD1] text-[10.5px] font-semibold uppercase tracking-wide text-[#65716B]">
                    <th className="px-3 py-2">Admin Section</th>
                    <th className="px-3 py-2">Category</th>
                    <th className="px-3 py-2 text-center w-24">Read</th>
                    <th className="px-3 py-2 text-center w-24">Edit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8D8]">
                  {ADMIN_SECTION_CATALOG.map((sec) => {
                    const perm = rightsDraft[sec.id] || { read: false, edit: false };
                    return (
                      <tr key={sec.id} className={perm.read || perm.edit ? 'bg-teal-50/35' : 'hover:bg-[#F7F5EF]/60'}>
                        <td className="px-3 py-2.5 font-semibold text-stone-900">{sec.label}</td>
                        <td className="px-3 py-2.5 text-[11px] text-[#65716B]">{sec.group}</td>
                        <td className="px-3 py-2.5 text-center">
                          <label className="inline-flex cursor-pointer items-center justify-center p-1">
                            <input
                              type="checkbox"
                              checked={Boolean(perm.read)}
                              onChange={() => toggleSectionRight(sec.id, 'read')}
                              aria-label={`${sec.label} Read`}
                              className="h-4 w-4 rounded border-stone-300 text-[#183F32] accent-[#183F32]"
                            />
                          </label>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <label className="inline-flex cursor-pointer items-center justify-center p-1">
                            <input
                              type="checkbox"
                              checked={Boolean(perm.edit)}
                              onChange={() => toggleSectionRight(sec.id, 'edit')}
                              aria-label={`${sec.label} Edit`}
                              className="h-4 w-4 rounded border-stone-300 text-teal-600 accent-teal-600"
                            />
                          </label>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE8D8] bg-[#F7F5EF] px-5 py-3">
              <span className="text-[11px] font-semibold text-[#414B47] tabular-nums">
                {Object.values(rightsDraft).filter((p) => p?.read).length} Read ·{' '}
                {Object.values(rightsDraft).filter((p) => p?.edit).length} Edit selected
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={rightsSaving}
                  onClick={() => setRightsUser(null)}
                  className="rounded-lg border border-[#E6DFD1] bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-[#EFE8D8]/60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={rightsSaving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                >
                  <UserCog className="h-3.5 w-3.5" />
                  {rightsSaving ? 'Saving...' : 'Save Rights'}
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );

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
              title="Approve Account"
              aria-label="Approve Account"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-45"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Approve
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => openEditModal(liveUser)}
              title="Edit User Profile"
              aria-label="Edit User Profile"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-45"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit Profile
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                openResetModal({
                  name: liveUser.fullName,
                  email: liveUser.email,
                  uid: liveUser.uid,
                })
              }
              title="Reset Password"
              aria-label="Reset Password"
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-45"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Reset Password
            </button>
            {isSuperAdmin ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => openRightsModal(liveUser)}
                title="Assign Admin Rights"
                aria-label="Assign Admin Rights"
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-45"
              >
                <UserCog className="h-3.5 w-3.5" />
                Assign Rights
              </button>
            ) : null}
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setActionNote('');
                setModalError('');
                setModalState({ user: liveUser, action: 'info_requested' });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100 disabled:opacity-45"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              Request Info
            </button>
            <button
              type="button"
              disabled={submitting || liveUser.accountStatus === 'suspended'}
              onClick={() => {
                setActionNote('');
                setModalError('');
                setModalState({ user: liveUser, action: 'suspended' });
              }}
              title="Suspend Account"
              aria-label="Suspend Account"
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-600 disabled:opacity-45"
            >
              <Lock className="h-3.5 w-3.5" />
              Suspend
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setActionNote('');
                setModalError('');
                setModalState({ user: liveUser, action: 'rejected' });
              }}
              title="Reject & Delete Account"
              aria-label="Reject & Delete Account"
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-45"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Reject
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
        {renderEditAndResetModals()}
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

      {/* SECTION 1: Regular Users */}
      <div className="overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white">
        <div className="flex items-center justify-between border-b border-[#EFE8D8] bg-[#F7F5EF]/70 px-5 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#183F32]/10 text-[#183F32]">
              <UserIcon className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-[#183F32]">
                Regular Users ({filteredUsers.length})
              </h3>
              <p className="text-[11px] text-[#65716B]">
                Registered customer accounts and approval status
              </p>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-[10.5px] text-[#65716B]">
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />Approve</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-xs bg-rose-500" />Suspend</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-xs bg-violet-500" />View</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-xs bg-blue-500" />Edit</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-xs bg-amber-500" />Reset PW</span>
            {isSuperAdmin ? (
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-xs bg-teal-600" />Rights</span>
            ) : null}
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-xs bg-red-600" />Reject</span>
          </div>
        </div>
        {filteredUsers.length === 0 ? (
          <div className="p-6">
            <AdminEmptyState
              title="No matching regular users"
              description="Registered mobile app users appear here automatically for profile review and approval."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E6DFD1] bg-[#F7F5EF]/50 text-[11px] font-semibold uppercase tracking-wide text-stone-500">
                  <th className="px-4 py-3">Picture</th>
                  <th className="px-4 py-3">User Name</th>
                  <th className="px-4 py-3">Email & Contact</th>
                  <th className="px-4 py-3">Country</th>
                  <th className="px-4 py-3">Verification</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFD1]/70">
                {filteredUsers.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((u) => {
                  const initials = getInitials(u.fullName);
                  const delegatedRecord = delegatedByUid.get(u.uid);
                  const assignedRightsCount = delegatedRecord
                    ? Object.values(delegatedRecord.permissions || {}).filter(
                        (p) => p?.read || p?.edit,
                      ).length
                    : 0;
                  return (
                    <tr key={u.uid} className="hover:bg-[#F7F5EF]/70">
                      <td className="px-4 py-2.5">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#E6DFD1] bg-[#EFE8D8] text-xs font-bold text-[#183F32]">
                          {initials || <UserIcon className="h-4 w-4" />}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-stone-900">{u.fullName}</p>
                        <p className="font-mono text-[10.5px] text-stone-500">
                          ID: {u.uid.slice(0, 10)}…
                        </p>
                        {assignedRightsCount > 0 ? (
                          <span className="mt-1 inline-flex items-center gap-1 rounded border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-teal-800">
                            <UserCog className="h-2.5 w-2.5" />
                            {assignedRightsCount} admin {assignedRightsCount === 1 ? 'section' : 'sections'}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-stone-800">{u.email}</p>
                        <p className="text-[11px] text-stone-500 tabular-nums">
                          {u.countryCode} {u.mobileNumber || '—'}
                          {u.whatsappNumber ? ` · WA: ${u.whatsappNumber}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-stone-800">{u.countryOfResidence || '—'}</p>
                        <p className="text-[10.5px] text-stone-500 tabular-nums">
                          {u.createdAt || '—'}
                        </p>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex flex-col gap-0.5 text-[11px]">
                          <span
                            className={
                              u.emailVerified ? 'font-medium text-[#183F32]' : 'text-amber-700'
                            }
                          >
                            Email: {u.emailVerified ? 'Verified' : 'Pending'}
                          </span>
                          <span
                            className={
                              u.mobileVerified ? 'font-medium text-[#183F32]' : 'text-stone-400'
                            }
                          >
                            Mobile: {u.mobileVerified ? 'Verified' : 'Pending'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <AccountStatusBadge status={u.accountStatus} />
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={submitting || u.accountStatus === 'approved'}
                            onClick={() => handleApproveDirect(u)}
                            title={u.accountStatus === 'approved' ? 'Already Approved' : 'Approve User'}
                            aria-label="Approve"
                            className={`${ACTION_ICON_BTN} bg-emerald-500 hover:bg-emerald-600`}
                          >
                            <Check className="h-4 w-4 stroke-[2.5]" />
                          </button>
                          <button
                            type="button"
                            disabled={submitting || u.accountStatus === 'suspended'}
                            onClick={() => {
                              setActionNote('');
                              setModalError('');
                              setModalState({ user: u, action: 'suspended' });
                            }}
                            title="Suspend User"
                            aria-label="Suspend"
                            className={`${ACTION_ICON_BTN} bg-rose-500 hover:bg-rose-600`}
                          >
                            <Lock className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectUser(u)}
                            title="View User Details"
                            aria-label="View"
                            className={`${ACTION_ICON_BTN} bg-violet-500 hover:bg-violet-600`}
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => openEditModal(u)}
                            title="Edit User Profile"
                            aria-label="Edit"
                            className={`${ACTION_ICON_BTN} bg-blue-500 hover:bg-blue-600`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() =>
                              openResetModal({
                                name: u.fullName,
                                email: u.email,
                                uid: u.uid,
                              })
                            }
                            title="Reset Password"
                            aria-label="Reset Password"
                            className={`${ACTION_ICON_BTN} bg-amber-500 hover:bg-amber-600`}
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                          </button>
                          {isSuperAdmin ? (
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => openRightsModal(u)}
                              title="Assign Rights (Read / Edit Admin Sections)"
                              aria-label="Assign Rights"
                              className={`${ACTION_ICON_BTN} bg-teal-600 hover:bg-teal-700`}
                            >
                              <UserCog className="h-3.5 w-3.5" />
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
                            title="Reject & Delete User"
                            aria-label="Reject"
                            className={`${ACTION_ICON_BTN} bg-red-600 hover:bg-red-700`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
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

      {/* SECTION 2: System Users (Admin) */}
      <div className="overflow-hidden rounded-2xl border border-[#D8C7A2] bg-white">
        <div className="flex items-center gap-2 border-b border-[#EFE8D8] bg-[#EFE8D8]/50 px-5 py-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#183F32] text-[#D8C7A2]">
            <Shield className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-[#183F32]">
              System Users (Admin) ({systemAdmins.length})
            </h3>
            <p className="text-[11px] text-[#65716B]">
              Authorized administrators with full management portal access
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E6DFD1] bg-[#F7F5EF]/50 text-[11px] font-semibold uppercase tracking-wide text-stone-500">
                <th className="px-4 py-2.5">Picture</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Name / Email</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6DFD1]/70">
              {systemAdmins.map((adm) => (
                <tr key={adm.id} className="hover:bg-[#F7F5EF]/60">
                  <td className="px-4 py-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#D8C7A2] bg-[#183F32] text-[#F7F5EF]">
                      <ShieldCheck className="h-4 w-4" />
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="inline-flex items-center rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10.5px] font-bold tracking-wide text-rose-700">
                      {adm.roleLabel}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-stone-900">{adm.name}</p>
                      {adm.isCurrent ? (
                        <span className="rounded bg-[#183F32]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#183F32]">
                          You
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[11px] text-stone-600">{adm.email}</p>
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-semibold ${
                        adm.active
                          ? 'border-emerald-200 bg-emerald-50 text-[#183F32]'
                          : 'border-stone-200 bg-stone-100 text-stone-600'
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {adm.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {adm.profile ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onSelectUser(adm.profile)}
                            title="View Admin Details"
                            aria-label="View Admin Details"
                            className={`${ACTION_ICON_BTN} bg-violet-500 hover:bg-violet-600`}
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(adm.profile!)}
                            title="Edit Admin Profile"
                            aria-label="Edit Admin Profile"
                            className={`${ACTION_ICON_BTN} bg-blue-500 hover:bg-blue-600`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : null}
                      <button
                        type="button"
                        onClick={() =>
                          openResetModal({
                            name: adm.name,
                            email: adm.email,
                            uid: adm.profile?.uid,
                            isAdmin: true,
                          })
                        }
                        title="Send Admin Password Reset Email"
                        aria-label="Reset Admin Password"
                        className={`${ACTION_ICON_BTN} bg-amber-500 hover:bg-amber-600`}
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
      {renderEditAndResetModals()}
    </div>
  );
};
