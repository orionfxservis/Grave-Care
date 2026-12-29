import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CreditCard,
  Download,
  Eye,
  FileText,
  History,
  Lock,
  RotateCcw,
  Search,
  ShieldCheck,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  AdminDashboardSnapshot,
  computeFinancialSummary,
  getMonthKeyFromMs,
  processAuthorizedPaymentRefund,
} from '../lib/adminFirestoreService';
import { downloadInvoicePdf } from '../lib/apiClient';
import { AdminPaymentRecord, BookingRecord } from '../types/app';
import {
  ADMIN_INPUT_CLS,
  ADMIN_LABEL_CLS,
  AdminEmptyState,
  AdminPagination,
  BookingStatusBadge,
  exportRowsToCsv,
  formatPkr,
  PaymentStatusBadge,
} from './adminUi';

interface AdminActor {
  uid: string;
  email: string;
}

type PaymentsTab = 'all' | 'refunds' | 'monthly';

export const AdminPaymentsSection: React.FC<{
  data: AdminDashboardSnapshot;
  actor: AdminActor;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}> = ({ data, actor, onRefresh, onToast }) => {
  const [activeTab, setActiveTab] = useState<PaymentsTab>('all');

  // Search & filters
  const [searchTx, setSearchTx] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [customerFilter, setCustomerFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  // Modals
  const [bookingModal, setBookingModal] = useState<{
    payment: AdminPaymentRecord;
    booking?: BookingRecord;
  } | null>(null);
  const [invoiceModal, setInvoiceModal] = useState<{
    payment: AdminPaymentRecord;
    booking?: BookingRecord;
  } | null>(null);
  const [refundTarget, setRefundTarget] = useState<AdminPaymentRecord | null>(null);
  const [refundAmount, setRefundAmount] = useState<number>(0);
  const [refundReason, setRefundReason] = useState<string>('');
  const [refundBusy, setRefundBusy] = useState(false);
  const [refundError, setRefundError] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);

  const userById = useMemo(() => new Map(data.users.map((u) => [u.uid, u])), [data.users]);
  const bookingById = useMemo(() => {
    const map = new Map<string, BookingRecord>();
    for (const b of data.bookings) {
      map.set(b.id, b);
      if (b.bookingRef) map.set(b.bookingRef, b);
    }
    return map;
  }, [data.bookings]);

  const resolveCustomerName = (p: AdminPaymentRecord): string => {
    if (p.customerName) return p.customerName;
    const u = userById.get(p.ownerId);
    return u ? u.fullName : p.ownerId ? `${p.ownerId.slice(0, 10)}…` : '—';
  };

  const resolveBooking = (p: AdminPaymentRecord): BookingRecord | undefined => {
    return bookingById.get(p.bookingId) || (p.bookingRef ? bookingById.get(p.bookingRef) : undefined);
  };

  const resolveGraveCode = (p: AdminPaymentRecord): string => {
    if (p.graveCode) return p.graveCode;
    const b = resolveBooking(p);
    return b?.graveCode || '—';
  };

  const financialSummary = useMemo(
    () => computeFinancialSummary(data.payments, data.expenses),
    [data.payments, data.expenses],
  );

  // Unique customers present in payments or user list for filter dropdown
  const customerOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of data.users) {
      map.set(u.uid, u.fullName);
    }
    for (const p of data.payments) {
      if (p.ownerId && !map.has(p.ownerId)) {
        map.set(p.ownerId, p.customerName || p.ownerId.slice(0, 12));
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [data.users, data.payments]);

  const filteredPayments = useMemo(() => {
    const q = searchTx.trim().toLowerCase();
    const fromMs = dateFrom ? Date.parse(`${dateFrom}T00:00:00`) : null;
    const toMs = dateTo ? Date.parse(`${dateTo}T23:59:59`) : null;

    return data.payments.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (customerFilter !== 'all' && p.ownerId !== customerFilter) return false;
      if (fromMs && !Number.isNaN(fromMs) && p.createdAtMs && p.createdAtMs < fromMs) return false;
      if (toMs && !Number.isNaN(toMs) && p.createdAtMs && p.createdAtMs > toMs) return false;
      if (q) {
        const cust = resolveCustomerName(p).toLowerCase();
        const grave = resolveGraveCode(p).toLowerCase();
        const hay = `${p.paymentCode} ${p.transactionRef} ${p.bookingRef || p.bookingId} ${grave} ${cust}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.payments, searchTx, statusFilter, customerFilter, dateFrom, dateTo, userById, bookingById]);

  const paginatedPayments = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredPayments.slice(start, start + pageSize);
  }, [filteredPayments, page]);

  // Refund history flat list (every refund entry across all payments)
  const refundHistoryRows = useMemo(() => {
    const rows: {
      payment: AdminPaymentRecord;
      refundRef: string;
      amountPkr: number;
      reason: string;
      processedBy: string;
      processedAt: string;
      gatewayStatus: string;
    }[] = [];

    for (const p of data.payments) {
      if (p.refundHistory && p.refundHistory.length > 0) {
        for (const entry of p.refundHistory) {
          rows.push({
            payment: p,
            refundRef: entry.refundRef,
            amountPkr: entry.amountPkr,
            reason: entry.reason,
            processedBy: entry.processedBy,
            processedAt: entry.processedAt,
            gatewayStatus: entry.gatewayStatus,
          });
        }
      } else if (p.status === 'refunded' || p.status === 'partially_refunded') {
        rows.push({
          payment: p,
          refundRef: p.refundRef || `RFD-${p.transactionRef}`,
          amountPkr: p.refundAmountPkr ?? p.amountPkr,
          reason: p.refundReason || 'Gateway refund recorded',
          processedBy: 'Authorized Gateway',
          processedAt: p.refundedAt || p.createdAt,
          gatewayStatus: p.status,
        });
      }
    }
    return rows;
  }, [data.payments]);

  // Monthly Revenue breakdown strictly from Firestore payments (never counts pending/failed)
  const monthlyRevenueRows = useMemo(() => {
    const monthKeys = new Set<string>();
    const now = new Date();
    for (let i = 0; i < 6; i += 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      monthKeys.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    }
    for (const p of data.payments) {
      const mk = getMonthKeyFromMs(p.createdAtMs);
      if (mk) monthKeys.add(mk);
    }

    return Array.from(monthKeys)
      .sort((a, b) => b.localeCompare(a))
      .map((mk) => {
        const [yr, mo] = mk.split('-').map(Number);
        const label = new Date(yr, (mo || 1) - 1, 1).toLocaleDateString('en-GB', {
          month: 'long',
          year: 'numeric',
        });
        const sum = computeFinancialSummary(data.payments, [], mk);
        return {
          monthKey: mk,
          label,
          grossCollectionsPkr: sum.grossCollectionsPkr,
          refundsTotalPkr: sum.refundsTotalPkr,
          netRevenuePkr: sum.netRevenuePkr,
          successfulCount: sum.successfulPaymentsCount,
          refundedCount: sum.refundedPaymentsCount,
          pendingExcludedPkr: sum.pendingPaymentsPkr,
          pendingCount: sum.pendingPaymentsCount,
        };
      });
  }, [data.payments]);

  const openRefundModal = (p: AdminPaymentRecord) => {
    const alreadyRefunded = p.refundAmountPkr || 0;
    const maxRefundable = Math.max(0, p.amountPkr - alreadyRefunded);
    setRefundTarget(p);
    setRefundAmount(maxRefundable);
    setRefundReason('');
    setRefundError('');
  };

  const handleConfirmGatewayRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    setRefundError('');
    setRefundBusy(true);
    try {
      const entry = await processAuthorizedPaymentRefund({
        payment: refundTarget,
        refundAmountPkr: Number(refundAmount),
        reason: refundReason,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      await onRefresh();
      setRefundTarget(null);
      onToast(`Authorized gateway refund ${entry.refundRef} processed (${formatPkr(entry.amountPkr)}).`);
    } catch (err) {
      setRefundError(err instanceof Error ? err.message : 'Unable to process gateway refund.');
    } finally {
      setRefundBusy(false);
    }
  };

  const handleExportPaymentsCsv = () => {
    exportRowsToCsv(
      'grave-care-payments.csv',
      [
        'Payment ID',
        'Transaction ID',
        'Customer',
        'Booking ID',
        'Grave ID',
        'Payment Date',
        'Payment Method',
        'Amount (PKR)',
        'Currency',
        'Status',
        'Refunded (PKR)',
        'Refund Ref',
      ],
      filteredPayments.map((p) => [
        p.paymentCode,
        p.transactionRef,
        resolveCustomerName(p),
        p.bookingRef || p.bookingId,
        resolveGraveCode(p),
        p.createdAt,
        p.method || 'Card / Gateway',
        p.amountPkr,
        p.currency,
        p.status,
        p.refundAmountPkr || 0,
        p.refundRef || '',
      ]),
    );
  };

  const handleExportMonthlyRevenueCsv = () => {
    exportRowsToCsv(
      'grave-care-monthly-revenue.csv',
      [
        'Month',
        'Gross Collections (PKR)',
        'Refunds (PKR)',
        'Net Revenue (PKR)',
        'Successful Txns',
        'Refunded Txns',
        'Pending Excluded (PKR)',
      ],
      monthlyRevenueRows.map((r) => [
        r.label,
        r.grossCollectionsPkr,
        r.refundsTotalPkr,
        r.netRevenuePkr,
        r.successfulCount,
        r.refundedCount,
        r.pendingExcludedPkr,
      ]),
    );
  };

  const handleDownloadInvoice = async (payment: AdminPaymentRecord, booking?: BookingRecord) => {
    setPdfBusy(true);
    try {
      const customer = userById.get(payment.ownerId);
      const items =
        booking?.serviceSnapshots && booking.serviceSnapshots.length > 0
          ? booking.serviceSnapshots.map((sn) => ({
              name: `${sn.titleEn} (v${sn.version})`,
              pricePkr: sn.pricePkr + (sn.additionalChargePkr || 0),
            }))
          : booking?.serviceNames?.length
            ? booking.serviceNames.map((n) => ({
                name: n,
                pricePkr: Math.round(payment.amountPkr / booking.serviceNames.length),
              }))
            : [{ name: 'Grave Care Service Booking', pricePkr: payment.amountPkr }];

      await downloadInvoicePdf(
        actor.uid || 'admin',
        {
          invoiceNumber: payment.invoiceNumber || `INV-${payment.bookingRef || payment.paymentCode}`,
          bookingRef: payment.bookingRef || payment.bookingId,
          graveCode: resolveGraveCode(payment),
          customerName: resolveCustomerName(payment),
          customerEmail: customer?.email || 'customer@gravecare.pk',
          countryOfResidence: customer?.countryOfResidence || 'Pakistan',
          deceasedName: booking?.deceasedName || 'Registered Grave',
          cemeteryName: booking?.cemeteryName || 'Karachi Cemetery',
          cemeteryAddress: booking?.cemeteryAddress || 'Karachi, Pakistan',
          city: booking?.city || 'Karachi',
          sessionDate: booking?.sessionDate || payment.createdAt,
          timeSlot: booking?.timeSlot || 'Scheduled Visit',
          items,
          subtotalPkr: booking?.subtotalPkr ?? payment.amountPkr,
          additionalChargesPkr: booking?.additionalChargesPkr ?? 0,
          additionalChargesLabel: booking?.additionalChargesLabel || 'Additional Charges',
          taxPkr: booking?.taxPkr ?? 0,
          discountPkr: booking?.discountPkr ?? 0,
          totalPkr: payment.amountPkr,
          currency: payment.currency,
          transactionRef: payment.transactionRef,
          paymentDate: payment.createdAt,
          paymentStatus: payment.status.replace(/_/g, ' '),
          paymentMethodLabel: payment.method || 'Card / Gateway',
          isSimulated: false,
        },
        `GraveCare-Invoice-${payment.bookingRef || payment.paymentCode}.pdf`,
      );
      onToast('Invoice PDF downloaded.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to download invoice PDF.');
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Security Rule Enforcement Banner */}
      <div className="flex flex-wrap items-start gap-3 rounded-2xl border border-[#D8C7A2] bg-[#EFE8D8]/65 px-4 py-3 text-xs text-[#183F32]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#183F32]" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            Payment Integrity & Gateway Verification Policy Active
          </p>
          <p className="mt-0.5 text-[#414B47]">
            Administrators can inspect all verified payment records, invoices, and refund trails, but{' '}
            <span className="font-semibold text-[#183F32]">
              unverified or pending gateway transactions cannot be manually marked as successfully paid
            </span>
            . All refunds execute strictly through the authorized gateway refund workflow with immutable audit logging.
          </p>
        </div>
      </div>

      {/* Live Financial KPI Strip (Zero Hardcoded Sample Figures) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#65716B]">
            Gross Collections
          </p>
          <p className="mt-1 text-2xl font-bold text-[#183F32] tabular-nums">
            {formatPkr(financialSummary.grossCollectionsPkr)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#65716B]">
            {financialSummary.successfulPaymentsCount + financialSummary.refundedPaymentsCount} captured txn(s)
          </p>
        </div>
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#65716B]">
            Gateway Refunds
          </p>
          <p className="mt-1 text-2xl font-bold text-rose-700 tabular-nums">
            {formatPkr(financialSummary.refundsTotalPkr)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#65716B]">
            {financialSummary.refundedPaymentsCount} refunded txn(s)
          </p>
        </div>
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#65716B]">
            Net Verified Revenue
          </p>
          <p className="mt-1 text-2xl font-bold text-[#183F32] tabular-nums">
            {formatPkr(financialSummary.netRevenuePkr)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#65716B]">Gross collections minus refunds</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
            Pending (Excluded from Revenue)
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-900 tabular-nums">
            {formatPkr(financialSummary.pendingPaymentsPkr)}
          </p>
          <p className="mt-0.5 text-[11px] text-amber-800/80">
            {financialSummary.pendingPaymentsCount} pending · {financialSummary.failedPaymentsCount} failed
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6DFD1] pb-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all' as PaymentsTab, label: `All Payments (${data.payments.length})`, icon: CreditCard },
            { id: 'refunds' as PaymentsTab, label: `Refund History (${refundHistoryRows.length})`, icon: History },
            { id: 'monthly' as PaymentsTab, label: 'Monthly Revenue', icon: TrendingUp },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#183F32] text-[#F7F5EF]'
                    : 'border border-[#E6DFD1] bg-white text-[#414B47] hover:bg-[#EFE8D8]/60'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={activeTab === 'monthly' ? handleExportMonthlyRevenueCsv : handleExportPaymentsCsv}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#D8C7A2] bg-white px-3.5 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8]/60"
        >
          <Download className="h-3.5 w-3.5" />
          Export {activeTab === 'monthly' ? 'Monthly Revenue' : 'Payment Records'} CSV
        </button>
      </div>

      {/* TAB 1: All Payments Table + Search & Filters */}
      {activeTab === 'all' && (
        <div className="space-y-4">
          {/* Filters Toolbar */}
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E6DFD1] bg-white p-4 md:grid-cols-2 lg:grid-cols-6">
            <div className="lg:col-span-2">
              <label className={ADMIN_LABEL_CLS}>Search Transaction / Payment / Booking ID</label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#65716B]" />
                <input
                  value={searchTx}
                  onChange={(e) => setSearchTx(e.target.value)}
                  placeholder="TXN ref, PAY ID, booking, grave..."
                  className={`${ADMIN_INPUT_CLS} pl-8`}
                />
              </div>
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Customer</label>
              <select
                value={customerFilter}
                onChange={(e) => setCustomerFilter(e.target.value)}
                className={ADMIN_INPUT_CLS}
              >
                <option value="all">All Customers</option>
                {customerOptions.map(([uid, name]) => (
                  <option key={uid} value={uid}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Payment Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={ADMIN_INPUT_CLS}
              >
                <option value="all">All Statuses</option>
                <option value="successful">Successful</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
                <option value="refunded">Refunded</option>
                <option value="partially_refunded">Partially Refunded</option>
              </select>
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>From Date</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className={ADMIN_INPUT_CLS}
              />
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>To Date</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className={ADMIN_INPUT_CLS}
              />
            </div>
          </div>

          {/* 10-Column Payments Table */}
          <div className="overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white">
            {filteredPayments.length === 0 ? (
              <div className="p-6">
                <AdminEmptyState
                  title={
                    data.payments.length === 0
                      ? 'No gateway payment records yet'
                      : 'No payments match the active filters'
                  }
                  description={
                    data.payments.length === 0
                      ? 'Verified customer transactions from the payment gateway will appear here automatically. Unverified transactions cannot be manually marked paid.'
                      : 'Adjust your Transaction ID search, customer, date range, or status filters.'
                  }
                  action={
                    data.payments.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchTx('');
                          setStatusFilter('all');
                          setCustomerFilter('all');
                          setDateFrom('');
                          setDateTo('');
                        }}
                        className="rounded-lg border border-[#D8C7A2] bg-white px-3 py-1.5 text-xs font-semibold text-[#183F32]"
                      >
                        Reset Filters
                      </button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E6DFD1] bg-[#F7F5EF] text-[10.5px] font-semibold uppercase tracking-wide text-[#65716B]">
                      <th className="px-3 py-3">Payment ID</th>
                      <th className="px-3 py-3">Transaction ID</th>
                      <th className="px-3 py-3">Customer</th>
                      <th className="px-3 py-3">Booking ID</th>
                      <th className="px-3 py-3">Grave ID</th>
                      <th className="px-3 py-3">Payment Date</th>
                      <th className="px-3 py-3">Method</th>
                      <th className="px-3 py-3">Amount</th>
                      <th className="px-3 py-3">Currency</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6DFD1]/70">
                    {paginatedPayments.map((p) => {
                      const linkedBooking = resolveBooking(p);
                      const refundableRemaining = Math.max(0, p.amountPkr - (p.refundAmountPkr || 0));
                      const canRefund =
                        (p.status === 'successful' || p.status === 'partially_refunded') &&
                        refundableRemaining > 0;

                      return (
                        <tr key={p.id} className="hover:bg-[#F7F5EF]/60">
                          <td className="px-3 py-3 font-mono text-[11px] font-semibold text-[#183F32]">
                            {p.paymentCode}
                          </td>
                          <td className="px-3 py-3">
                            <p className="font-mono text-[11px] font-semibold text-[#1F2623]">
                              {p.transactionRef}
                            </p>
                            {p.refundRef ? (
                              <p className="font-mono text-[10px] text-rose-700">
                                Ref: {p.refundRef}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-3 py-3 font-medium text-[#1F2623]">
                            {resolveCustomerName(p)}
                          </td>
                          <td className="px-3 py-3 font-mono text-[11px] text-[#414B47]">
                            {p.bookingRef || p.bookingId || '—'}
                          </td>
                          <td className="px-3 py-3 font-mono text-[11px] text-[#414B47]">
                            {resolveGraveCode(p)}
                          </td>
                          <td className="px-3 py-3 text-[#65716B]">{p.createdAt}</td>
                          <td className="px-3 py-3 text-[#414B47]">{p.method || 'Card / Gateway'}</td>
                          <td className="px-3 py-3 font-semibold text-[#1F2623] tabular-nums">
                            {formatPkr(p.amountPkr)}
                            {p.refundAmountPkr ? (
                              <p className="text-[10px] font-normal text-rose-700">
                                Refunded: {formatPkr(p.refundAmountPkr)}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-3 py-3 font-semibold text-[#414B47]">{p.currency}</td>
                          <td className="px-3 py-3">
                            <PaymentStatusBadge status={p.status} />
                            {p.status === 'pending' ? (
                              <p className="mt-0.5 flex items-center gap-1 text-[10px] text-amber-700">
                                <Lock className="h-2.5 w-2.5" /> Gateway locked
                              </p>
                            ) : null}
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setBookingModal({ payment: p, booking: linkedBooking })}
                                title="View Booking Details"
                                className="inline-flex items-center gap-1 rounded-md border border-[#E6DFD1] bg-white px-2 py-1 text-[11px] font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
                              >
                                <Eye className="h-3 w-3" /> Booking
                              </button>
                              <button
                                type="button"
                                onClick={() => setInvoiceModal({ payment: p, booking: linkedBooking })}
                                title="View Invoice"
                                className="inline-flex items-center gap-1 rounded-md border border-[#E6DFD1] bg-white px-2 py-1 text-[11px] font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
                              >
                                <FileText className="h-3 w-3" /> Invoice
                              </button>
                              {canRefund ? (
                                <button
                                  type="button"
                                  onClick={() => openRefundModal(p)}
                                  title="Issue Authorized Gateway Refund"
                                  className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                                >
                                  <RotateCcw className="h-3 w-3" /> Refund
                                </button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <AdminPagination
              page={page}
              pageSize={pageSize}
              totalItems={filteredPayments.length}
              onPageChange={setPage}
            />
          </div>
        </div>
      )}

      {/* TAB 2: Refund History */}
      {activeTab === 'refunds' && (
        <div className="overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white">
          <div className="border-b border-[#E6DFD1] bg-[#F7F5EF] px-5 py-3.5">
            <h3 className="text-sm font-bold text-[#183F32]">Authorized Gateway Refund History</h3>
            <p className="text-xs text-[#65716B]">
              Every partial or full refund processed through the authorized payment gateway endpoint.
            </p>
          </div>
          {refundHistoryRows.length === 0 ? (
            <div className="p-6">
              <AdminEmptyState
                title="No refunds recorded"
                description="When an authorized gateway refund is issued for a verified payment, its gateway reference, amount, and audit trail will appear here."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E6DFD1] bg-[#F7F5EF]/60 text-[11px] font-semibold uppercase text-[#65716B]">
                    <th className="px-4 py-3">Gateway Refund Ref</th>
                    <th className="px-4 py-3">Original Txn / Booking</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Refund Amount</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Processed By</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6DFD1]/70">
                  {refundHistoryRows.map((row, idx) => (
                    <tr key={`${row.refundRef}-${idx}`} className="hover:bg-[#F7F5EF]/60">
                      <td className="px-4 py-3 font-mono font-semibold text-rose-700">
                        {row.refundRef}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono font-semibold text-[#1F2623]">
                          {row.payment.transactionRef}
                        </p>
                        <p className="text-[11px] text-[#65716B]">
                          {row.payment.bookingRef || row.payment.bookingId}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-medium text-[#1F2623]">
                        {resolveCustomerName(row.payment)}
                      </td>
                      <td className="px-4 py-3 font-bold text-rose-700 tabular-nums">
                        {formatPkr(row.amountPkr)}
                      </td>
                      <td className="max-w-xs px-4 py-3 text-[#414B47]">{row.reason}</td>
                      <td className="px-4 py-3 text-[#65716B]">{row.processedBy}</td>
                      <td className="px-4 py-3 text-[#65716B]">
                        {row.processedAt ? new Date(row.processedAt).toLocaleDateString('en-GB') : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <PaymentStatusBadge status={row.gatewayStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Monthly Revenue */}
      {activeTab === 'monthly' && (
        <div className="overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DFD1] bg-[#F7F5EF] px-5 py-3.5">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#183F32]">
                <Calendar className="h-4 w-4" /> Monthly Revenue Ledger (Gateway-Verified Only)
              </h3>
              <p className="text-xs text-[#65716B]">
                Pending and failed transactions are strictly excluded from gross collections and net revenue.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E6DFD1] bg-[#F7F5EF]/60 text-[11px] font-semibold uppercase text-[#65716B]">
                  <th className="px-4 py-3">Month</th>
                  <th className="px-4 py-3">Gross Collections</th>
                  <th className="px-4 py-3">Refunds</th>
                  <th className="px-4 py-3">Net Revenue</th>
                  <th className="px-4 py-3">Captured Txns</th>
                  <th className="px-4 py-3">Pending (Excluded)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFD1]/70">
                {monthlyRevenueRows.map((m) => (
                  <tr key={m.monthKey} className="hover:bg-[#F7F5EF]/60">
                    <td className="px-4 py-3 font-semibold text-[#1F2623]">{m.label}</td>
                    <td className="px-4 py-3 font-medium text-[#1F2623] tabular-nums">
                      {formatPkr(m.grossCollectionsPkr)}
                    </td>
                    <td className="px-4 py-3 font-medium text-rose-700 tabular-nums">
                      {m.refundsTotalPkr > 0 ? `- ${formatPkr(m.refundsTotalPkr)}` : 'PKR 0'}
                    </td>
                    <td className="px-4 py-3 font-bold text-[#183F32] tabular-nums">
                      {formatPkr(m.netRevenuePkr)}
                    </td>
                    <td className="px-4 py-3 text-[#414B47] tabular-nums">
                      {m.successfulCount + m.refundedCount}
                    </td>
                    <td className="px-4 py-3 text-amber-800 tabular-nums">
                      {formatPkr(m.pendingExcludedPkr)} ({m.pendingCount})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: Booking Details */}
      {bookingModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/45 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-2xl border border-[#E6DFD1] bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E6DFD1] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#183F32]">
                  Booking Details — {bookingModal.payment.bookingRef || bookingModal.payment.bookingId}
                </h3>
                <p className="text-[11px] text-[#65716B]">
                  Transaction {bookingModal.payment.transactionRef} · {bookingModal.payment.paymentCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingModal(null)}
                className="text-[#65716B] hover:text-[#183F32]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {bookingModal.booking ? (
              <div className="mt-4 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#F7F5EF] p-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-[#65716B]">Customer</p>
                    <p className="font-semibold text-[#1F2623]">
                      {resolveCustomerName(bookingModal.payment)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-[#65716B]">Grave ID</p>
                    <p className="font-mono font-semibold text-[#183F32]">
                      {bookingModal.booking.graveCode}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-[#65716B]">Deceased</p>
                    <p className="font-semibold text-[#1F2623]">
                      {bookingModal.booking.deceasedName}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-[#65716B]">Cemetery</p>
                    <p className="font-medium text-[#1F2623]">
                      {bookingModal.booking.cemeteryName}, {bookingModal.booking.city}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-[#65716B]">Visit Schedule</p>
                    <p className="font-medium text-[#1F2623]">
                      {bookingModal.booking.sessionDate} · {bookingModal.booking.timeSlot}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-[#65716B]">Booking Status</p>
                    <div className="mt-0.5">
                      <BookingStatusBadge status={bookingModal.booking.status} />
                    </div>
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase text-[#65716B]">
                    Services & Frozen Price Snapshots
                  </p>
                  <div className="divide-y divide-[#E6DFD1] rounded-xl border border-[#E6DFD1]">
                    {bookingModal.booking.serviceSnapshots &&
                    bookingModal.booking.serviceSnapshots.length > 0 ? (
                      bookingModal.booking.serviceSnapshots.map((sn, i) => (
                        <div key={i} className="flex items-center justify-between px-3 py-2">
                          <span>
                            {sn.titleEn}{' '}
                            <span className="font-mono text-[10px] text-[#65716B]">v{sn.version}</span>
                          </span>
                          <span className="font-semibold tabular-nums">
                            {formatPkr(sn.pricePkr + (sn.additionalChargePkr || 0))}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="px-3 py-2 text-[#414B47]">
                        {bookingModal.booking.serviceNames.join(', ') || 'No service items listed'}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-[#EFE8D8] px-3 py-2.5 font-semibold text-[#183F32]">
                  <span>Total Charged ({bookingModal.payment.currency})</span>
                  <span className="tabular-nums">{formatPkr(bookingModal.payment.amountPkr)}</span>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-xl bg-[#F7F5EF] p-4 text-xs text-[#65716B]">
                Linked booking document <span className="font-mono">{bookingModal.payment.bookingId}</span>{' '}
                was not found in the active bookings list. Payment details:{' '}
                <span className="font-semibold text-[#1F2623]">
                  {formatPkr(bookingModal.payment.amountPkr)}
                </span>{' '}
                ({bookingModal.payment.status}).
              </div>
            )}

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setBookingModal(null)}
                className="rounded-lg bg-[#183F32] px-4 py-1.5 text-xs font-semibold text-[#F7F5EF]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* MODAL: Invoice Preview & PDF Download */}
      {invoiceModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/45 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-2xl border border-[#E6DFD1] bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E6DFD1] pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#B68D40]">
                  Grave Care Pakistan · Official Tax Invoice
                </p>
                <h3 className="text-sm font-bold text-[#183F32]">
                  {invoiceModal.payment.invoiceNumber ||
                    `INV-${invoiceModal.payment.bookingRef || invoiceModal.payment.paymentCode}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInvoiceModal(null)}
                className="text-[#65716B] hover:text-[#183F32]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-[#F7F5EF] p-3">
                <div>
                  <span className="text-[10px] uppercase text-[#65716B]">Billed To</span>
                  <p className="font-semibold text-[#1F2623]">
                    {resolveCustomerName(invoiceModal.payment)}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-[#65716B]">Transaction Ref</span>
                  <p className="font-mono font-semibold text-[#1F2623]">
                    {invoiceModal.payment.transactionRef}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-[#65716B]">Booking / Grave</span>
                  <p className="font-mono text-[#414B47]">
                    {invoiceModal.payment.bookingRef || invoiceModal.payment.bookingId} ·{' '}
                    {resolveGraveCode(invoiceModal.payment)}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-[#65716B]">Payment Status</span>
                  <div className="mt-0.5">
                    <PaymentStatusBadge status={invoiceModal.payment.status} />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#E6DFD1] p-3 space-y-1.5">
                <div className="flex justify-between text-[#65716B]">
                  <span>Payment Method</span>
                  <span className="font-medium text-[#1F2623]">
                    {invoiceModal.payment.method || 'Card / Gateway'}
                  </span>
                </div>
                <div className="flex justify-between text-[#65716B]">
                  <span>Payment Date</span>
                  <span className="font-medium text-[#1F2623]">{invoiceModal.payment.createdAt}</span>
                </div>
                {typeof invoiceModal.booking?.subtotalPkr === 'number' ? (
                  <div className="flex justify-between text-[#65716B]">
                    <span>Subtotal (Frozen Price Snapshot)</span>
                    <span className="tabular-nums">{formatPkr(invoiceModal.booking.subtotalPkr)}</span>
                  </div>
                ) : null}
                {typeof invoiceModal.booking?.taxPkr === 'number' && invoiceModal.booking.taxPkr > 0 ? (
                  <div className="flex justify-between text-[#65716B]">
                    <span>Tax</span>
                    <span className="tabular-nums">{formatPkr(invoiceModal.booking.taxPkr)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between border-t border-[#E6DFD1] pt-2 text-sm font-bold text-[#183F32]">
                  <span>Total Amount ({invoiceModal.payment.currency})</span>
                  <span className="tabular-nums">{formatPkr(invoiceModal.payment.amountPkr)}</span>
                </div>
                {invoiceModal.payment.refundAmountPkr ? (
                  <div className="flex justify-between text-rose-700 font-semibold">
                    <span>Refunded ({invoiceModal.payment.refundRef})</span>
                    <span className="tabular-nums">
                      - {formatPkr(invoiceModal.payment.refundAmountPkr)}
                    </span>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInvoiceModal(null)}
                className="rounded-lg border border-[#E6DFD1] px-3 py-1.5 text-xs font-semibold text-[#414B47]"
              >
                Close
              </button>
              <button
                type="button"
                disabled={pdfBusy}
                onClick={() => handleDownloadInvoice(invoiceModal.payment, invoiceModal.booking)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#183F32] px-4 py-1.5 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                {pdfBusy ? 'Generating PDF…' : 'Download PDF Invoice'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* MODAL: Authorized Gateway Refund */}
      {refundTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/45 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleConfirmGatewayRefund}
            className="w-full max-w-md rounded-2xl border border-[#E6DFD1] bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E6DFD1] pb-3">
              <div className="flex items-center gap-2">
                <RotateCcw className="h-4 w-4 text-rose-700" />
                <h3 className="text-sm font-bold text-[#183F32]">Authorized Gateway Refund</h3>
              </div>
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="text-[#65716B] hover:text-[#183F32]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <p>
                  This submits a server-authorized refund for verified transaction{' '}
                  <span className="font-mono font-semibold">{refundTarget.transactionRef}</span>,
                  notifies the customer, and records an immutable audit log entry.
                </p>
              </div>
            </div>

            {refundError ? (
              <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {refundError}
              </div>
            ) : null}

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between rounded-lg bg-[#F7F5EF] px-3 py-2">
                <span className="text-[#65716B]">Original Amount</span>
                <span className="font-semibold tabular-nums">{formatPkr(refundTarget.amountPkr)}</span>
              </div>
              {refundTarget.refundAmountPkr ? (
                <div className="flex justify-between rounded-lg bg-[#F7F5EF] px-3 py-2">
                  <span className="text-[#65716B]">Already Refunded</span>
                  <span className="font-semibold text-rose-700 tabular-nums">
                    {formatPkr(refundTarget.refundAmountPkr)}
                  </span>
                </div>
              ) : null}

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-[#65716B]">
                    Refund Amount (PKR)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setRefundAmount(
                        Math.max(0, refundTarget.amountPkr - (refundTarget.refundAmountPkr || 0)),
                      )
                    }
                    className="text-[11px] font-semibold text-[#183F32] hover:underline"
                  >
                    Full Remaining
                  </button>
                </div>
                <input
                  required
                  type="number"
                  min={1}
                  max={Math.max(1, refundTarget.amountPkr - (refundTarget.refundAmountPkr || 0))}
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(Number(e.target.value))}
                  className={ADMIN_INPUT_CLS}
                />
              </div>

              <div>
                <label className={ADMIN_LABEL_CLS}>Refund Reason (Required for Audit)</label>
                <textarea
                  required
                  minLength={5}
                  maxLength={360}
                  rows={3}
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="e.g. Visiting session cancelled by cemetery management — customer requested full refund."
                  className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs focus:border-[#183F32] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="rounded-lg border border-[#E6DFD1] px-3 py-1.5 text-xs font-semibold text-[#414B47]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={refundBusy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {refundBusy ? 'Authorizing Gateway…' : 'Process Authorized Refund'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
};
