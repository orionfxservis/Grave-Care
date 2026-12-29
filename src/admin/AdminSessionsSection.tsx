import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Eye,
  Lock,
  MessageSquare,
  Send,
  Trash2,
  Upload,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  AdminDashboardSnapshot,
  deleteAdminSession,
  dispatchSessionAnnouncementNotifications,
  generateSessionTimeSlots,
  saveAdminSession,
  updateAdminSessionLifecycle,
} from '../lib/adminFirestoreService';
import { VisitingSession } from '../types/app';
import {
  ADMIN_INPUT_CLS,
  ADMIN_LABEL_CLS,
  AdminEmptyState,
  BookingStatusBadge,
  compressAdminImageFile,
  exportRowsToCsv,
  formatPkr,
  PaymentStatusBadge,
} from './adminUi';

interface AdminActor {
  uid: string;
  email: string;
}

const DEFAULT_KARACHI_CEMETERIES = [
  {
    name: 'Wadi-e-Hussain Cemetery',
    city: 'Karachi',
    address: 'Super Highway (M-9), Sector 28, Scheme 33, Karachi',
  },
  {
    name: 'Sakhi Hassan Graveyard',
    city: 'Karachi',
    address: 'Shahrah-e-Sher Shah Suri, North Nazimabad, Karachi',
  },
  {
    name: 'Mewa Shah Graveyard',
    city: 'Karachi',
    address: 'SITE Area, Manghopir Road, Karachi',
  },
  {
    name: 'DHA Phase 8 Graveyard',
    city: 'Karachi',
    address: 'Khayaban-e-Qasim, DHA Phase 8, Karachi',
  },
  {
    name: 'PECHS Graveyard (Tariq Road)',
    city: 'Karachi',
    address: 'Block 2, PECHS, Karachi',
  },
];

export const AdminSessionsSection: React.FC<{
  data: AdminDashboardSnapshot;
  actor: AdminActor;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}> = ({ data, actor, onRefresh, onToast }) => {
  const [showForm, setShowForm] = useState(false);
  const [reviewStep, setReviewStep] = useState(false);
  const [editing, setEditing] = useState<VisitingSession | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  // Modals for lifecycle & inspection
  const [slotsModalSession, setSlotsModalSession] = useState<VisitingSession | null>(null);
  const [bookedCustomersSession, setBookedCustomersSession] = useState<VisitingSession | null>(null);
  const [rescheduleSession, setRescheduleSession] = useState<VisitingSession | null>(null);
  const [cancelSession, setCancelSession] = useState<VisitingSession | null>(null);
  const [publishNotifySession, setPublishNotifySession] = useState<VisitingSession | null>(null);

  const [rescheduleForm, setRescheduleForm] = useState({
    dateIso: '',
    startTime: '09:00',
    endTime: '13:00',
    bookingOpensAt: '',
    bookingClosesAt: '',
    reason: '',
  });
  const [cancelReason, setCancelReason] = useState('');

  // Notification channel preferences during publication
  const [notifyConfig, setNotifyConfig] = useState({
    sendPush: true,
    audienceMode: 'cemetery_eligible' as 'cemetery_eligible' | 'all_opted_in',
    sendWhatsapp: false,
    whatsappTemplate: 'gravecare_session_announcement_v1',
  });

  const cemeteryOptions = useMemo(() => {
    const map = new Map<string, { name: string; city: string; address: string }>();
    for (const c of data.cemeteries) {
      map.set(c.name.toLowerCase(), { name: c.name, city: c.city, address: c.address });
    }
    for (const c of DEFAULT_KARACHI_CEMETERIES) {
      if (!map.has(c.name.toLowerCase())) map.set(c.name.toLowerCase(), c);
    }
    return Array.from(map.values());
  }, [data.cemeteries]);

  const [form, setForm] = useState({
    sessionCode: '',
    title: DEFAULT_KARACHI_CEMETERIES[0].name,
    city: 'Karachi',
    cemeteryName: DEFAULT_KARACHI_CEMETERIES[0].name,
    cemeteryAddress: DEFAULT_KARACHI_CEMETERIES[0].address,
    dateIso: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    startTime: '09:00',
    endTime: '13:00',
    bookingOpensAt: new Date().toISOString().slice(0, 10),
    bookingClosesAt: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
    totalSlots: 30,
    slotDurationMinutes: 30,
    availableServiceIds: [] as string[],
    description:
      'Scheduled supervised grave maintenance visit with before-and-after photo verification and caretaker check-in.',
    instructions:
      'Ensure your grave record is verified before booking. Submit any special floral or cleaning instructions in your booking notes.',
    imageUrl: '',
    caretakerTeam: 'Karachi Care Team',
    publishStatus: 'draft' as 'draft' | 'published' | 'closed' | 'cancelled',
  });

  const previewTimeSlots = useMemo(
    () =>
      generateSessionTimeSlots({
        startTime: form.startTime,
        endTime: form.endTime,
        slotDurationMinutes: form.slotDurationMinutes,
        totalSlots: form.totalSlots,
        existingSlots: editing?.timeSlots,
      }),
    [form.startTime, form.endTime, form.slotDurationMinutes, form.totalSlots, editing?.timeSlots],
  );

  // Real booking lookup per session
  const bookingsBySessionId = useMemo(() => {
    const map = new Map<string, typeof data.bookings>();
    for (const b of data.bookings) {
      if (b.status === 'cancelled') continue;
      const arr = map.get(b.sessionId) || [];
      arr.push(b);
      map.set(b.sessionId, arr);
    }
    return map;
  }, [data.bookings]);

  const userByUid = useMemo(() => new Map(data.users.map((u) => [u.uid, u])), [data.users]);
  const consentByUid = useMemo(
    () => new Map(data.customerConsents.map((c) => [c.ownerId, c])),
    [data.customerConsents],
  );

  const computeNotificationPreview = (
    cemeteryName: string,
    city: string,
    audienceMode: 'cemetery_eligible' | 'all_opted_in',
    existingNotifiedIds: string[] = [],
  ) => {
    const alreadySet = new Set(existingNotifiedIds);
    const cNorm = cemeteryName.toLowerCase();
    const cityNorm = city.toLowerCase();
    const eligibleUids = new Set<string>();
    for (const g of data.graves) {
      if (
        g.cemeteryName.toLowerCase().includes(cNorm) ||
        cNorm.includes(g.cemeteryName.toLowerCase()) ||
        g.city.toLowerCase() === cityNorm
      ) {
        eligibleUids.add(g.ownerId);
      }
    }
    const candidates =
      audienceMode === 'cemetery_eligible' && eligibleUids.size > 0
        ? data.users.filter((u) => eligibleUids.has(u.uid))
        : data.users;
    let pushEligible = 0;
    let pushOptedOut = 0;
    let whatsappEligible = 0;
    let alreadyNotified = 0;
    for (const u of candidates) {
      if (alreadySet.has(u.uid)) {
        alreadyNotified += 1;
        continue;
      }
      const consent = consentByUid.get(u.uid);
      if (consent?.pushOptIn) pushEligible += 1;
      else pushOptedOut += 1;
      if (consent?.whatsappOptIn) whatsappEligible += 1;
    }
    return {
      totalCandidates: candidates.length,
      pushEligible,
      pushOptedOut,
      whatsappEligible,
      alreadyNotified,
    };
  };

  const openNewSession = () => {
    setEditing(null);
    setReviewStep(false);
    setFormError('');
    const firstCem = cemeteryOptions[0] || DEFAULT_KARACHI_CEMETERIES[0];
    const autoCode = `SES-KHI-${new Date().getFullYear()}-${String(data.sessions.length + 1).padStart(3, '0')}`;
    const publishedServiceIds = data.services
      .filter((s) => (s.publishStatus || 'published') === 'published' && s.availabilityStatus !== 'unavailable')
      .map((s) => s.id);
    setForm({
      sessionCode: autoCode,
      title: firstCem.name,
      city: firstCem.city || 'Karachi',
      cemeteryName: firstCem.name,
      cemeteryAddress: firstCem.address,
      dateIso: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      startTime: '09:00',
      endTime: '13:00',
      bookingOpensAt: new Date().toISOString().slice(0, 10),
      bookingClosesAt: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
      totalSlots: 30,
      slotDurationMinutes: 30,
      availableServiceIds: publishedServiceIds,
      description:
        'Scheduled supervised cemetery visiting session with live caretaker updates and before/after verification photos.',
      instructions:
        'Only verified grave records may be booked. Please include special floral or prayer requests in booking instructions.',
      imageUrl: '',
      caretakerTeam: 'Karachi Care Team',
      publishStatus: 'draft',
    });
    setShowForm(true);
  };

  const openEditSession = (s: VisitingSession) => {
    setEditing(s);
    setReviewStep(false);
    setFormError('');
    setForm({
      sessionCode: s.sessionCode || `SES-${s.id.slice(0, 6).toUpperCase()}`,
      title: s.title || `${s.cemeteryName} Visit`,
      city: s.city || 'Karachi',
      cemeteryName: s.cemeteryName,
      cemeteryAddress: s.cemeteryAddress,
      dateIso: s.dateIso,
      startTime: s.startTime.replace(/\s*(AM|PM)/i, '').trim() || '09:00',
      endTime: s.endTime.replace(/\s*(AM|PM)/i, '').trim() || '13:00',
      bookingOpensAt: s.bookingOpensAt,
      bookingClosesAt: s.bookingClosesAt,
      totalSlots: s.totalCapacity || 30,
      slotDurationMinutes: s.slotDurationMinutes || 30,
      availableServiceIds: s.availableServiceIds || [],
      description: s.description || '',
      instructions: s.instructions || '',
      imageUrl: s.imageUrl || '',
      caretakerTeam: s.caretakerTeam || 'Karachi Care Team',
      publishStatus: s.publishStatus || (s.status === 'closed' ? 'closed' : s.status === 'cancelled' ? 'cancelled' : 'published'),
    });
    setShowForm(true);
  };

  const handleSessionImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    try {
      const compressed = await compressAdminImageFile(file);
      setForm((prev) => ({ ...prev, imageUrl: compressed }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not upload session image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveSession = async (targetPublishStatus: 'draft' | 'published' | 'closed' | 'cancelled') => {
    setFormError('');
    if (!form.title.trim() || !form.cemeteryName.trim() || !form.dateIso) {
      setFormError('Session Title, Cemetery, and Visiting Date are required.');
      return;
    }
    setSaving(true);
    try {
      const savedId = await saveAdminSession({
        id: editing?.id,
        sessionCode: form.sessionCode,
        title: form.title,
        cemeteryName: form.cemeteryName,
        cemeteryAddress: form.cemeteryAddress,
        city: form.city,
        dateIso: form.dateIso,
        startTime: form.startTime,
        endTime: form.endTime,
        bookingOpensAt: form.bookingOpensAt,
        bookingClosesAt: form.bookingClosesAt,
        slotDurationMinutes: form.slotDurationMinutes,
        availableServiceIds: form.availableServiceIds,
        description: form.description,
        instructions: form.instructions,
        imageUrl: form.imageUrl,
        caretakerTeam: form.caretakerTeam,
        publishStatus: targetPublishStatus,
        timeSlots: previewTimeSlots,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });

      let notifSummaryText = '';
      if (targetPublishStatus === 'published' && (notifyConfig.sendPush || notifyConfig.sendWhatsapp)) {
        const res = await dispatchSessionAnnouncementNotifications({
          sessionId: savedId,
          sessionTitle: form.title,
          cemeteryName: form.cemeteryName,
          city: form.city,
          dateLabel: form.dateIso,
          startTime: form.startTime,
          endTime: form.endTime,
          audienceMode: notifyConfig.audienceMode,
          sendPushChannel: notifyConfig.sendPush,
          sendWhatsappChannel: notifyConfig.sendWhatsapp,
          whatsappTemplateName: notifyConfig.whatsappTemplate,
          users: data.users,
          graves: data.graves,
          customerConsents: data.customerConsents,
          existingNotifiedUserIds: editing?.notifiedUserIds,
          existingNotifications: data.notifications,
          adminUid: actor.uid,
          adminEmail: actor.email,
        });
        notifSummaryText = ` Notifications: ${res.pushSent} push sent, ${res.pushSkippedOptOut} opted-out skipped, ${res.pushDuplicateSkipped} duplicates prevented${
          notifyConfig.sendWhatsapp ? `, ${res.whatsappSent} WhatsApp queued` : ''
        }.`;
      }

      await onRefresh();
      setShowForm(false);
      setReviewStep(false);
      onToast(
        targetPublishStatus === 'published'
          ? `Visiting session "${form.title}" published to mobile app.${notifSummaryText}`
          : `Visiting session "${form.title}" saved as ${targetPublishStatus}.`,
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save visiting session.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishExistingSession = async () => {
    if (!publishNotifySession) return;
    setSaving(true);
    try {
      await updateAdminSessionLifecycle({
        session: publishNotifySession,
        action: 'publish',
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      let extra = '';
      if (notifyConfig.sendPush || notifyConfig.sendWhatsapp) {
        const res = await dispatchSessionAnnouncementNotifications({
          sessionId: publishNotifySession.id,
          sessionTitle: publishNotifySession.title || publishNotifySession.cemeteryName,
          cemeteryName: publishNotifySession.cemeteryName,
          city: publishNotifySession.city,
          dateLabel: publishNotifySession.displayDateEn || publishNotifySession.dateIso,
          startTime: publishNotifySession.startTime,
          endTime: publishNotifySession.endTime,
          audienceMode: notifyConfig.audienceMode,
          sendPushChannel: notifyConfig.sendPush,
          sendWhatsappChannel: notifyConfig.sendWhatsapp,
          whatsappTemplateName: notifyConfig.whatsappTemplate,
          users: data.users,
          graves: data.graves,
          customerConsents: data.customerConsents,
          existingNotifiedUserIds: publishNotifySession.notifiedUserIds,
          existingNotifications: data.notifications,
          adminUid: actor.uid,
          adminEmail: actor.email,
        });
        extra = ` (${res.pushSent} push sent, ${res.pushSkippedOptOut} opted-out skipped, ${res.pushDuplicateSkipped} duplicate prevented)`;
      }
      await onRefresh();
      setPublishNotifySession(null);
      onToast(`Session published live to mobile app${extra}.`);
    } finally {
      setSaving(false);
    }
  };

  const handleCloseBookings = async (s: VisitingSession) => {
    setSaving(true);
    try {
      await updateAdminSessionLifecycle({
        session: s,
        action: 'close',
        reason: 'Bookings closed by administrator.',
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      await onRefresh();
      onToast(`Closed bookings for "${s.title || s.cemeteryName}".`);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleSession) return;
    setSaving(true);
    try {
      const affected = bookingsBySessionId.get(rescheduleSession.id) || [];
      await updateAdminSessionLifecycle({
        session: rescheduleSession,
        action: 'reschedule',
        reason: rescheduleForm.reason,
        rescheduleFields: {
          dateIso: rescheduleForm.dateIso,
          startTime: rescheduleForm.startTime,
          endTime: rescheduleForm.endTime,
          bookingOpensAt: rescheduleForm.bookingOpensAt,
          bookingClosesAt: rescheduleForm.bookingClosesAt,
        },
        affectedBookings: affected,
        customerConsents: data.customerConsents,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      await onRefresh();
      setRescheduleSession(null);
      onToast(
        `Session rescheduled to ${rescheduleForm.dateIso}. ${affected.length} booked customer(s) notified.`,
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelSession) return;
    setSaving(true);
    try {
      const affected = bookingsBySessionId.get(cancelSession.id) || [];
      await updateAdminSessionLifecycle({
        session: cancelSession,
        action: 'cancel',
        reason: cancelReason.trim() || 'Session cancelled by administration.',
        affectedBookings: affected,
        customerConsents: data.customerConsents,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      await onRefresh();
      setCancelSession(null);
      setCancelReason('');
      onToast(
        `Session "${cancelSession.title || cancelSession.cemeteryName}" cancelled. ${affected.length} affected customer(s) notified.`,
      );
    } finally {
      setSaving(false);
    }
  };

  const handleExportSessionBookings = (s: VisitingSession) => {
    const list = bookingsBySessionId.get(s.id) || [];
    exportRowsToCsv(
      `session-bookings-${s.sessionCode || s.id}.csv`,
      [
        'Session ID',
        'Session Title',
        'Booking Ref',
        'Customer Name',
        'Mobile',
        'WhatsApp',
        'Deceased Name',
        'Grave Code',
        'Time Slot',
        'Services',
        'Total PKR',
        'Payment Status',
        'Booking Status',
      ],
      list.map((b) => {
        const u = userByUid.get(b.ownerId);
        return [
          s.sessionCode || s.id,
          s.title || s.cemeteryName,
          b.bookingRef,
          u?.fullName || b.ownerId,
          u ? `${u.countryCode} ${u.mobileNumber}` : '—',
          u?.whatsappNumber || '—',
          b.deceasedName,
          b.graveCode,
          b.timeSlot,
          b.serviceNames.join(' | '),
          b.totalPkr,
          b.paymentStatus,
          b.status,
        ];
      }),
    );
    onToast(`Exported ${list.length} booking(s) for "${s.title || s.cemeteryName}".`);
  };

  const getSessionSlotMetrics = (s: VisitingSession) => {
    const activeBookings = bookingsBySessionId.get(s.id) || [];
    const totalSlots = s.totalCapacity || s.timeSlots.reduce((acc, sl) => acc + sl.capacity, 0);
    const bookedFromSlots = s.timeSlots.reduce((acc, sl) => acc + (sl.bookedCount || 0), 0);
    const bookedSlots = Math.max(bookedFromSlots, activeBookings.length);
    const availableSlots = Math.max(0, totalSlots - bookedSlots);
    const capacityPct = totalSlots > 0 ? Math.min(100, Math.round((bookedSlots / totalSlots) * 100)) : 0;
    return { totalSlots, bookedSlots, availableSlots, capacityPct, activeBookings };
  };

  const overviewStats = useMemo(() => {
    const published = data.sessions.filter(
      (s) => (s.publishStatus || 'published') === 'published' && s.status !== 'cancelled',
    ).length;
    const drafts = data.sessions.filter((s) => s.publishStatus === 'draft').length;
    const remainingTotal = data.sessions
      .filter((s) => (s.publishStatus || 'published') === 'published' && s.status === 'open')
      .reduce((sum, s) => sum + getSessionSlotMetrics(s).availableSlots, 0);
    return { total: data.sessions.length, published, drafts, remainingTotal };
  }, [data.sessions, bookingsBySessionId]);

  const reviewPreviewStats = computeNotificationPreview(
    form.cemeteryName,
    form.city,
    notifyConfig.audienceMode,
    editing?.notifiedUserIds,
  );

  return (
    <div className="space-y-4">
      {/* Top KPI Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#E6DFD1] bg-white p-3.5">
          <p className="text-[11px] font-medium text-[#65716B]">Total Sessions</p>
          <p className="mt-1 text-xl font-bold text-[#183F32] tabular-nums">{overviewStats.total}</p>
        </div>
        <div className="rounded-xl border border-[#E6DFD1] bg-white p-3.5">
          <p className="text-[11px] font-medium text-[#65716B]">Published (Live on Mobile)</p>
          <p className="mt-1 text-xl font-bold text-[#183F32] tabular-nums">
            {overviewStats.published}
          </p>
        </div>
        <div className="rounded-xl border border-[#E6DFD1] bg-white p-3.5">
          <p className="text-[11px] font-medium text-[#65716B]">Draft Sessions</p>
          <p className="mt-1 text-xl font-bold text-[#B68D40] tabular-nums">{overviewStats.drafts}</p>
        </div>
        <div className="rounded-xl border border-[#E6DFD1] bg-white p-3.5">
          <p className="text-[11px] font-medium text-[#65716B]">Open Slots Remaining</p>
          <p className="mt-1 text-xl font-bold text-[#183F32] tabular-nums">
            {overviewStats.remainingTotal}
          </p>
        </div>
      </div>

      {/* Header Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DFD1] bg-white p-4">
        <div>
          <h2 className="text-sm font-bold text-[#183F32]">Upcoming Visiting Sessions</h2>
          <p className="text-xs text-[#65716B]">
            Announce cemetery visits, configure slot schedules, and notify eligible opted-in customers automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewSession}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#183F32] px-3.5 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23]"
        >
          <CalendarPlus className="h-4 w-4" /> Create New Visiting Session
        </button>
      </div>

      {/* Create / Edit Visiting Session Wizard (Step 1: Details & Slots -> Step 2: Review & Publish) */}
      {showForm ? (
        <div className="rounded-2xl border border-[#D8C7A2] bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between border-b border-[#E6DFD1] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#183F32]">
                {editing ? `Edit Visiting Session (${form.sessionCode})` : 'Create New Visiting Session'}
              </h3>
              <p className="text-[11px] text-[#65716B]">
                {reviewStep
                  ? 'Step 2 of 2: Review Session Summary, Slot Schedule & Consent-Aware Notifications'
                  : 'Step 1 of 2: Session Schedule, Cemetery Details, Slots & Services'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setReviewStep(false);
              }}
              className="text-[#65716B] hover:text-[#183F32]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {formError ? (
            <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {formError}
            </div>
          ) : null}

          {!reviewStep ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-4">
                <div>
                  <label className={ADMIN_LABEL_CLS}>Session ID (Automatic)</label>
                  <input
                    readOnly
                    value={form.sessionCode}
                    className={`${ADMIN_INPUT_CLS} bg-[#F7F5EF] font-mono text-[#65716B]`}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={ADMIN_LABEL_CLS}>Session Title</label>
                  <select
                    required
                    value={form.title}
                    onChange={(e) => {
                      const picked = cemeteryOptions.find((c) => c.name === e.target.value);
                      setForm({
                        ...form,
                        title: e.target.value,
                        cemeteryName: picked ? picked.name : form.cemeteryName,
                        cemeteryAddress: picked ? picked.address : form.cemeteryAddress,
                        city: picked ? picked.city : form.city,
                      });
                    }}
                    className={ADMIN_INPUT_CLS}
                  >
                    {form.title && !cemeteryOptions.some((c) => c.name === form.title) ? (
                      <option value={form.title}>{form.title}</option>
                    ) : null}
                    {cemeteryOptions.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name} ({c.city})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLS}>City</label>
                  <input
                    required
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className={ADMIN_INPUT_CLS}
                  />
                </div>

                <div className="md:col-span-2">
                  <label className={ADMIN_LABEL_CLS}>Cemetery</label>
                  <select
                    value={form.cemeteryName}
                    onChange={(e) => {
                      const picked = cemeteryOptions.find((c) => c.name === e.target.value);
                      setForm({
                        ...form,
                        title: e.target.value,
                        cemeteryName: e.target.value,
                        cemeteryAddress: picked ? picked.address : form.cemeteryAddress,
                        city: picked ? picked.city : form.city,
                      });
                    }}
                    className={ADMIN_INPUT_CLS}
                  >
                    {cemeteryOptions.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name} ({c.city})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className={ADMIN_LABEL_CLS}>Cemetery Address</label>
                  <input
                    required
                    value={form.cemeteryAddress}
                    onChange={(e) => setForm({ ...form, cemeteryAddress: e.target.value })}
                    className={ADMIN_INPUT_CLS}
                  />
                </div>

                <div>
                  <label className={ADMIN_LABEL_CLS}>Visiting Date</label>
                  <input
                    required
                    type="date"
                    value={form.dateIso}
                    onChange={(e) => setForm({ ...form, dateIso: e.target.value })}
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLS}>Start Time</label>
                  <input
                    required
                    type="time"
                    value={form.startTime}
                    onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLS}>End Time</label>
                  <input
                    required
                    type="time"
                    value={form.endTime}
                    onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLS}>Status</label>
                  <select
                    value={form.publishStatus}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        publishStatus: e.target.value as 'draft' | 'published' | 'closed' | 'cancelled',
                      })
                    }
                    className={ADMIN_INPUT_CLS}
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="closed">Closed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>

                <div>
                  <label className={ADMIN_LABEL_CLS}>Booking Opening Date</label>
                  <input
                    type="date"
                    value={form.bookingOpensAt}
                    onChange={(e) => setForm({ ...form, bookingOpensAt: e.target.value })}
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLS}>Booking Closing Date</label>
                  <input
                    type="date"
                    value={form.bookingClosesAt}
                    onChange={(e) => setForm({ ...form, bookingClosesAt: e.target.value })}
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLS}>Total Slots (Max Capacity)</label>
                  <input
                    required
                    type="number"
                    min={1}
                    max={300}
                    value={form.totalSlots}
                    onChange={(e) => setForm({ ...form, totalSlots: Number(e.target.value) })}
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLS}>Slot Duration (Minutes)</label>
                  <select
                    value={form.slotDurationMinutes}
                    onChange={(e) => setForm({ ...form, slotDurationMinutes: Number(e.target.value) })}
                    className={ADMIN_INPUT_CLS}
                  >
                    <option value={30}>30 minutes</option>
                    <option value={45}>45 minutes</option>
                    <option value={60}>60 minutes</option>
                    <option value={90}>90 minutes</option>
                    <option value={120}>120 minutes</option>
                  </select>
                </div>

                {/* Services Available */}
                <div className="md:col-span-4">
                  <label className={ADMIN_LABEL_CLS}>Services Available in This Session</label>
                  {data.services.length === 0 ? (
                    <p className="rounded-lg border border-[#E6DFD1] bg-[#F7F5EF] px-3 py-2 text-xs text-[#65716B]">
                      All published services from Manage Services will be enabled automatically.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2 rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/60 p-3">
                      {data.services.map((srv) => {
                        const checked = form.availableServiceIds.includes(srv.id);
                        return (
                          <button
                            key={srv.id}
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                availableServiceIds: checked
                                  ? prev.availableServiceIds.filter((id) => id !== srv.id)
                                  : [...prev.availableServiceIds, srv.id],
                              }))
                            }
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                              checked
                                ? 'border-[#183F32] bg-[#183F32] text-[#F7F5EF]'
                                : 'border-[#E6DFD1] bg-white text-[#414B47] hover:border-[#183F32]'
                            }`}
                          >
                            <span>{srv.titleEn}</span>
                            <span className="text-[10px] opacity-80">({formatPkr(srv.pricePkr)})</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="md:col-span-2">
                  <label className={ADMIN_LABEL_CLS}>Session Description</label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs text-[#1F2623] focus:border-[#183F32] focus:outline-none"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={ADMIN_LABEL_CLS}>Customer Instructions</label>
                  <textarea
                    rows={3}
                    value={form.instructions}
                    onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                    className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs text-[#1F2623] focus:border-[#183F32] focus:outline-none"
                  />
                </div>

                {/* Optional Session Image */}
                <div className="md:col-span-2">
                  <label className={ADMIN_LABEL_CLS}>Session Image (Optional)</label>
                  <div className="flex items-center gap-3 rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/60 p-2.5">
                    {form.imageUrl ? (
                      <img
                        src={form.imageUrl}
                        alt="Session"
                        className="h-14 w-20 rounded-lg border border-[#E6DFD1] object-cover"
                      />
                    ) : null}
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleSessionImageUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8C7A2] bg-white px-3 py-1.5 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
                    >
                      <Upload className="h-3.5 w-3.5" /> {form.imageUrl ? 'Replace Image' : 'Upload Image'}
                    </button>
                    {form.imageUrl ? (
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, imageUrl: '' }))}
                        className="text-xs font-medium text-rose-700 hover:underline"
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className={ADMIN_LABEL_CLS}>Assigned Caretaker Team</label>
                  <input
                    value={form.caretakerTeam}
                    onChange={(e) => setForm({ ...form, caretakerTeam: e.target.value })}
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
              </div>

              {/* Generated Slot Schedule Preview */}
              <div className="rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/60 p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#183F32]">
                    Generated Slot Schedule ({previewTimeSlots.length} windows · {form.totalSlots} total slots)
                  </p>
                  <span className="text-[11px] text-[#65716B]">
                    {form.slotDurationMinutes} mins per slot
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6">
                  {previewTimeSlots.map((sl) => (
                    <div
                      key={sl.id}
                      className="rounded-lg border border-[#E6DFD1] bg-white px-2.5 py-1.5 text-[11px]"
                    >
                      <p className="font-mono font-semibold text-[#183F32]">{sl.labelEn}</p>
                      <p className="text-[10px] text-[#65716B]">Cap: {sl.capacity} slot(s)</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#E6DFD1] pt-3">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-lg border border-[#E6DFD1] px-3 py-1.5 text-xs font-semibold text-[#414B47]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveSession('draft')}
                  className="rounded-lg border border-[#D8C7A2] bg-[#F7F5EF] px-3.5 py-1.5 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  onClick={() => setReviewStep(true)}
                  className="rounded-lg bg-[#183F32] px-4 py-1.5 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23]"
                >
                  Review & Publish →
                </button>
              </div>
            </div>
          ) : (
            /* Step 2: Review Session & Configure Consent-Aware Notifications */
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/60 p-4 text-xs space-y-2">
                  <p className="text-sm font-bold text-[#183F32]">{form.title}</p>
                  <p className="text-[#414B47]">
                    <strong>Cemetery:</strong> {form.cemeteryName} ({form.city})
                  </p>
                  <p className="text-[#414B47]">
                    <strong>Address:</strong> {form.cemeteryAddress}
                  </p>
                  <p className="text-[#414B47]">
                    <strong>Date & Time:</strong> {form.dateIso} · {form.startTime}–{form.endTime}
                  </p>
                  <p className="text-[#414B47]">
                    <strong>Booking Window:</strong> {form.bookingOpensAt} → {form.bookingClosesAt}
                  </p>
                  <p className="text-[#414B47]">
                    <strong>Capacity:</strong> {form.totalSlots} total slots across{' '}
                    {previewTimeSlots.length} intervals ({form.slotDurationMinutes} mins each)
                  </p>
                </div>

                {/* Consent-Aware Notification Configuration */}
                <div className="rounded-xl border border-[#D8C7A2] bg-white p-4 text-xs space-y-3">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-[#183F32]" />
                    <h4 className="font-bold text-[#183F32]">Notification Dispatch & Opt-In Guard</h4>
                  </div>

                  <div className="rounded-lg bg-[#EFE8D8]/70 px-3 py-2 text-[11px] text-[#183F32]">
                    <Lock className="mr-1 inline h-3 w-3" />
                    Users who disabled notifications or did not opt in are automatically excluded.
                    Duplicate announcements for already-notified customers are blocked.
                  </div>

                  <div>
                    <label className={ADMIN_LABEL_CLS}>Audience Eligibility</label>
                    <select
                      value={notifyConfig.audienceMode}
                      onChange={(e) =>
                        setNotifyConfig((p) => ({
                          ...p,
                          audienceMode: e.target.value as 'cemetery_eligible' | 'all_opted_in',
                        }))
                      }
                      className={ADMIN_INPUT_CLS}
                    >
                      <option value="cemetery_eligible">
                        Eligible Customers (Graves in {form.cemeteryName} / {form.city})
                      </option>
                      <option value="all_opted_in">All Registered Opted-In Customers</option>
                    </select>
                  </div>

                  <label className="flex items-start gap-2 rounded-lg border border-[#E6DFD1] p-2.5">
                    <input
                      type="checkbox"
                      checked={notifyConfig.sendPush}
                      onChange={(e) => setNotifyConfig((p) => ({ ...p, sendPush: e.target.checked }))}
                      className="mt-0.5 rounded border-[#D8C7A2] text-[#183F32]"
                    />
                    <span>
                      <span className="font-semibold text-[#1F2623]">
                        Send Firebase Push Notifications ({reviewPreviewStats.pushEligible} opted-in)
                      </span>
                      <span className="block text-[11px] text-[#65716B]">
                        {reviewPreviewStats.pushOptedOut} opted-out user(s) will be skipped ·{' '}
                        {reviewPreviewStats.alreadyNotified} duplicate(s) prevented
                      </span>
                    </span>
                  </label>

                  <div className="rounded-lg border border-[#E6DFD1] p-2.5 space-y-2">
                    <label className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        checked={notifyConfig.sendWhatsapp}
                        onChange={(e) =>
                          setNotifyConfig((p) => ({ ...p, sendWhatsapp: e.target.checked }))
                        }
                        className="mt-0.5 rounded border-[#D8C7A2] text-[#183F32]"
                      />
                      <span>
                        <span className="font-semibold text-[#1F2623]">
                          WhatsApp Channel (Separately Configurable ·{' '}
                          {reviewPreviewStats.whatsappEligible} consented)
                        </span>
                        <span className="block text-[11px] text-[#65716B]">
                          Requires explicit customer WhatsApp consent and an approved WhatsApp Business template.
                        </span>
                      </span>
                    </label>
                    {notifyConfig.sendWhatsapp ? (
                      <input
                        value={notifyConfig.whatsappTemplate}
                        onChange={(e) =>
                          setNotifyConfig((p) => ({ ...p, whatsappTemplate: e.target.value }))
                        }
                        placeholder="Approved WhatsApp template name"
                        className={ADMIN_INPUT_CLS}
                      />
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="flex justify-between gap-2 border-t border-[#E6DFD1] pt-3">
                <button
                  type="button"
                  onClick={() => setReviewStep(false)}
                  className="rounded-lg border border-[#E6DFD1] px-3 py-1.5 text-xs font-semibold text-[#414B47]"
                >
                  ← Back to Edit
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveSession('draft')}
                    className="rounded-lg border border-[#D8C7A2] bg-[#F7F5EF] px-3.5 py-1.5 text-xs font-semibold text-[#183F32]"
                  >
                    Save as Draft
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveSession('published')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#183F32] px-4 py-1.5 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {saving ? 'Publishing...' : 'Publish Session & Sync to Mobile App'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {/* Live Visiting Sessions Cards with Slot Management Panel */}
      {data.sessions.length === 0 ? (
        <AdminEmptyState
          title="No visiting sessions created yet"
          description="Create and publish your first cemetery visiting session to make time slots visible in the Customer Mobile App."
          action={
            <button
              type="button"
              onClick={openNewSession}
              className="rounded-lg bg-[#183F32] px-3.5 py-2 text-xs font-semibold text-[#F7F5EF]"
            >
              Create First Visiting Session
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {data.sessions.map((s) => {
            const { totalSlots, bookedSlots, availableSlots, capacityPct, activeBookings } =
              getSessionSlotMetrics(s);
            const pubState =
              s.publishStatus ||
              (s.status === 'closed' ? 'closed' : s.status === 'cancelled' ? 'cancelled' : 'published');

            return (
              <div
                key={s.id}
                className="overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6DFD1] p-5">
                  <div className="flex items-start gap-3.5">
                    {s.imageUrl ? (
                      <img
                        src={s.imageUrl}
                        alt={s.title || s.cemeteryName}
                        className="h-16 w-24 shrink-0 rounded-xl border border-[#E6DFD1] object-cover"
                      />
                    ) : null}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-[#65716B]">
                          {s.sessionCode || s.id.slice(0, 8)}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10.5px] font-semibold capitalize ${
                            pubState === 'published'
                              ? 'border-[#183F32]/25 bg-[#183F32] text-[#F7F5EF]'
                              : pubState === 'draft'
                                ? 'border-[#D8C7A2] bg-[#EFE8D8] text-[#183F32]'
                                : pubState === 'cancelled'
                                  ? 'border-rose-200 bg-rose-50 text-rose-800'
                                  : 'border-[#E6DFD1] bg-[#F7F5EF] text-[#65716B]'
                          }`}
                        >
                          {pubState}
                        </span>
                        <span className="text-[11px] text-[#65716B]">· {s.city}</span>
                      </div>
                      <h3 className="mt-1 text-base font-bold text-[#183F32]">
                        {s.title || s.cemeteryName}
                      </h3>
                      <p className="text-xs text-[#414B47]">
                        {s.cemeteryName} — {s.cemeteryAddress}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#65716B]">
                        <span className="inline-flex items-center gap-1 font-medium text-[#1F2623]">
                          <CalendarClock className="h-3.5 w-3.5 text-[#183F32]" />
                          {s.displayDateEn || s.dateIso} ({s.startTime}–{s.endTime})
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {s.slotDurationMinutes || 30} min slots
                        </span>
                        <span>
                          Window: {s.bookingOpensAt || '—'} → {s.bookingClosesAt || '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Slot Management 4-Metric Strip */}
                  <div className="grid grid-cols-4 gap-2.5 rounded-xl border border-[#E6DFD1] bg-[#F7F5EF] px-4 py-2.5 text-center">
                    <div>
                      <p className="text-lg font-bold text-[#1F2623] tabular-nums">{totalSlots}</p>
                      <p className="text-[10px] font-medium text-[#65716B]">Total slots</p>
                    </div>
                    <div>
                      <p className="text-lg font-bold text-[#B68D40] tabular-nums">{bookedSlots}</p>
                      <p className="text-[10px] font-medium text-[#65716B]">Booked slots</p>
                    </div>
                    <div>
                      <p className="text-lg font-bold text-[#183F32] tabular-nums">
                        {availableSlots}
                      </p>
                      <p className="text-[10px] font-medium text-[#65716B]">Available slots</p>
                    </div>
                    <div>
                      <p className="text-lg font-bold text-[#183F32] tabular-nums">{capacityPct}%</p>
                      <p className="text-[10px] font-medium text-[#65716B]">Capacity used</p>
                    </div>
                  </div>
                </div>

                {/* Capacity Bar & Slot Schedule Preview */}
                <div className="grid grid-cols-1 gap-4 p-5 lg:grid-cols-12">
                  <div className="space-y-3 lg:col-span-7">
                    <div>
                      <div className="mb-1 flex justify-between text-[11px] font-medium text-[#65716B]">
                        <span>Live Slot Utilization</span>
                        <span className="font-semibold text-[#183F32] tabular-nums">
                          {bookedSlots} / {totalSlots} booked ({capacityPct}%)
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[#EFE8D8]">
                        <div
                          className="h-full rounded-full bg-[#183F32] transition-all"
                          style={{ width: `${capacityPct}%` }}
                        />
                      </div>
                    </div>

                    {s.description ? (
                      <p className="text-xs text-[#414B47]">{s.description}</p>
                    ) : null}

                    {/* Notification Delivery Summary */}
                    {s.notificationSummary ? (
                      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/80 px-3 py-2 text-[11px] text-[#414B47]">
                        <span className="inline-flex items-center gap-1 font-semibold text-[#183F32]">
                          <Bell className="h-3.5 w-3.5" /> Last Announced:{' '}
                          {s.notificationSummary.lastSentAt}
                        </span>
                        <span>Push Sent: {s.notificationSummary.pushSent}</span>
                        <span>Opt-Out Skipped: {s.notificationSummary.pushSkippedOptOut}</span>
                        <span>Dupes Blocked: {s.notificationSummary.pushDuplicateSkipped}</span>
                        {s.notificationSummary.pushFailed > 0 ? (
                          <span className="font-semibold text-rose-700">
                            Failed: {s.notificationSummary.pushFailed}
                          </span>
                        ) : null}
                        {s.notificationSummary.whatsappSent > 0 ? (
                          <span className="inline-flex items-center gap-1 text-[#183F32]">
                            <MessageSquare className="h-3 w-3" /> WhatsApp:{' '}
                            {s.notificationSummary.whatsappSent}
                          </span>
                        ) : null}
                      </div>
                    ) : null}

                    {s.cancellationReason ? (
                      <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] text-rose-800">
                        <strong>Cancellation Reason:</strong> {s.cancellationReason}
                      </p>
                    ) : null}
                  </div>

                  {/* Slot Schedule Table (compact preview of first 4 slots) */}
                  <div className="rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/50 p-3 lg:col-span-5">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-[#65716B]">
                        Slot Schedule
                      </span>
                      <button
                        type="button"
                        onClick={() => setSlotsModalSession(s)}
                        className="text-[11px] font-semibold text-[#183F32] hover:underline"
                      >
                        View All {s.timeSlots.length} Slots →
                      </button>
                    </div>
                    <table className="w-full text-left text-[11px]">
                      <thead>
                        <tr className="border-b border-[#E6DFD1] text-[#65716B]">
                          <th className="py-1 font-semibold">Time</th>
                          <th className="py-1 font-semibold">Booked / Cap</th>
                          <th className="py-1 text-right font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6DFD1]/60">
                        {s.timeSlots.slice(0, 4).map((sl) => {
                          const isFull = sl.spotsLeft <= 0;
                          const isClosed = pubState === 'closed' || pubState === 'cancelled';
                          return (
                            <tr key={sl.id}>
                              <td className="py-1.5 font-mono font-medium text-[#1F2623]">
                                {sl.labelEn}
                              </td>
                              <td className="py-1.5 text-[#414B47] tabular-nums">
                                {sl.bookedCount} / {sl.capacity}
                              </td>
                              <td className="py-1.5 text-right">
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                    isClosed
                                      ? 'bg-stone-200 text-stone-700'
                                      : isFull
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-emerald-50 text-[#183F32]'
                                  }`}
                                >
                                  {isClosed ? pubState : isFull ? 'Booked' : 'Available'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6DFD1] bg-[#F7F5EF]/60 px-5 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {pubState === 'draft' ? (
                      <button
                        type="button"
                        onClick={() => setPublishNotifySession(s)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#183F32] px-3 py-1.5 text-[11px] font-semibold text-[#F7F5EF] hover:bg-[#112D23]"
                      >
                        <Send className="h-3 w-3" /> Publish & Notify
                      </button>
                    ) : pubState === 'published' ? (
                      <button
                        type="button"
                        onClick={() => setPublishNotifySession(s)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D8C7A2] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
                      >
                        <Bell className="h-3 w-3" /> Notify Eligible
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => openEditSession(s)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E6DFD1] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#1F2623] hover:border-[#183F32]"
                    >
                      <Edit3 className="h-3 w-3" /> Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setRescheduleSession(s);
                        setRescheduleForm({
                          dateIso: s.dateIso,
                          startTime: s.startTime.replace(/\s*(AM|PM)/i, '').trim() || '09:00',
                          endTime: s.endTime.replace(/\s*(AM|PM)/i, '').trim() || '13:00',
                          bookingOpensAt: s.bookingOpensAt,
                          bookingClosesAt: s.bookingClosesAt,
                          reason: '',
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E6DFD1] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#183F32] hover:border-[#183F32]"
                    >
                      <CalendarClock className="h-3 w-3" /> Reschedule
                    </button>

                    {pubState === 'published' ? (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleCloseBookings(s)}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                      >
                        <Lock className="h-3 w-3" /> Close Bookings
                      </button>
                    ) : null}

                    {pubState !== 'cancelled' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCancelSession(s);
                          setCancelReason('');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <XCircle className="h-3 w-3" /> Cancel Session
                      </button>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSlotsModalSession(s)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E6DFD1] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
                    >
                      <Eye className="h-3 w-3" /> Remaining Slots ({availableSlots})
                    </button>
                    <button
                      type="button"
                      onClick={() => setBookedCustomersSession(s)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E6DFD1] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
                    >
                      <Users className="h-3 w-3" /> Booked Customers ({activeBookings.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportSessionBookings(s)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#D8C7A2] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
                    >
                      <Download className="h-3 w-3" /> Export Bookings
                    </button>
                    {activeBookings.length === 0 ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteAdminSession(s.id, actor.uid, actor.email);
                          await onRefresh();
                          onToast('Visiting session removed.');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal 1: Publish & Consent-Aware Notification Dispatch */}
      {publishNotifySession ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/45 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E6DFD1] bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#183F32]">
                  Publish & Announce Visiting Session
                </h3>
                <p className="text-xs text-[#65716B]">
                  {publishNotifySession.title || publishNotifySession.cemeteryName} ·{' '}
                  {publishNotifySession.displayDateEn || publishNotifySession.dateIso}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPublishNotifySession(null)}
                className="text-[#65716B] hover:text-[#183F32]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {(() => {
              const stats = computeNotificationPreview(
                publishNotifySession.cemeteryName,
                publishNotifySession.city,
                notifyConfig.audienceMode,
                publishNotifySession.notifiedUserIds,
              );
              return (
                <div className="mt-4 space-y-3 text-xs">
                  <div>
                    <label className={ADMIN_LABEL_CLS}>Target Audience</label>
                    <select
                      value={notifyConfig.audienceMode}
                      onChange={(e) =>
                        setNotifyConfig((p) => ({
                          ...p,
                          audienceMode: e.target.value as 'cemetery_eligible' | 'all_opted_in',
                        }))
                      }
                      className={ADMIN_INPUT_CLS}
                    >
                      <option value="cemetery_eligible">
                        Cemetery / City Eligible Customers ({publishNotifySession.cemeteryName})
                      </option>
                      <option value="all_opted_in">All Registered Opted-In Customers</option>
                    </select>
                  </div>

                  <label className="flex items-start gap-2 rounded-xl border border-[#E6DFD1] p-3">
                    <input
                      type="checkbox"
                      checked={notifyConfig.sendPush}
                      onChange={(e) => setNotifyConfig((p) => ({ ...p, sendPush: e.target.checked }))}
                      className="mt-0.5"
                    />
                    <div>
                      <p className="font-semibold text-[#1F2623]">
                        Firebase Push Notification ({stats.pushEligible} eligible opted-in)
                      </p>
                      <p className="text-[11px] text-[#65716B]">
                        {stats.pushOptedOut} user(s) with notifications disabled will NOT be
                        notified · {stats.alreadyNotified} already notified (duplicate blocked).
                      </p>
                    </div>
                  </label>

                  <div className="rounded-xl border border-[#E6DFD1] p-3 space-y-2">
                    <label className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        checked={notifyConfig.sendWhatsapp}
                        onChange={(e) =>
                          setNotifyConfig((p) => ({ ...p, sendWhatsapp: e.target.checked }))
                        }
                        className="mt-0.5"
                      />
                      <div>
                        <p className="font-semibold text-[#1F2623]">
                          WhatsApp Channel ({stats.whatsappEligible} consented)
                        </p>
                        <p className="text-[11px] text-[#65716B]">
                          Dispatches only to users with explicit WhatsApp opt-in using an approved template.
                        </p>
                      </div>
                    </label>
                    {notifyConfig.sendWhatsapp ? (
                      <input
                        value={notifyConfig.whatsappTemplate}
                        onChange={(e) =>
                          setNotifyConfig((p) => ({ ...p, whatsappTemplate: e.target.value }))
                        }
                        className={ADMIN_INPUT_CLS}
                      />
                    ) : null}
                  </div>
                </div>
              );
            })()}

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPublishNotifySession(null)}
                className="rounded-lg border border-[#E6DFD1] px-3 py-1.5 text-xs font-semibold text-[#414B47]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handlePublishExistingSession}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#183F32] px-4 py-1.5 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {saving ? 'Dispatching...' : 'Confirm & Publish'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal 2: View Remaining Slots & Full Schedule */}
      {slotsModalSession ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/45 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E6DFD1] bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-2 border-b border-[#E6DFD1] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#183F32]">
                  Slot Schedule & Remaining Capacity — {slotsModalSession.title || slotsModalSession.cemeteryName}
                </h3>
                <p className="text-xs text-[#65716B]">
                  {slotsModalSession.displayDateEn || slotsModalSession.dateIso} ·{' '}
                  {slotsModalSession.startTime}–{slotsModalSession.endTime}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSlotsModalSession(null)}
                className="text-[#65716B] hover:text-[#183F32]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-[#E6DFD1]">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E6DFD1] bg-[#F7F5EF] text-[11px] font-semibold uppercase text-[#65716B]">
                    <th className="px-4 py-2.5">Time Slot</th>
                    <th className="px-4 py-2.5">Total Capacity</th>
                    <th className="px-4 py-2.5">Booked</th>
                    <th className="px-4 py-2.5">Remaining</th>
                    <th className="px-4 py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6DFD1]/70">
                  {slotsModalSession.timeSlots.map((sl) => (
                    <tr key={sl.id}>
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#1F2623]">
                        {sl.labelEn}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums">{sl.capacity}</td>
                      <td className="px-4 py-2.5 tabular-nums text-[#B68D40] font-semibold">
                        {sl.bookedCount}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-[#183F32] font-semibold">
                        {sl.spotsLeft}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            sl.spotsLeft <= 0
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-emerald-50 text-[#183F32]'
                          }`}
                        >
                          {sl.spotsLeft <= 0 ? 'Booked' : 'Available'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal 3: View Booked Customers */}
      {bookedCustomersSession ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/45 p-4">
          <div className="max-h-[85vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#E6DFD1] bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-2 border-b border-[#E6DFD1] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#183F32]">
                  Booked Customers — {bookedCustomersSession.title || bookedCustomersSession.cemeteryName}
                </h3>
                <p className="text-xs text-[#65716B]">
                  {bookedCustomersSession.displayDateEn || bookedCustomersSession.dateIso} ·{' '}
                  {bookedCustomersSession.cemeteryName}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleExportSessionBookings(bookedCustomersSession)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#183F32] px-3 py-1.5 text-xs font-semibold text-[#F7F5EF]"
                >
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => setBookedCustomersSession(null)}
                  className="text-[#65716B] hover:text-[#183F32]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {(() => {
              const list = bookingsBySessionId.get(bookedCustomersSession.id) || [];
              if (list.length === 0) {
                return (
                  <div className="mt-4">
                    <AdminEmptyState
                      title="No customers booked for this session yet"
                      description="Once customers book slots in this visiting session via the mobile app, their details will appear here."
                    />
                  </div>
                );
              }
              return (
                <div className="mt-4 overflow-x-auto rounded-xl border border-[#E6DFD1]">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E6DFD1] bg-[#F7F5EF] text-[11px] font-semibold uppercase text-[#65716B]">
                        <th className="px-3 py-2.5">Booking Ref</th>
                        <th className="px-3 py-2.5">Customer & Contact</th>
                        <th className="px-3 py-2.5">Grave / Deceased</th>
                        <th className="px-3 py-2.5">Time Slot</th>
                        <th className="px-3 py-2.5">Services</th>
                        <th className="px-3 py-2.5">Total</th>
                        <th className="px-3 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6DFD1]/70">
                      {list.map((b) => {
                        const u = userByUid.get(b.ownerId);
                        return (
                          <tr key={b.id}>
                            <td className="px-3 py-2.5 font-mono font-semibold text-[#183F32]">
                              {b.bookingRef}
                            </td>
                            <td className="px-3 py-2.5">
                              <p className="font-semibold text-[#1F2623]">
                                {u?.fullName || b.ownerId.slice(0, 10)}
                              </p>
                              <p className="text-[11px] text-[#65716B]">
                                {u ? `${u.countryCode} ${u.mobileNumber}` : '—'}
                              </p>
                            </td>
                            <td className="px-3 py-2.5">
                              <p className="font-medium text-[#1F2623]">{b.deceasedName}</p>
                              <p className="font-mono text-[10px] text-[#65716B]">{b.graveCode}</p>
                            </td>
                            <td className="px-3 py-2.5 font-mono">{b.timeSlot}</td>
                            <td className="px-3 py-2.5">{b.serviceNames.join(', ')}</td>
                            <td className="px-3 py-2.5 font-semibold tabular-nums">
                              {formatPkr(b.totalPkr)}
                            </td>
                            <td className="px-3 py-2.5 space-y-1">
                              <div>
                                <PaymentStatusBadge status={b.paymentStatus} />
                              </div>
                              <div>
                                <BookingStatusBadge status={b.status} />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        </div>
      ) : null}

      {/* Modal 4: Reschedule Session */}
      {rescheduleSession ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/45 p-4">
          <form
            onSubmit={handleConfirmReschedule}
            className="w-full max-w-md rounded-2xl border border-[#E6DFD1] bg-white p-5 shadow-xl"
          >
            <h3 className="text-sm font-bold text-[#183F32]">
              Reschedule Session — {rescheduleSession.title || rescheduleSession.cemeteryName}
            </h3>
            <p className="mt-0.5 text-xs text-[#65716B]">
              Booked customers will be notified automatically about the new visiting date and hours.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className={ADMIN_LABEL_CLS}>New Visiting Date</label>
                <input
                  required
                  type="date"
                  value={rescheduleForm.dateIso}
                  onChange={(e) => setRescheduleForm({ ...rescheduleForm, dateIso: e.target.value })}
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Start Time</label>
                <input
                  required
                  type="time"
                  value={rescheduleForm.startTime}
                  onChange={(e) => setRescheduleForm({ ...rescheduleForm, startTime: e.target.value })}
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>End Time</label>
                <input
                  required
                  type="time"
                  value={rescheduleForm.endTime}
                  onChange={(e) => setRescheduleForm({ ...rescheduleForm, endTime: e.target.value })}
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Booking Opens</label>
                <input
                  type="date"
                  value={rescheduleForm.bookingOpensAt}
                  onChange={(e) =>
                    setRescheduleForm({ ...rescheduleForm, bookingOpensAt: e.target.value })
                  }
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Booking Closes</label>
                <input
                  type="date"
                  value={rescheduleForm.bookingClosesAt}
                  onChange={(e) =>
                    setRescheduleForm({ ...rescheduleForm, bookingClosesAt: e.target.value })
                  }
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div className="col-span-2">
                <label className={ADMIN_LABEL_CLS}>Reschedule Reason</label>
                <textarea
                  rows={2}
                  value={rescheduleForm.reason}
                  onChange={(e) => setRescheduleForm({ ...rescheduleForm, reason: e.target.value })}
                  placeholder="e.g. Weather advisory or cemetery gate timings updated"
                  className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs focus:border-[#183F32] focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleSession(null)}
                className="rounded-lg border border-[#E6DFD1] px-3 py-1.5 text-xs font-semibold text-[#414B47]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#183F32] px-4 py-1.5 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23]"
              >
                {saving ? 'Saving...' : 'Confirm Reschedule'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal 5: Cancel Session */}
      {cancelSession ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/45 p-4">
          <form
            onSubmit={handleConfirmCancel}
            className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-5 shadow-xl"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <h3 className="text-sm font-bold text-rose-900">
                  Cancel Visiting Session?
                </h3>
                <p className="mt-0.5 text-xs text-[#65716B]">
                  {cancelSession.title || cancelSession.cemeteryName} ({cancelSession.displayDateEn})
                </p>
              </div>
            </div>
            <div className="mt-4">
              <label className={ADMIN_LABEL_CLS}>Cancellation Reason (Sent to Booked Customers)</label>
              <textarea
                required
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Explain why this session is being cancelled..."
                className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs focus:border-[#183F32] focus:outline-none"
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelSession(null)}
                className="rounded-lg border border-[#E6DFD1] px-3 py-1.5 text-xs font-semibold text-[#414B47]"
              >
                Keep Session
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-rose-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
              >
                {saving ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
};
