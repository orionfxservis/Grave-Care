import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  FileText,
  Landmark,
  Lock,
  MapPin,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  AdminDashboardSnapshot,
  deleteAdminCaretaker,
  deleteAdminCemetery,
  saveAdminCaretaker,
  saveAdminCemetery,
  updateAdminBooking,
  updateGraveVerification,
} from '../lib/adminFirestoreService';
import {
  AdminCaretaker,
  AdminCemetery,
  BookingRecord,
  BookingStatus,
  GraveRecord,
  VerificationStatus,
} from '../types/app';
import {
  ADMIN_INPUT_CLS,
  ADMIN_LABEL_CLS,
  AdminEmptyState,
  AdminPagination,
  BookingStatusBadge,
  formatPkr,
  GraveStatusBadge,
  PaymentStatusBadge,
} from './adminUi';

interface AdminActor {
  uid: string;
  email: string;
}

// -----------------------------------------------------------------------------
// Manage Bookings (Payment Status is strictly gateway-verified & read-only)
// -----------------------------------------------------------------------------
export const AdminBookingsSection: React.FC<{
  data: AdminDashboardSnapshot;
  actor: AdminActor;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}> = ({ data, actor, onRefresh, onToast }) => {
  const [editing, setEditing] = useState<BookingRecord | null>(null);
  const [status, setStatus] = useState<BookingStatus>('booking_confirmed');
  const [caretakerName, setCaretakerName] = useState('');
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 15;
  const paginatedBookings = useMemo(() => {
    const start = (page - 1) * pageSize;
    return data.bookings.slice(start, start + pageSize);
  }, [data.bookings, page]);

  const openManage = (b: BookingRecord) => {
    setEditing(b);
    setStatus(b.status);
    setCaretakerName(b.assignedCaretakerName || '');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const matchedCaretaker = data.caretakers.find(
        (c) => c.fullName.toLowerCase() === caretakerName.trim().toLowerCase(),
      );
      await updateAdminBooking({
        booking: editing,
        status,
        assignedCaretakerId: matchedCaretaker?.id || editing.assignedCaretakerId,
        assignedCaretakerName: caretakerName,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      await onRefresh();
      setEditing(null);
      onToast(`Booking ${editing.bookingRef} updated and customer notified.`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white">
        {data.bookings.length === 0 ? (
          <div className="p-6">
            <AdminEmptyState
              title="No bookings submitted yet"
              description="Bookings confirmed by customers in the mobile app will appear here for dispatch and status tracking."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E6DFD1] bg-[#F7F5EF] text-[11px] font-semibold uppercase text-[#65716B]">
                  <th className="px-4 py-3">Booking Ref</th>
                  <th className="px-4 py-3">Grave / Deceased</th>
                  <th className="px-4 py-3">Session &amp; Slot</th>
                  <th className="px-4 py-3">Services</th>
                  <th className="px-4 py-3">Caretaker</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFD1]/70">
                {paginatedBookings.map((b) => (
                  <tr key={b.id} className="hover:bg-[#F7F5EF]/70">
                    <td className="px-4 py-3 font-mono font-semibold text-[#183F32]">
                      {b.bookingRef}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#1F2623]">{b.deceasedName}</p>
                      <p className="text-[11px] text-[#65716B]">
                        {b.cemeteryName} ({b.graveCode})
                      </p>
                    </td>
                    <td className="px-4 py-3 text-[#414B47]">
                      <p>{b.sessionDate}</p>
                      <p className="text-[11px] text-[#65716B]">{b.timeSlot}</p>
                    </td>
                    <td className="px-4 py-3 text-[#414B47]">{b.serviceNames.join(', ')}</td>
                    <td className="px-4 py-3 text-[#414B47]">
                      {b.assignedCaretakerName || 'Unassigned'}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#1F2623] tabular-nums">
                      {formatPkr(b.totalPkr)}
                    </td>
                    <td className="px-4 py-3">
                      <PaymentStatusBadge status={b.paymentStatus} />
                    </td>
                    <td className="px-4 py-3">
                      <BookingStatusBadge status={b.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openManage(b)}
                        className="rounded-md border border-[#D8C7A2] px-2.5 py-1 text-[11px] font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <AdminPagination
          page={page}
          pageSize={pageSize}
          totalItems={data.bookings.length}
          onPageChange={setPage}
        />
      </div>

      {editing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/45 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md rounded-2xl border border-[#E6DFD1] bg-white p-5 shadow-xl"
          >
            <h3 className="text-sm font-bold text-[#183F32]">Update Booking {editing.bookingRef}</h3>
            <p className="mt-0.5 text-xs text-[#65716B]">
              {editing.deceasedName} · {editing.cemeteryName}
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className={ADMIN_LABEL_CLS}>Visit Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as BookingStatus)}
                  className={ADMIN_INPUT_CLS}
                >
                  <option value="booking_confirmed">Booking Confirmed</option>
                  <option value="caretaker_assigned">Caretaker Assigned</option>
                  <option value="reminder_sent">Reminder Sent</option>
                  <option value="visit_started">Visit Started</option>
                  <option value="service_in_progress">Service In Progress</option>
                  <option value="service_completed">Service Completed</option>
                  <option value="photos_uploaded">Photos Uploaded</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div className="rounded-xl border border-[#E6DFD1] bg-[#F7F5EF] p-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-[#65716B]">
                    <Lock className="h-3 w-3" /> Payment Status (Gateway Locked)
                  </span>
                  <PaymentStatusBadge status={editing.paymentStatus} />
                </div>
                <p className="mt-1 text-[11px] text-[#65716B]">
                  Unverified payments cannot be manually marked paid here. Manage authorized refunds in{' '}
                  <span className="font-semibold text-[#183F32]">Manage Payments</span>.
                </p>
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Assigned Caretaker</label>
                <input
                  value={caretakerName}
                  onChange={(e) => setCaretakerName(e.target.value)}
                  className={ADMIN_INPUT_CLS}
                  list="admin-caretakers-list"
                  placeholder="Select or type verified caretaker"
                />
                <datalist id="admin-caretakers-list">
                  {data.caretakers
                    .filter((c) => c.active)
                    .map((c) => (
                      <option key={c.id} value={c.fullName} />
                    ))}
                </datalist>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-[#E6DFD1] px-3 py-1.5 text-xs font-semibold text-[#414B47]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#183F32] px-4 py-1.5 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
              >
                {saving ? 'Updating...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
};

// -----------------------------------------------------------------------------
// Grave Verification (Strictly Separate from Customer Account Approval)
// -----------------------------------------------------------------------------
export const AdminGraveVerificationSection: React.FC<{
  data: AdminDashboardSnapshot;
  actor: AdminActor;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}> = ({ data, actor, onRefresh, onToast }) => {
  const [reviewing, setReviewing] = useState<GraveRecord | null>(null);
  const [newStatus, setNewStatus] = useState<VerificationStatus>('verified');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const userLookup = new Map(data.users.map((u) => [u.uid, u]));

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewing) return;
    setSaving(true);
    try {
      await updateGraveVerification({
        grave: reviewing,
        newStatus,
        reviewNote: note,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      await onRefresh();
      setReviewing(null);
      setNote('');
      onToast(`Grave ${reviewing.graveCode} updated to "${newStatus.replace(/_/g, ' ')}".`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-950">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#183F32]" />
        <p>
          <span className="font-semibold">Independent Verification Queue:</span> Verifying a grave
          enables visiting session bookings for that grave only. Customer account approvals remain
          managed separately under <span className="font-semibold">Manage Users</span>.
        </p>
      </div>

      {data.graves.length === 0 ? (
        <AdminEmptyState
          title="No grave registrations submitted yet"
          description="Graves registered via the 5-step mobile wizard will appear here with their uploaded certificates."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E6DFD1] bg-[#F7F5EF] text-[11px] font-semibold uppercase text-[#65716B]">
                  <th className="px-4 py-3">Grave ID</th>
                  <th className="px-4 py-3">Deceased Person</th>
                  <th className="px-4 py-3">Cemetery &amp; Plot</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Documents</th>
                  <th className="px-4 py-3">Verification Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFD1]/70">
                {data.graves.map((g) => {
                  const owner = userLookup.get(g.ownerId);
                  return (
                    <tr key={g.id} className="hover:bg-[#F7F5EF]/70">
                      <td className="px-4 py-3 font-mono font-semibold text-[#183F32]">
                        {g.graveCode}
                        <p className="text-[10px] font-normal text-[#65716B]">{g.registrationRef}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#1F2623]">{g.deceasedFullName}</p>
                        <p className="text-[11px] text-[#65716B]">
                          S/O or D/O {g.fatherOrSpouseName} · DOD {g.dateOfDeath}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#1F2623]">{g.cemeteryName}</p>
                        <p className="text-[11px] text-[#65716B]">
                          {g.city} · Grave #{g.graveNumber}
                          {g.block ? ` · Block ${g.block}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[#414B47]">
                        {owner ? owner.fullName : g.ownerId.slice(0, 10)}
                        <p className="text-[11px] text-[#65716B]">{g.relationship}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 rounded bg-[#EFE8D8] px-2 py-0.5 text-[11px] font-medium text-[#183F32]">
                          <FileText className="h-3 w-3" /> {g.documents.length} file(s)
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <GraveStatusBadge status={g.verificationStatus} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setReviewing(g);
                            setNewStatus(g.verificationStatus === 'verified' ? 'verified' : 'verified');
                            setNote(g.reviewNote || '');
                          }}
                          className="rounded-md bg-[#183F32] px-3 py-1 text-[11px] font-semibold text-[#F7F5EF] hover:bg-[#112D23]"
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {reviewing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/45 p-4">
          <form
            onSubmit={handleReviewSubmit}
            className="w-full max-w-lg rounded-2xl border border-[#E6DFD1] bg-white p-5 shadow-xl"
          >
            <h3 className="text-sm font-bold text-[#183F32]">
              Verify Grave Record — {reviewing.graveCode}
            </h3>
            <p className="mt-0.5 text-xs text-[#65716B]">
              {reviewing.deceasedFullName} · {reviewing.cemeteryName}, {reviewing.city}
            </p>
            <div className="mt-3 rounded-xl bg-[#F7F5EF] p-3 text-xs text-[#414B47]">
              <p className="font-semibold text-[#183F32]">
                Attached Documents ({reviewing.documents.length})
              </p>
              {reviewing.documents.length === 0 ? (
                <p className="mt-1 text-[#65716B]">
                  No certificates indexed under grave_certificates yet.
                </p>
              ) : (
                <ul className="mt-1.5 space-y-1">
                  {reviewing.documents.map((docItem) => (
                    <li key={docItem.id} className="flex justify-between">
                      <span>{docItem.fileName}</span>
                      <span className="text-[#65716B]">{docItem.docType.replace(/_/g, ' ')}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className={ADMIN_LABEL_CLS}>Verification Decision</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as VerificationStatus)}
                  className={ADMIN_INPUT_CLS}
                >
                  <option value="verified">Verified (Enable Bookings)</option>
                  <option value="under_review">Under Review</option>
                  <option value="additional_documents_required">Additional Documents Required</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Verification Note (Sent to Customer)</label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional verification note or reason..."
                  className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs focus:border-[#183F32] focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewing(null)}
                className="rounded-lg border border-[#E6DFD1] px-3 py-1.5 text-xs font-semibold text-[#414B47]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#183F32] px-4 py-1.5 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : 'Save Verification Status'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
};

// -----------------------------------------------------------------------------
// Module 9: Manage Cemeteries (City, Sections/Blocks, Address, GPS, Edit, Active)
// -----------------------------------------------------------------------------
export const AdminCemeteriesSection: React.FC<{
  data: AdminDashboardSnapshot;
  actor: AdminActor;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}> = ({ data, actor, onRefresh, onToast }) => {
  const [editing, setEditing] = useState<AdminCemetery | null>(null);
  const [name, setName] = useState('');
  const [city, setCity] = useState('Karachi');
  const [address, setAddress] = useState('');
  const [sectionsText, setSectionsText] = useState('');
  const [gpsLocation, setGpsLocation] = useState('');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setEditing(null);
    setName('');
    setCity('Karachi');
    setAddress('');
    setSectionsText('');
    setGpsLocation('');
    setActive(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveAdminCemetery({
        id: editing?.id,
        name,
        city,
        address,
        sections: sectionsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        gpsLocation,
        active,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      resetForm();
      await onRefresh();
      onToast(
        editing
          ? 'Cemetery updated and synced to mobile app.'
          : 'Cemetery added to directory and synced to mobile app.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-[#E6DFD1] bg-white p-5 lg:col-span-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#183F32]">
            <Landmark className="h-4 w-4 text-[#183F32]" />
            {editing ? 'Edit Cemetery' : 'Add Cemetery'}
          </h3>
          {editing ? (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-[#65716B] hover:text-[#183F32]"
            >
              Cancel
            </button>
          ) : null}
        </div>
        <div className="mt-4 space-y-3">
          <div>
            <label className={ADMIN_LABEL_CLS}>Cemetery Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Wadi-e-Hussain Cemetery"
              className={ADMIN_INPUT_CLS}
            />
          </div>
          <div>
            <label className={ADMIN_LABEL_CLS}>City</label>
            <input
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className={ADMIN_INPUT_CLS}
            />
          </div>
          <div>
            <label className={ADMIN_LABEL_CLS}>Full Address</label>
            <textarea
              required
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Sector, highway, or block address..."
              className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs focus:border-[#183F32] focus:outline-none"
            />
          </div>
          <div>
            <label className={ADMIN_LABEL_CLS}>Sections / Blocks (comma-separated)</label>
            <input
              value={sectionsText}
              onChange={(e) => setSectionsText(e.target.value)}
              placeholder="e.g. Block A, Block B, VIP Sector, Phase 2"
              className={ADMIN_INPUT_CLS}
            />
          </div>
          <div>
            <label className={ADMIN_LABEL_CLS}>GPS / Map Coordinates (Optional)</label>
            <input
              value={gpsLocation}
              onChange={(e) => setGpsLocation(e.target.value)}
              placeholder="e.g. 24.9912, 67.1489"
              className={ADMIN_INPUT_CLS}
            />
          </div>
          <label className="flex items-center gap-2 rounded-lg bg-[#F7F5EF] px-3 py-2 text-xs text-[#1F2623]">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="rounded border-[#D8C7A2] text-[#183F32]"
            />
            <span>Active in Customer Mobile App</span>
          </label>
          <button
            type="submit"
            disabled={saving}
            className="h-9 w-full rounded-lg bg-[#183F32] text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
          >
            {saving ? 'Saving...' : editing ? 'Update Cemetery' : 'Add Cemetery'}
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5 lg:col-span-8">
        <h3 className="mb-3 text-sm font-bold text-[#183F32]">
          Cemetery Directory ({data.cemeteries.length})
        </h3>
        {data.cemeteries.length === 0 ? (
          <AdminEmptyState
            title="No cemeteries added in Firestore"
            description="Add Karachi or other Pakistani cemeteries with sections and locations here to populate the mobile registration selector."
          />
        ) : (
          <div className="divide-y divide-[#E6DFD1]/70">
            {data.cemeteries.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-[#1F2623]">{c.name}</p>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                        c.active
                          ? 'border-emerald-200 bg-emerald-50 text-[#183F32]'
                          : 'border-[#E6DFD1] bg-stone-100 text-stone-600'
                      }`}
                    >
                      {c.active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#65716B]">
                    {c.city} · {c.address}
                  </p>
                  {c.sections && c.sections.length > 0 ? (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {c.sections.map((sec) => (
                        <span
                          key={sec}
                          className="rounded bg-[#EFE8D8] px-1.5 py-0.5 text-[10px] font-medium text-[#183F32]"
                        >
                          {sec}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {c.gpsLocation ? (
                    <p className="mt-1 flex items-center gap-1 font-mono text-[10px] text-[#65716B]">
                      <MapPin className="h-3 w-3 text-[#183F32]" /> {c.gpsLocation}
                    </p>
                  ) : null}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(c);
                      setName(c.name);
                      setCity(c.city);
                      setAddress(c.address);
                      setSectionsText((c.sections || []).join(', '));
                      setGpsLocation(c.gpsLocation || '');
                      setActive(c.active);
                    }}
                    className="rounded-md border border-[#E6DFD1] p-1.5 text-[#414B47] hover:text-[#183F32]"
                    title="Edit Cemetery"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await saveAdminCemetery({
                        id: c.id,
                        name: c.name,
                        city: c.city,
                        address: c.address,
                        sections: c.sections,
                        gpsLocation: c.gpsLocation,
                        active: !c.active,
                        adminUid: actor.uid,
                        adminEmail: actor.email,
                      });
                      await onRefresh();
                      onToast(c.active ? `Deactivated ${c.name}.` : `Activated ${c.name}.`);
                    }}
                    className="rounded-md border border-[#D8C7A2] bg-[#F7F5EF] px-2 py-1 text-[11px] font-semibold text-[#183F32]"
                  >
                    {c.active ? 'Deactivate' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteAdminCemetery(c.id, actor.uid, actor.email);
                      await onRefresh();
                      onToast(`Deleted ${c.name}.`);
                    }}
                    className="rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// -----------------------------------------------------------------------------
// Module 9: Manage Caretakers (Verification, Assignments, Phone, Edit, Active)
// -----------------------------------------------------------------------------
export const AdminCaretakersSection: React.FC<{
  data: AdminDashboardSnapshot;
  actor: AdminActor;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}> = ({ data, actor, onRefresh, onToast }) => {
  const [editing, setEditing] = useState<AdminCaretaker | null>(null);
  const [caretakerCode, setCaretakerCode] = useState(`CT-KHI-0${data.caretakers.length + 1}`);
  const [fullName, setFullName] = useState('');
  const [city, setCity] = useState('Karachi');
  const [phone, setPhone] = useState('');
  const [verificationStatus, setVerificationStatus] =
    useState<'verified' | 'pending' | 'suspended'>('verified');
  const [zones, setZones] = useState('Wadi-e-Hussain Cemetery');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const assignedCountByCaretaker = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of data.bookings) {
      const key = (b.assignedCaretakerName || '').toLowerCase();
      if (!key) continue;
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  }, [data.bookings]);

  const resetForm = () => {
    setEditing(null);
    setCaretakerCode(`CT-KHI-0${data.caretakers.length + 1}`);
    setFullName('');
    setCity('Karachi');
    setPhone('');
    setVerificationStatus('verified');
    setZones('Wadi-e-Hussain Cemetery');
    setActive(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveAdminCaretaker({
        id: editing?.id,
        caretakerCode,
        fullName,
        city,
        phone,
        verificationStatus,
        assignedCemeteries: zones
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        active,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      resetForm();
      await onRefresh();
      onToast(editing ? 'Caretaker profile updated.' : 'Verified caretaker profile saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-[#E6DFD1] bg-white p-5 lg:col-span-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#183F32]">
            <UserCheck className="h-4 w-4 text-[#183F32]" />
            {editing ? 'Edit Caretaker' : 'Add Caretaker'}
          </h3>
          {editing ? (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-[#65716B] hover:text-[#183F32]"
            >
              Cancel
            </button>
          ) : null}
        </div>
        <div className="mt-4 space-y-3">
          <div>
            <label className={ADMIN_LABEL_CLS}>Caretaker Code</label>
            <input
              required
              value={caretakerCode}
              onChange={(e) => setCaretakerCode(e.target.value)}
              className={ADMIN_INPUT_CLS}
            />
          </div>
          <div>
            <label className={ADMIN_LABEL_CLS}>Full Name</label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Muhammad Tariq Siddiqui"
              className={ADMIN_INPUT_CLS}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={ADMIN_LABEL_CLS}>City</label>
              <input
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className={ADMIN_INPUT_CLS}
              />
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Contact Phone</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+92 300 …"
                className={ADMIN_INPUT_CLS}
              />
            </div>
          </div>
          <div>
            <label className={ADMIN_LABEL_CLS}>Verification Status</label>
            <select
              value={verificationStatus}
              onChange={(e) =>
                setVerificationStatus(e.target.value as 'verified' | 'pending' | 'suspended')
              }
              className={ADMIN_INPUT_CLS}
            >
              <option value="verified">Verified</option>
              <option value="pending">Pending Background Check</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>
          <div>
            <label className={ADMIN_LABEL_CLS}>Assigned Cemeteries (comma-separated)</label>
            <input
              value={zones}
              onChange={(e) => setZones(e.target.value)}
              className={ADMIN_INPUT_CLS}
            />
          </div>
          <label className="flex items-center gap-2 rounded-lg bg-[#F7F5EF] px-3 py-2 text-xs text-[#1F2623]">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="rounded border-[#D8C7A2] text-[#183F32]"
            />
            <span>Active for Booking Assignments</span>
          </label>
          <button
            type="submit"
            disabled={saving}
            className="h-9 w-full rounded-lg bg-[#183F32] text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
          >
            {saving ? 'Saving...' : editing ? 'Update Caretaker' : 'Save Caretaker'}
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5 lg:col-span-8">
        <h3 className="mb-3 text-sm font-bold text-[#183F32]">
          Caretaker Roster &amp; Verification ({data.caretakers.length})
        </h3>
        {data.caretakers.length === 0 ? (
          <AdminEmptyState
            title="No caretakers added yet"
            description="Add local verified caretakers so administrators can assign them to customer bookings and track workload."
          />
        ) : (
          <div className="divide-y divide-[#E6DFD1]/70">
            {data.caretakers.map((ct) => {
              const assignedJobs = assignedCountByCaretaker.get(ct.fullName.toLowerCase()) || 0;
              const vStatus = ct.verificationStatus || 'verified';
              return (
                <div key={ct.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-[#1F2623]">
                        {ct.fullName}{' '}
                        <span className="font-mono text-[11px] font-normal text-[#65716B]">
                          ({ct.caretakerCode})
                        </span>
                      </p>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold capitalize ${
                          vStatus === 'verified'
                            ? 'border-emerald-200 bg-emerald-50 text-[#183F32]'
                            : vStatus === 'suspended'
                              ? 'border-rose-200 bg-rose-50 text-rose-700'
                              : 'border-amber-200 bg-amber-50 text-amber-800'
                        }`}
                      >
                        {vStatus}
                      </span>
                      <span className="rounded bg-[#EFE8D8] px-2 py-0.5 text-[10px] font-semibold text-[#183F32] tabular-nums">
                        {assignedJobs} booking(s)
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#65716B]">
                      {ct.city}
                      {ct.phone ? ` · ${ct.phone}` : ''}
                      {ct.assignedCemeteries?.length ? ` · ${ct.assignedCemeteries.join(', ')}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(ct);
                        setCaretakerCode(ct.caretakerCode);
                        setFullName(ct.fullName);
                        setCity(ct.city);
                        setPhone(ct.phone || '');
                        setVerificationStatus(ct.verificationStatus || 'verified');
                        setZones((ct.assignedCemeteries || []).join(', '));
                        setActive(ct.active);
                      }}
                      className="rounded-md border border-[#E6DFD1] p-1.5 text-[#414B47] hover:text-[#183F32]"
                      title="Edit Caretaker"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await saveAdminCaretaker({
                          id: ct.id,
                          caretakerCode: ct.caretakerCode,
                          fullName: ct.fullName,
                          city: ct.city,
                          phone: ct.phone,
                          verificationStatus: ct.verificationStatus,
                          assignedCemeteries: ct.assignedCemeteries || [],
                          active: !ct.active,
                          adminUid: actor.uid,
                          adminEmail: actor.email,
                        });
                        await onRefresh();
                        onToast(ct.active ? `Deactivated ${ct.fullName}.` : `Activated ${ct.fullName}.`);
                      }}
                      className="rounded-md border border-[#D8C7A2] bg-[#F7F5EF] px-2 py-1 text-[11px] font-semibold text-[#183F32]"
                    >
                      {ct.active ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteAdminCaretaker(ct.id, actor.uid, actor.email);
                        await onRefresh();
                        onToast(`Removed caretaker ${ct.fullName}.`);
                      }}
                      className="rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
