import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  CheckCircle2,
  Download,
  Lock,
  Megaphone,
  MessageSquare,
  Receipt,
  Save,
  Send,
  Settings,
  Shield,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  AdminDashboardSnapshot,
  AUTHORIZED_ADMIN_EMAIL,
  computeFinancialSummary,
  createAdminAnnouncement,
  getExpenseMonthKey,
  getMonthKeyFromMs,
  markAdminNotificationRead,
  replyToSupportTicket,
  saveAdminSettings,
  sendAdminCustomerNotification,
  toggleAnnouncementActive,
} from '../lib/adminFirestoreService';
import { AdminAnnouncement, AdminSupportTicket } from '../types/app';
import {
  ADMIN_INPUT_CLS,
  ADMIN_LABEL_CLS,
  AdminEmptyState,
  exportRowsToCsv,
  formatPkr,
} from './adminUi';
import { AdminOnlineSupportPanel } from './AdminOnlineSupportPanel';

interface AdminActor {
  uid: string;
  email: string;
}

// -----------------------------------------------------------------------------
// Notifications & Announcements + Delivery Reports
// -----------------------------------------------------------------------------
export const AdminNotificationsSection: React.FC<{
  data: AdminDashboardSnapshot;
  actor: AdminActor;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}> = ({ data, actor, onRefresh, onToast }) => {
  const [titleEn, setTitleEn] = useState('');
  const [titleUr, setTitleUr] = useState('');
  const [bodyEn, setBodyEn] = useState('');
  const [audience, setAudience] = useState<AdminAnnouncement['audience']>('all_customers');
  const [targetUid, setTargetUid] = useState('');
  const [directTitle, setDirectTitle] = useState('');
  const [directBody, setDirectBody] = useState('');
  const [channel, setChannel] = useState<'in_app' | 'push' | 'whatsapp'>('in_app');
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [saving, setSaving] = useState(false);

  const userById = useMemo(() => new Map(data.users.map((u) => [u.uid, u])), [data.users]);

  const deliveryStats = useMemo(() => {
    const total = data.notifications.length;
    const delivered = data.notifications.filter(
      (n) => n.deliveryStatus === 'delivered' || n.deliveryStatus === 'read',
    ).length;
    const queued = data.notifications.filter((n) => n.deliveryStatus === 'queued').length;
    const failed = data.notifications.filter((n) => n.deliveryStatus === 'failed').length;
    const read = data.notifications.filter((n) => n.read).length;
    return { total, delivered, queued, failed, read };
  }, [data.notifications]);

  const filteredLogs = useMemo(() => {
    return data.notifications.filter((n) =>
      channelFilter === 'all' ? true : n.channel === channelFilter,
    );
  }, [data.notifications, channelFilter]);

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createAdminAnnouncement({
        titleEn,
        titleUr,
        bodyEn,
        bodyUr: bodyEn,
        audience,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      setTitleEn('');
      setTitleUr('');
      setBodyEn('');
      await onRefresh();
      onToast('Announcement published and synced to the mobile app.');
    } finally {
      setSaving(false);
    }
  };

  const handleDirectNotify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUid) return;
    setSaving(true);
    try {
      await sendAdminCustomerNotification({
        ownerId: targetUid,
        channel,
        eventType: 'admin_direct',
        titleEn: directTitle,
        bodyEn: directBody,
      });
      setDirectTitle('');
      setDirectBody('');
      await onRefresh();
      onToast('Direct notification delivered to customer.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Delivery Metrics Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-[#65716B]">Total Dispatched</p>
          <p className="mt-1 text-2xl font-bold text-[#183F32] tabular-nums">{deliveryStats.total}</p>
        </div>
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-[#65716B]">Delivered</p>
          <p className="mt-1 text-2xl font-bold text-emerald-800 tabular-nums">
            {deliveryStats.delivered}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-[#65716B]">Read by Customers</p>
          <p className="mt-1 text-2xl font-bold text-[#183F32] tabular-nums">{deliveryStats.read}</p>
        </div>
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-[#65716B]">Queued</p>
          <p className="mt-1 text-2xl font-bold text-amber-800 tabular-nums">{deliveryStats.queued}</p>
        </div>
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-[#65716B]">Failed</p>
          <p className="mt-1 text-2xl font-bold text-rose-700 tabular-nums">{deliveryStats.failed}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <form onSubmit={handlePublishAnnouncement} className="rounded-2xl border border-[#E6DFD1] bg-white p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#183F32]">
            <Megaphone className="h-4 w-4 text-[#183F32]" /> Publish App Announcement
          </h3>
          <p className="mt-0.5 text-xs text-[#65716B]">
            Shown live inside the customer mobile app for active sessions or Eid/Ramadan notices.
          </p>
          <div className="mt-3 space-y-3">
            <div>
              <label className={ADMIN_LABEL_CLS}>Title (English)</label>
              <input
                required
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder="e.g. Eid-ul-Fitr Visiting Slots Now Open"
                className={ADMIN_INPUT_CLS}
              />
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Title (Urdu — Optional)</label>
              <input
                value={titleUr}
                onChange={(e) => setTitleUr(e.target.value)}
                placeholder="عید الفطر وزٹ سلاٹس کھل گئے ہیں"
                className={ADMIN_INPUT_CLS}
              />
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Audience</label>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value as AdminAnnouncement['audience'])}
                className={ADMIN_INPUT_CLS}
              >
                <option value="all_customers">All Customers</option>
                <option value="verified_users">Verified Users Only</option>
                <option value="pending_users">Pending Approval Users</option>
              </select>
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Message</label>
              <textarea
                required
                rows={3}
                value={bodyEn}
                onChange={(e) => setBodyEn(e.target.value)}
                className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs focus:border-[#183F32] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#183F32] text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" /> Publish Announcement
            </button>
          </div>
        </form>

        <form onSubmit={handleDirectNotify} className="rounded-2xl border border-[#E6DFD1] bg-white p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#183F32]">
            <Bell className="h-4 w-4 text-[#183F32]" /> Send Direct Customer Notification
          </h3>
          <p className="mt-0.5 text-xs text-[#65716B]">
            Send an individual notification to a specific registered customer.
          </p>
          <div className="mt-3 space-y-3">
            <div>
              <label className={ADMIN_LABEL_CLS}>Recipient Customer</label>
              <select
                required
                value={targetUid}
                onChange={(e) => setTargetUid(e.target.value)}
                className={ADMIN_INPUT_CLS}
              >
                <option value="">Select a registered customer...</option>
                {data.users.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.fullName} ({u.email})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Channel</label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as 'in_app' | 'push')}
                className={ADMIN_INPUT_CLS}
              >
                <option value="in_app">In-App Notification</option>
                <option value="push">Push Notification</option>
              </select>
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Subject</label>
              <input
                required
                value={directTitle}
                onChange={(e) => setDirectTitle(e.target.value)}
                className={ADMIN_INPUT_CLS}
              />
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Message</label>
              <textarea
                required
                rows={3}
                value={directBody}
                onChange={(e) => setDirectBody(e.target.value)}
                className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs focus:border-[#183F32] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={saving || !targetUid}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[#183F32] bg-[#EFE8D8] text-xs font-semibold text-[#183F32] hover:bg-[#E6DFD1] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" /> Send Notification
            </button>
          </div>
        </form>
      </div>

      {/* Published Announcements List */}
      <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5">
        <h3 className="mb-3 text-sm font-bold text-[#183F32]">
          Published Announcements ({data.announcements.length})
        </h3>
        {data.announcements.length === 0 ? (
          <p className="text-xs text-[#65716B]">No announcements published yet.</p>
        ) : (
          <div className="divide-y divide-[#E6DFD1]/70">
            {data.announcements.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                <div>
                  <p className="font-semibold text-[#1F2623]">{a.titleEn}</p>
                  <p className="text-[#414B47]">{a.bodyEn}</p>
                  <p className="mt-0.5 text-[11px] text-[#65716B]">
                    Audience: {a.audience.replace(/_/g, ' ')} · {a.createdAt}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await toggleAnnouncementActive(a.id, !a.active, actor.uid, actor.email);
                    await onRefresh();
                    onToast(a.active ? 'Announcement archived.' : 'Announcement reactivated.');
                  }}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                    a.active
                      ? 'border-emerald-200 bg-emerald-50 text-[#183F32]'
                      : 'border-[#E6DFD1] bg-stone-100 text-stone-600'
                  }`}
                >
                  {a.active ? 'Active (Click to Hide)' : 'Hidden (Activate)'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Notification Delivery Reports Log */}
      <div className="overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6DFD1] bg-[#F7F5EF] px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold text-[#183F32]">
              Notification Delivery Reports ({filteredLogs.length})
            </h3>
            <p className="text-xs text-[#65716B]">
              Per-recipient push, WhatsApp template, and in-app delivery status &amp; failure logs.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="h-8 rounded-lg border border-[#E6DFD1] bg-white px-2.5 text-xs"
            >
              <option value="all">All Channels</option>
              <option value="push">Push</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="in_app">In-App</option>
            </select>
            <button
              type="button"
              onClick={() =>
                exportRowsToCsv(
                  'notification-delivery-report.csv',
                  ['Date', 'Recipient', 'Channel', 'Event', 'Title', 'Delivery Status', 'Failure Reason'],
                  filteredLogs.map((n) => [
                    n.createdAt,
                    userById.get(n.ownerId)?.fullName || n.ownerId,
                    n.channel,
                    n.eventType,
                    n.titleEn,
                    n.deliveryStatus || (n.read ? 'read' : 'delivered'),
                    n.failureReason || '',
                  ]),
                )
              }
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#D8C7A2] bg-white px-2.5 text-xs font-semibold text-[#183F32]"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
          </div>
        </div>
        {filteredLogs.length === 0 ? (
          <div className="p-6">
            <AdminEmptyState
              title="No notifications logged yet"
              description="Push, WhatsApp, and in-app alerts sent by the system or administrators will be tracked here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E6DFD1] bg-[#F7F5EF]/60 text-[10.5px] font-semibold uppercase text-[#65716B]">
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Recipient</th>
                  <th className="px-4 py-2.5">Channel</th>
                  <th className="px-4 py-2.5">Message / Template</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFD1]/70">
                {filteredLogs.slice(0, 50).map((n) => {
                  const recipient = userById.get(n.ownerId);
                  const status = n.deliveryStatus || (n.read ? 'read' : 'delivered');
                  const isHoldAlert = n.eventType === 'account_login_hold';
                  const isContactAlert = n.eventType === 'contact_administrator_request';
                  const isSpecialAdminAlert = isHoldAlert || isContactAlert;
                  const recipientLabel = recipient
                    ? recipient.fullName
                    : isHoldAlert
                      ? 'Admin Security'
                      : isContactAlert
                        ? 'Admin Support'
                        : n.ownerId.slice(0, 10);
                  return (
                    <tr
                      key={n.id}
                      className={
                        isHoldAlert && !n.read
                          ? 'bg-rose-50/40 hover:bg-rose-50/70'
                          : isContactAlert && !n.read
                            ? 'bg-amber-50/40 hover:bg-amber-50/70'
                            : 'hover:bg-[#F7F5EF]/60'
                      }
                    >
                      <td className="px-4 py-2.5 text-[#65716B] whitespace-nowrap">{n.createdAt}</td>
                      <td className="px-4 py-2.5 font-medium text-[#1F2623] whitespace-nowrap">
                        {recipientLabel}
                      </td>
                      <td className="px-4 py-2.5 uppercase text-[10px] font-semibold text-[#183F32] whitespace-nowrap">
                        {n.channel.replace('_', ' ')}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isHoldAlert ? (
                            <span className="inline-flex rounded border border-rose-200 bg-rose-100 px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-rose-800">
                              Account On Hold
                            </span>
                          ) : isContactAlert ? (
                            <span className="inline-flex rounded border border-amber-200 bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-amber-900">
                              Contact Admin
                            </span>
                          ) : null}
                          <p className="font-semibold text-[#1F2623]">{n.titleEn}</p>
                        </div>
                        <p
                          className={
                            isSpecialAdminAlert
                              ? 'max-w-lg whitespace-pre-wrap break-words text-[11px] text-[#414B47] mt-0.5'
                              : 'max-w-md truncate text-[11px] text-[#65716B]'
                          }
                        >
                          {n.bodyEn}
                        </p>
                        {n.failureReason ? (
                          <p className="text-[10px] text-rose-700">Error: {n.failureReason}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold capitalize ${
                            status === 'failed'
                              ? 'border-rose-200 bg-rose-50 text-rose-700'
                              : status === 'queued'
                                ? 'border-amber-200 bg-amber-50 text-amber-800'
                                : 'border-emerald-200 bg-emerald-50 text-[#183F32]'
                          }`}
                        >
                          {status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        {!n.read && isSpecialAdminAlert ? (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await markAdminNotificationRead(n.id);
                                await onRefresh();
                                onToast('Notification marked as read.');
                              } catch {
                                onToast('Could not update notification status.');
                              }
                            }}
                            className="inline-flex h-7 items-center rounded-md border border-[#183F32] bg-white px-2.5 text-[10.5px] font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
                          >
                            Mark Read
                          </button>
                        ) : (
                          <span className="text-[10.5px] text-[#65716B]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

// -----------------------------------------------------------------------------
// Customer Support (With Status Filtering & Customer Lookup)
// -----------------------------------------------------------------------------
export const AdminSupportSection: React.FC<{
  data: AdminDashboardSnapshot;
  actor: AdminActor;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}> = ({ data, actor, onRefresh, onToast }) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'in_review' | 'resolved'>('all');
  const [selected, setSelected] = useState<AdminSupportTicket | null>(null);
  const [replyText, setReplyText] = useState('');
  const [status, setStatus] = useState<AdminSupportTicket['status']>('resolved');
  const [saving, setSaving] = useState(false);

  const userById = useMemo(() => new Map(data.users.map((u) => [u.uid, u])), [data.users]);

  const filteredTickets = useMemo(() => {
    if (statusFilter === 'all') return data.supportTickets;
    return data.supportTickets.filter((t) => t.status === statusFilter);
  }, [data.supportTickets, statusFilter]);

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      await replyToSupportTicket({
        ticket: selected,
        status,
        adminReply: replyText,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      await onRefresh();
      setSelected(null);
      setReplyText('');
      onToast(
        selected.ownerId === 'guest_support'
          ? 'Support reply saved.'
          : 'Support reply saved and customer notified.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
      {/* Left Side: Support Tickets */}
      <div className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: `All Tickets (${data.supportTickets.length})` },
            {
              id: 'open',
              label: `Open (${data.supportTickets.filter((t) => t.status === 'open').length})`,
            },
            {
              id: 'in_review',
              label: `In Review (${data.supportTickets.filter((t) => t.status === 'in_review').length})`,
            },
            {
              id: 'resolved',
              label: `Resolved (${data.supportTickets.filter((t) => t.status === 'resolved').length})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
              statusFilter === tab.id
                ? 'bg-[#183F32] text-[#F7F5EF]'
                : 'border border-[#E6DFD1] bg-white text-[#414B47] hover:bg-[#EFE8D8]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredTickets.length === 0 ? (
        <AdminEmptyState
          title="No support tickets in this view"
          description="Customer inquiries and complaints submitted via the mobile Help & Support screen appear here."
        />
      ) : (
        <div className="divide-y divide-[#E6DFD1]/70 rounded-2xl border border-[#E6DFD1] bg-white">
          {filteredTickets.map((t) => {
            const customer = userById.get(t.ownerId);
            return (
              <div key={t.id} className="flex flex-wrap items-start justify-between gap-4 p-4 text-xs">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <MessageSquare className="h-3.5 w-3.5 text-[#183F32]" />
                    <span className="font-bold text-[#1F2623]">{t.subject}</span>
                    <span className="rounded bg-[#EFE8D8] px-2 py-0.5 text-[10px] font-semibold capitalize text-[#183F32]">
                      {t.category.replace(/_/g, ' ')}
                    </span>
                    {t.bookingRef ? (
                      <span className="font-mono text-[10px] text-[#65716B]">Ref: {t.bookingRef}</span>
                    ) : null}
                  </div>
                  <p className="mt-1.5 whitespace-pre-line text-[#414B47]">{t.message}</p>
                  {t.adminReply ? (
                    <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-[11px] text-[#183F32]">
                      <span className="font-semibold">Admin Reply:</span> {t.adminReply}
                    </p>
                  ) : null}
                  <p className="mt-1 text-[11px] text-[#65716B]">
                    Customer:{' '}
                    <span className="font-semibold text-[#1F2623]">
                      {customer
                        ? `${customer.fullName} (${customer.email})`
                        : t.ownerId === 'guest_support'
                          ? t.subject.startsWith('Online Support')
                            ? 'Guest (Online Support)'
                            : 'Guest (Create Account)'
                          : t.ownerId}
                    </span>{' '}
                    · {t.createdAt}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize ${
                      t.status === 'resolved'
                        ? 'border-emerald-200 bg-emerald-50 text-[#183F32]'
                        : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    {t.status.replace(/_/g, ' ')}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(t);
                      setReplyText(t.adminReply || '');
                      setStatus(t.status === 'open' ? 'resolved' : t.status);
                    }}
                    className="rounded-md bg-[#183F32] px-3 py-1 text-[11px] font-semibold text-[#F7F5EF] hover:bg-[#112D23]"
                  >
                    Reply
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      </div>

      {/* Right Side: Live Online Support Window */}
      <div className="lg:col-span-5">
        <AdminOnlineSupportPanel actor={actor} onToast={onToast} />
      </div>

      {selected ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/45 p-4">
          <form
            onSubmit={handleReply}
            className="w-full max-w-md rounded-2xl border border-[#E6DFD1] bg-white p-5 shadow-xl"
          >
            <h3 className="text-sm font-bold text-[#183F32]">Reply to Support Ticket</h3>
            <p className="mt-1 text-xs text-[#65716B]">{selected.subject}</p>
            <div className="mt-3 space-y-3">
              <div>
                <label className={ADMIN_LABEL_CLS}>Ticket Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as AdminSupportTicket['status'])}
                  className={ADMIN_INPUT_CLS}
                >
                  <option value="open">Open</option>
                  <option value="in_review">In Review</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Response to Customer</label>
                <textarea
                  required
                  rows={4}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs focus:border-[#183F32] focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg border border-[#E6DFD1] px-3 py-1.5 text-xs font-semibold text-[#414B47]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#183F32] px-4 py-1.5 text-xs font-semibold text-[#F7F5EF]"
              >
                {saving ? 'Sending...' : 'Save & Notify Customer'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
};

// -----------------------------------------------------------------------------
// Module 8 & 9: Reports & Analytics (Full Profit/Loss + Operational Reports)
// -----------------------------------------------------------------------------
export const AdminReportsSection: React.FC<{
  data: AdminDashboardSnapshot;
}> = ({ data }) => {
  const [periodMonth, setPeriodMonth] = useState<string>('all');

  const availableMonths = useMemo(() => {
    const keys = new Set<string>();
    keys.add(new Date().toISOString().slice(0, 7));
    for (const p of data.payments) {
      const k = getMonthKeyFromMs(p.createdAtMs);
      if (k) keys.add(k);
    }
    for (const e of data.expenses) {
      const k = getExpenseMonthKey(e);
      if (k) keys.add(k);
    }
    return Array.from(keys).sort((a, b) => b.localeCompare(a));
  }, [data.payments, data.expenses]);

  const pnl = useMemo(
    () =>
      computeFinancialSummary(
        data.payments,
        data.expenses,
        periodMonth === 'all' ? undefined : periodMonth,
      ),
    [data.payments, data.expenses, periodMonth],
  );

  const operational = useMemo(() => {
    const approvedUsers = data.users.filter((u) => u.accountStatus === 'approved').length;
    const verifiedGraves = data.graves.filter((g) => g.verificationStatus === 'verified').length;
    const completedBookings = data.bookings.filter(
      (b) => b.status === 'service_completed' || b.status === 'photos_uploaded',
    ).length;

    const byCountry = new Map<string, number>();
    for (const u of data.users) {
      const c = u.countryOfResidence || 'Unspecified';
      byCountry.set(c, (byCountry.get(c) || 0) + 1);
    }

    return {
      approvedUsers,
      verifiedGraves,
      completedBookings,
      approvalRate: data.users.length ? Math.round((approvedUsers / data.users.length) * 100) : 0,
      graveVerifyRate: data.graves.length ? Math.round((verifiedGraves / data.graves.length) * 100) : 0,
      bookingCompletionRate: data.bookings.length
        ? Math.round((completedBookings / data.bookings.length) * 100)
        : 0,
      countryRows: Array.from(byCountry.entries()).sort((a, b) => b[1] - a[1]),
    };
  }, [data]);

  const handleExportPnlCsv = () => {
    exportRowsToCsv(
      `grave-care-pnl-${periodMonth}.csv`,
      ['Financial Line Item', 'Amount (PKR)', 'Notes'],
      [
        ['Gross Payment Collections', pnl.grossCollectionsPkr, 'Captured gateway transactions only'],
        ['Less: Authorized Gateway Refunds', -pnl.refundsTotalPkr, `${pnl.refundedPaymentsCount} refunded txn(s)`],
        ['Net Revenue', pnl.netRevenuePkr, 'Gross collections minus refunds'],
        ['Less: Total Operating Expenses', -pnl.totalExpensesPkr, `${pnl.expenseCount} expense record(s)`],
        [
          pnl.operatingSurplusPkr >= 0 ? 'Operating Surplus' : 'Operating Deficit',
          pnl.operatingSurplusPkr,
          'Net revenue minus operating expenses',
        ],
        [
          'Pending / Unverified Payments (Excluded)',
          pnl.pendingPaymentsPkr,
          `${pnl.pendingPaymentsCount} pending txn(s) — NOT included in revenue`,
        ],
      ],
    );
  };

  return (
    <div className="space-y-5">
      {/* Period Selector & Export Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DFD1] bg-white p-4">
        <div className="flex items-center gap-2.5">
          <BarChart3 className="h-4 w-4 text-[#183F32]" />
          <div>
            <h2 className="text-sm font-bold text-[#183F32]">
              Financial Overview &amp; Profit / Loss Statement
            </h2>
            <p className="text-xs text-[#65716B]">
              Payments and expenses are queried as separate Firestore sources. Pending payments are never counted as revenue.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={periodMonth}
            onChange={(e) => setPeriodMonth(e.target.value)}
            className="h-9 rounded-xl border border-[#D8C7A2] bg-[#F7F5EF] px-3 text-xs font-semibold text-[#183F32]"
          >
            <option value="all">All Time (Cumulative)</option>
            {availableMonths.map((mk) => {
              const [yr, mo] = mk.split('-').map(Number);
              const label = new Date(yr, (mo || 1) - 1, 1).toLocaleDateString('en-GB', {
                month: 'long',
                year: 'numeric',
              });
              return (
                <option key={mk} value={mk}>
                  {label}
                </option>
              );
            })}
          </select>
          <button
            type="button"
            onClick={handleExportPnlCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#183F32] px-3.5 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23]"
          >
            <Download className="h-3.5 w-3.5" /> Export P&amp;L CSV
          </button>
        </div>
      </div>

      {/* 3 Headline Financial Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#65716B]">
              Net Revenue
            </p>
            <TrendingUp className="h-4 w-4 text-[#183F32]" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-[#183F32] tabular-nums">
            {formatPkr(pnl.netRevenuePkr)}
          </p>
          <p className="mt-1 text-[11px] text-[#65716B]">
            Gross {formatPkr(pnl.grossCollectionsPkr)} − Refunds {formatPkr(pnl.refundsTotalPkr)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#65716B]">
              Total Operating Expenses
            </p>
            <TrendingDown className="h-4 w-4 text-[#B68D40]" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-[#B68D40] tabular-nums">
            {formatPkr(pnl.totalExpensesPkr)}
          </p>
          <p className="mt-1 text-[11px] text-[#65716B]">
            {pnl.expenseCount} expense entry(ies) across {pnl.expenseByHead.length} category(ies)
          </p>
        </div>

        <div
          className={`rounded-2xl border p-5 ${
            pnl.operatingSurplusPkr >= 0
              ? 'border-emerald-200 bg-emerald-50/60'
              : 'border-rose-200 bg-rose-50/60'
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-[#414B47]">
            {pnl.operatingSurplusPkr >= 0 ? 'Operating Surplus' : 'Operating Deficit'}
          </p>
          <p
            className={`mt-1.5 text-2xl font-bold tabular-nums ${
              pnl.operatingSurplusPkr >= 0 ? 'text-[#183F32]' : 'text-rose-700'
            }`}
          >
            {formatPkr(pnl.operatingSurplusPkr)}
          </p>
          <p className="mt-1 text-[11px] text-[#65716B]">
            Net Revenue minus Total Operating Expenses
          </p>
        </div>
      </div>

      {/* Profit & Loss Breakdown Table + Expense Category Breakdown */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5 lg:col-span-6">
          <h3 className="mb-3 text-sm font-bold text-[#183F32]">
            Profit &amp; Loss Financial Breakdown
          </h3>
          <div className="divide-y divide-[#E6DFD1]/80 text-xs">
            <div className="flex items-center justify-between py-2.5">
              <span className="text-[#414B47]">Gross Payment Collections (Gateway-Verified)</span>
              <span className="font-semibold text-[#1F2623] tabular-nums">
                {formatPkr(pnl.grossCollectionsPkr)}
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-[#414B47]">Less: Authorized Gateway Refunds</span>
              <span className="font-semibold text-rose-700 tabular-nums">
                {pnl.refundsTotalPkr > 0 ? `- ${formatPkr(pnl.refundsTotalPkr)}` : 'PKR 0'}
              </span>
            </div>
            <div className="flex items-center justify-between bg-[#F7F5EF] px-2.5 py-2.5 font-bold text-[#183F32]">
              <span>Net Revenue</span>
              <span className="tabular-nums">{formatPkr(pnl.netRevenuePkr)}</span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-[#414B47]">Less: Total Operating Expenses</span>
              <span className="font-semibold text-[#B68D40] tabular-nums">
                {pnl.totalExpensesPkr > 0 ? `- ${formatPkr(pnl.totalExpensesPkr)}` : 'PKR 0'}
              </span>
            </div>
            <div className="flex items-center justify-between bg-[#EFE8D8] px-2.5 py-3 text-sm font-bold text-[#183F32]">
              <span>{pnl.operatingSurplusPkr >= 0 ? 'Operating Surplus' : 'Operating Deficit'}</span>
              <span
                className={`tabular-nums ${
                  pnl.operatingSurplusPkr >= 0 ? 'text-[#183F32]' : 'text-rose-700'
                }`}
              >
                {formatPkr(pnl.operatingSurplusPkr)}
              </span>
            </div>
            <div className="flex items-center justify-between pt-3 text-[11px] text-amber-800">
              <span>Pending / Unverified Payments (Excluded from Revenue)</span>
              <span className="font-semibold tabular-nums">
                {formatPkr(pnl.pendingPaymentsPkr)} ({pnl.pendingPaymentsCount})
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#183F32]">
              <Receipt className="h-4 w-4 text-[#183F32]" /> Expense Category Breakdown
            </h3>
            <button
              type="button"
              onClick={() =>
                exportRowsToCsv(
                  `expense-category-breakdown-${periodMonth}.csv`,
                  ['Expense Head', 'Entries', 'Total PKR', 'Share (%)'],
                  pnl.expenseByHead.map((r) => [r.headName, r.count, r.totalPkr, `${r.pct}%`]),
                )
              }
              className="text-xs font-semibold text-[#183F32] hover:underline"
            >
              Export CSV
            </button>
          </div>
          {pnl.expenseByHead.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#65716B]">
              No expenses recorded in this period.
            </p>
          ) : (
            <div className="space-y-3">
              {pnl.expenseByHead.map((row) => (
                <div key={row.headId || row.headName} className="text-xs">
                  <div className="flex justify-between font-medium text-[#1F2623]">
                    <span>
                      {row.headName}{' '}
                      <span className="text-[11px] text-[#65716B]">({row.count})</span>
                    </span>
                    <span className="font-semibold tabular-nums">
                      {formatPkr(row.totalPkr)} ({row.pct}%)
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#EFE8D8]">
                    <div
                      className="h-full rounded-full bg-[#183F32]"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Operational KPIs & Customer Geography */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5 lg:col-span-6">
          <h3 className="mb-3 text-sm font-bold text-[#183F32]">Operational Performance</h3>
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-[#F7F5EF] p-3">
              <p className="text-[#65716B]">Account Approval</p>
              <p className="mt-1 text-xl font-bold text-[#183F32] tabular-nums">
                {operational.approvalRate}%
              </p>
              <p className="text-[10px] text-[#65716B]">
                {operational.approvedUsers}/{data.users.length} users
              </p>
            </div>
            <div className="rounded-xl bg-[#F7F5EF] p-3">
              <p className="text-[#65716B]">Grave Verification</p>
              <p className="mt-1 text-xl font-bold text-[#183F32] tabular-nums">
                {operational.graveVerifyRate}%
              </p>
              <p className="text-[10px] text-[#65716B]">
                {operational.verifiedGraves}/{data.graves.length} graves
              </p>
            </div>
            <div className="rounded-xl bg-[#F7F5EF] p-3">
              <p className="text-[#65716B]">Booking Completion</p>
              <p className="mt-1 text-xl font-bold text-[#183F32] tabular-nums">
                {operational.bookingCompletionRate}%
              </p>
              <p className="text-[10px] text-[#65716B]">
                {operational.completedBookings}/{data.bookings.length} visits
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#183F32]">Registered Customers by Country</h3>
            <button
              type="button"
              onClick={() =>
                exportRowsToCsv('customers-by-country.csv', ['Country', 'Users'], operational.countryRows)
              }
              className="text-xs font-semibold text-[#183F32] hover:underline"
            >
              Export CSV
            </button>
          </div>
          {operational.countryRows.length === 0 ? (
            <p className="text-xs text-[#65716B]">No registered customer records yet.</p>
          ) : (
            <div className="divide-y divide-[#E6DFD1]/70 text-xs">
              {operational.countryRows.map(([country, count]) => (
                <div key={country} className="flex items-center justify-between py-2">
                  <span className="font-medium text-[#1F2623]">{country}</span>
                  <span className="font-semibold text-[#183F32] tabular-nums">{count} user(s)</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// -----------------------------------------------------------------------------
// Settings, Permissions & Immutable Audit Trail
// -----------------------------------------------------------------------------
export const AdminSettingsSection: React.FC<{
  data: AdminDashboardSnapshot;
  actor: AdminActor;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}> = ({ data, actor, onRefresh, onToast }) => {
  const [form, setForm] = useState({
    businessName: data.settings.businessName,
    defaultCurrency: data.settings.defaultCurrency,
    taxRatePercent: data.settings.taxRatePercent,
    supportEmail: data.settings.supportEmail,
    supportWhatsapp: data.settings.supportWhatsapp,
    autoApproveAccounts: data.settings.autoApproveAccounts,
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveAdminSettings({
        settings: form,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      await onRefresh();
      onToast('Platform settings saved to Firestore.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-[#E6DFD1] bg-white p-5 lg:col-span-6"
        >
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#183F32]">
            <Settings className="h-4 w-4 text-[#183F32]" /> Business &amp; Platform Settings
          </h3>
          <div className="mt-4 space-y-3">
            <div>
              <label className={ADMIN_LABEL_CLS}>Business Name</label>
              <input
                required
                value={form.businessName}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                className={ADMIN_INPUT_CLS}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={ADMIN_LABEL_CLS}>Default Currency</label>
                <select
                  value={form.defaultCurrency}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      defaultCurrency: e.target.value as 'PKR' | 'GBP' | 'USD' | 'AED',
                    })
                  }
                  className={ADMIN_INPUT_CLS}
                >
                  <option value="PKR">PKR</option>
                  <option value="GBP">GBP</option>
                  <option value="USD">USD</option>
                  <option value="AED">AED</option>
                </select>
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Sales Tax (%)</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={form.taxRatePercent}
                  onChange={(e) => setForm({ ...form, taxRatePercent: Number(e.target.value) })}
                  className={ADMIN_INPUT_CLS}
                />
              </div>
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Support Email</label>
              <input
                type="email"
                value={form.supportEmail}
                onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
                className={ADMIN_INPUT_CLS}
              />
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Support WhatsApp Number</label>
              <input
                value={form.supportWhatsapp}
                onChange={(e) => setForm({ ...form, supportWhatsapp: e.target.value })}
                className={ADMIN_INPUT_CLS}
              />
            </div>
            <label className="flex items-center gap-2 rounded-xl border border-[#E6DFD1] bg-[#F7F5EF] px-3 py-2.5 text-xs text-[#414B47]">
              <input
                type="checkbox"
                checked={form.autoApproveAccounts}
                onChange={(e) => setForm({ ...form, autoApproveAccounts: e.target.checked })}
                className="rounded border-stone-300 text-[#183F32] focus:ring-[#183F32]"
              />
              <span>Auto-approve new registrations (recommended OFF for manual security review)</span>
            </label>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#183F32] px-4 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>

        {/* Role Permissions & Enforced Security Controls */}
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5 lg:col-span-6">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#183F32]">
            <ShieldCheck className="h-4 w-4 text-[#183F32]" /> Admin Permissions &amp; Financial Controls
          </h3>
          <p className="mt-1 text-xs text-[#65716B]">
            Security rules enforced in both Firestore Rules and backend routes.
          </p>
          <div className="mt-4 space-y-2.5 text-xs">
            <div className="rounded-xl bg-[#F7F5EF] p-3">
              <p className="text-[10px] font-semibold uppercase text-[#65716B]">
                Primary Authorized Administrator
              </p>
              <p className="mt-0.5 font-mono font-semibold text-[#183F32]">
                {AUTHORIZED_ADMIN_EMAIL}
              </p>
              <p className="mt-0.5 text-[11px] text-[#65716B]">
                Active session: {actor.email || 'Not signed in'}
              </p>
            </div>
            {[
              'Payments cannot be manually marked as paid without gateway verification.',
              'Refunds require the server-authorized gateway refund process and reason.',
              'Expense heads linked to recorded expenses cannot be deleted (deactivate only).',
              'Customer account approvals and grave verifications operate as independent queues.',
              'Audit logs are append-only in Firestore and cannot be edited or deleted.',
            ].map((policy) => (
              <div
                key={policy}
                className="flex items-start gap-2 rounded-lg border border-[#E6DFD1] px-3 py-2 text-[#414B47]"
              >
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#183F32]" />
                <span>{policy}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Immutable Audit Log */}
      <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#183F32]">
              <Shield className="h-4 w-4 text-[#183F32]" /> Admin Security Audit Log (
              {data.auditLogs.length})
            </h3>
            <p className="mt-0.5 text-xs text-[#65716B]">
              Append-only Firestore audit records protected against editing or deletion.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-md border border-[#D8C7A2] bg-[#F7F5EF] px-2.5 py-1 text-[11px] font-semibold text-[#183F32]">
            <Lock className="h-3 w-3" /> Immutable Ledger
          </span>
        </div>
        <div className="mt-3 max-h-96 divide-y divide-[#E6DFD1]/70 overflow-y-auto text-xs">
          {data.auditLogs.length === 0 ? (
            <p className="py-6 text-center text-[#65716B]">No admin audit actions recorded yet.</p>
          ) : (
            data.auditLogs.map((log) => (
              <div key={log.id} className="py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-[#183F32]">
                    {log.action}
                  </span>
                  <span className="text-[11px] text-[#65716B]">{log.createdAt}</span>
                </div>
                <p className="mt-0.5 text-[#414B47]">{log.details || log.resourcePath}</p>
                <p className="text-[10px] text-[#65716B]">By {log.actorEmail || log.actorId}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
