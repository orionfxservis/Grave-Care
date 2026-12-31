import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  FileCheck2,
  Landmark,
  Receipt,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import {
  AdminDashboardSnapshot,
  computeFinancialSummary,
} from '../lib/adminFirestoreService';
import { AdminNavSection, CustomerProfile } from '../types/app';
import {
  AccountStatusBadge,
  AdminEmptyState,
  BookingStatusBadge,
  formatPkr,
  PaymentStatusBadge,
} from './adminUi';

interface AdminOverviewSectionProps {
  data: AdminDashboardSnapshot;
  onNavigate: (section: AdminNavSection) => void;
  onInspectUser: (user: CustomerProfile) => void;
  onQuickApproveUser: (user: CustomerProfile) => void;
}

export const AdminOverviewSection: React.FC<AdminOverviewSectionProps> = ({
  data,
  onNavigate,
  onInspectUser,
  onQuickApproveUser,
}) => {
  const [finScope, setFinScope] = useState<'month' | 'all'>('month');
  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const currentMonthLabel = new Date().toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
  });

  const allTimeFinance = useMemo(
    () => computeFinancialSummary(data.payments, data.expenses),
    [data.payments, data.expenses],
  );

  const scopedFinance = useMemo(
    () =>
      computeFinancialSummary(
        data.payments,
        data.expenses,
        finScope === 'month' ? currentMonthKey : undefined,
      ),
    [data.payments, data.expenses, finScope, currentMonthKey],
  );

  const metrics = useMemo(() => {
    const totalUsers = data.users.length;
    const pendingUsers = data.users.filter((u) => (u.accountStatus || 'pending') === 'pending').length;
    const verifiedUsers = data.users.filter(
      (u) => (u.accountStatus || 'pending') === 'approved' || (u.emailVerified && u.mobileVerified),
    ).length;

    const totalGraves = data.graves.length;
    const pendingGraves = data.graves.filter(
      (g) =>
        g.verificationStatus === 'pending_verification' ||
        g.verificationStatus === 'under_review' ||
        g.verificationStatus === 'additional_documents_required',
    ).length;

    const totalServices = data.services.length;
    const upcomingSessions = data.sessions.filter(
      (s) => s.status !== 'closed' && s.status !== 'cancelled',
    ).length;

    const totalBookings = data.bookings.length;
    const pendingBookings = data.bookings.filter(
      (b) =>
        b.status !== 'service_completed' &&
        b.status !== 'photos_uploaded' &&
        b.status !== 'cancelled',
    ).length;
    const completedBookings = data.bookings.filter(
      (b) => b.status === 'service_completed' || b.status === 'photos_uploaded',
    ).length;

    return {
      totalUsers,
      pendingUsers,
      verifiedUsers,
      totalGraves,
      pendingGraves,
      totalServices,
      upcomingSessions,
      totalBookings,
      pendingBookings,
      completedBookings,
      totalRevenue: allTimeFinance.netRevenuePkr,
      totalExpenses: allTimeFinance.totalExpensesPkr,
    };
  }, [data, allTimeFinance]);

  // Real 6-month Net Revenue vs Expenses series derived strictly from separate Firestore collections
  const monthlySeries = useMemo(() => {
    const now = new Date();
    const months: { key: string; label: string; revenue: number; expenses: number }[] = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-GB', { month: 'short' });
      const sum = computeFinancialSummary(data.payments, data.expenses, key);
      months.push({
        key,
        label,
        revenue: sum.netRevenuePkr,
        expenses: sum.totalExpensesPkr,
      });
    }
    return months;
  }, [data.payments, data.expenses]);

  const maxChartValue = Math.max(
    1,
    ...monthlySeries.map((m) => Math.max(m.revenue, m.expenses)),
  );

  // Notification delivery breakdown from real Firestore notifications
  const notifSummary = useMemo(() => {
    const total = data.notifications.length;
    const readCount = data.notifications.filter((n) => n.read).length;
    const pushCount = data.notifications.filter((n) => n.channel === 'push').length;
    const whatsappCount = data.notifications.filter((n) => n.channel === 'whatsapp').length;
    const inAppCount = data.notifications.filter((n) => n.channel === 'in_app').length;
    const readRate = total > 0 ? Math.round((readCount / total) * 100) : 0;
    return { total, readCount, pushCount, whatsappCount, inAppCount, readRate };
  }, [data.notifications]);

  const pendingApprovalUsers = useMemo(
    () => data.users.filter((u) => (u.accountStatus || 'pending') === 'pending').slice(0, 6),
    [data.users],
  );

  const summaryCards: {
    label: string;
    value: string | number;
    sub: string;
    icon: React.FC<{ className?: string }>;
    target: AdminNavSection;
    tone?: 'green' | 'amber' | 'neutral';
  }[] = [
    {
      label: 'Total Registered Users',
      value: metrics.totalUsers,
      sub: 'Live Firestore accounts',
      icon: Users,
      target: 'users',
    },
    {
      label: 'Pending User Approvals',
      value: metrics.pendingUsers,
      sub: 'Awaiting admin review',
      icon: Clock,
      target: 'users',
      tone: metrics.pendingUsers > 0 ? 'amber' : 'neutral',
    },
    {
      label: 'Verified Users',
      value: metrics.verifiedUsers,
      sub: 'Approved / verified accounts',
      icon: UserCheck,
      target: 'users',
      tone: 'green',
    },
    {
      label: 'Registered Graves',
      value: metrics.totalGraves,
      sub: 'Total family grave records',
      icon: Landmark,
      target: 'grave_verification',
    },
    {
      label: 'Pending Grave Verifications',
      value: metrics.pendingGraves,
      sub: 'Certificates in queue',
      icon: FileCheck2,
      target: 'grave_verification',
      tone: metrics.pendingGraves > 0 ? 'amber' : 'neutral',
    },
    {
      label: 'Total Services',
      value: metrics.totalServices,
      sub: 'Published in Firestore catalog',
      icon: Sparkles,
      target: 'services',
    },
    {
      label: 'Upcoming Visiting Sessions',
      value: metrics.upcomingSessions,
      sub: 'Active cemetery sessions',
      icon: CalendarClock,
      target: 'sessions',
    },
    {
      label: 'Total Bookings',
      value: metrics.totalBookings,
      sub: 'All customer bookings',
      icon: ClipboardCheck,
      target: 'bookings',
    },
    {
      label: 'Pending Bookings',
      value: metrics.pendingBookings,
      sub: 'Scheduled / in progress',
      icon: Clock,
      target: 'bookings',
      tone: metrics.pendingBookings > 0 ? 'amber' : 'neutral',
    },
    {
      label: 'Completed Bookings',
      value: metrics.completedBookings,
      sub: 'Completed with evidence',
      icon: CheckCircle2,
      target: 'bookings',
      tone: 'green',
    },
    {
      label: 'Total Revenue',
      value: formatPkr(metrics.totalRevenue),
      sub: 'Verified payment inflow',
      icon: TrendingUp,
      target: 'payments',
      tone: 'green',
    },
    {
      label: 'Total Expenses',
      value: formatPkr(metrics.totalExpenses),
      sub: 'Recorded operational outflow',
      icon: TrendingDown,
      target: 'expenses',
    },
  ];

  // Build SVG polyline points for Monthly Revenue vs Expenses chart
  const chartW = 560;
  const chartH = 200;
  const padX = 36;
  const padY = 18;
  const plotW = chartW - padX * 2;
  const plotH = chartH - padY * 2;
  const toPoint = (idx: number, val: number) => {
    const x = padX + (idx / Math.max(1, monthlySeries.length - 1)) * plotW;
    const y = padY + plotH - (val / maxChartValue) * plotH;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };
  const revLine = monthlySeries.map((m, i) => toPoint(i, m.revenue)).join(' ');
  const expLine = monthlySeries.map((m, i) => toPoint(i, m.expenses)).join(' ');
  const revArea = `${padX},${padY + plotH} ${revLine} ${padX + plotW},${padY + plotH}`;

  return (
    <div className="space-y-6">
      {/* 12 Real-Time KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.target)}
              className="group flex flex-col justify-between rounded-xl border border-[#E6DFD1] bg-white px-3.5 py-2.5 text-left transition hover:border-[#183F32]/45 hover:shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E6DFD1] bg-[#EFE8D8]/70 text-[#183F32] transition-colors group-hover:bg-[#183F32] group-hover:text-[#F7F5EF]">
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="text-[11px] font-medium text-[#65716B] group-hover:text-[#183F32]">
                  View →
                </span>
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-semibold leading-tight text-[#414B47]">
                    {card.label}
                  </p>
                  <p className="mt-0.5 truncate text-[10.5px] leading-tight text-[#65716B]/85">
                    {card.sub}
                  </p>
                </div>
                <p
                  className={`shrink-0 whitespace-nowrap text-right text-lg font-bold leading-none tracking-tight tabular-nums ${
                    card.tone === 'amber'
                      ? 'text-amber-700'
                      : card.tone === 'green'
                        ? 'text-[#183F32]'
                        : 'text-[#1F2623]'
                  }`}
                >
                  {card.value}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Module 8: Monthly Financial Overview & Profit/Loss (Strict Separate-Source Accounting) */}
      <div className="rounded-2xl border border-[#D8C7A2] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6DFD1] pb-3.5">
          <div>
            <h2 className="text-[15px] font-bold text-[#183F32]">
              {finScope === 'month'
                ? `Monthly Financial Overview — ${currentMonthLabel}`
                : 'All-Time Financial Overview & Profit/Loss'}
            </h2>
            <p className="text-xs text-[#65716B]">
              Computed live from separate Firestore payment & expense ledgers · Pending payments are excluded from revenue
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-[#E6DFD1] bg-[#F7F5EF] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setFinScope('month')}
                className={`rounded-lg px-3 py-1 font-semibold transition-colors ${
                  finScope === 'month' ? 'bg-[#183F32] text-[#F7F5EF]' : 'text-[#414B47]'
                }`}
              >
                This Month
              </button>
              <button
                type="button"
                onClick={() => setFinScope('all')}
                className={`rounded-lg px-3 py-1 font-semibold transition-colors ${
                  finScope === 'all' ? 'bg-[#183F32] text-[#F7F5EF]' : 'text-[#414B47]'
                }`}
              >
                All Time
              </button>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="rounded-xl border border-[#D8C7A2] bg-white px-3 py-1.5 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
            >
              Full P&amp;L Report →
            </button>
          </div>
        </div>

        {/* 3 Primary Highlight Cards: Total Revenue, Total Expenses, Operating Surplus / Deficit */}
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/70 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#65716B]">
              Total Revenue (Net)
            </p>
            <p className="mt-1 text-2xl font-bold text-[#183F32] tabular-nums">
              {formatPkr(scopedFinance.netRevenuePkr)}
            </p>
            <p className="mt-1 text-[11px] text-[#65716B]">
              Gross {formatPkr(scopedFinance.grossCollectionsPkr)} − Refunds{' '}
              {formatPkr(scopedFinance.refundsTotalPkr)}
            </p>
          </div>

          <div className="rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/70 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#65716B]">
              Total Operating Expenses
            </p>
            <p className="mt-1 text-2xl font-bold text-[#B68D40] tabular-nums">
              {formatPkr(scopedFinance.totalExpensesPkr)}
            </p>
            <p className="mt-1 text-[11px] text-[#65716B]">
              {scopedFinance.expenseCount} recorded operational expense(s)
            </p>
          </div>

          <div
            className={`rounded-xl border p-4 ${
              scopedFinance.operatingSurplusPkr >= 0
                ? 'border-emerald-200 bg-emerald-50/70'
                : 'border-rose-200 bg-rose-50/70'
            }`}
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#414B47]">
              {scopedFinance.operatingSurplusPkr >= 0 ? 'Operating Surplus' : 'Operating Deficit'}
            </p>
            <p
              className={`mt-1 text-2xl font-bold tabular-nums ${
                scopedFinance.operatingSurplusPkr >= 0 ? 'text-[#183F32]' : 'text-rose-700'
              }`}
            >
              {formatPkr(scopedFinance.operatingSurplusPkr)}
            </p>
            <p className="mt-1 text-[11px] text-[#65716B]">
              Net Revenue minus Operating Expenses
            </p>
          </div>
        </div>

        {/* Accounting Line Items + Pending Exclusion Note */}
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#E6DFD1] pt-3.5 text-xs sm:grid-cols-4">
          <div>
            <span className="text-[#65716B]">Gross Collections</span>
            <p className="font-semibold text-[#1F2623] tabular-nums">
              {formatPkr(scopedFinance.grossCollectionsPkr)}
            </p>
          </div>
          <div>
            <span className="text-[#65716B]">Gateway Refunds</span>
            <p className="font-semibold text-rose-700 tabular-nums">
              {formatPkr(scopedFinance.refundsTotalPkr)}
            </p>
          </div>
          <div>
            <span className="text-[#65716B]">Pending (Excluded)</span>
            <p className="font-semibold text-amber-800 tabular-nums">
              {formatPkr(scopedFinance.pendingPaymentsPkr)} ({scopedFinance.pendingPaymentsCount})
            </p>
          </div>
          <div>
            <span className="text-[#65716B]">Top Expense Head</span>
            <p className="truncate font-semibold text-[#1F2623]">
              {scopedFinance.expenseByHead[0]
                ? `${scopedFinance.expenseByHead[0].headName} (${scopedFinance.expenseByHead[0].pct}%)`
                : 'None recorded'}
            </p>
          </div>
        </div>
      </div>

      {/* Primary Analytics Row: Widget 8 (Monthly Revenue vs Expenses Chart) + Widget 7 (Notification Delivery Summary) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Widget 8: Monthly Revenue vs Expenses Chart */}
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5 xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-[#183F32]">
                Monthly Revenue vs Expenses
              </h2>
              <p className="text-xs text-[#65716B]">
                Last 6 months computed live from Firestore payments and expenses
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium">
              <span className="inline-flex items-center gap-1.5 text-[#1F2623]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#183F32]" />
                Revenue ({formatPkr(metrics.totalRevenue)})
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#1F2623]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#B68D40]" />
                Expenses ({formatPkr(metrics.totalExpenses)})
              </span>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <svg viewBox={`0 0 ${chartW} ${chartH + 24}`} className="h-56 w-full min-w-[460px]">
              <defs>
                <linearGradient id="gcRevFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#183F32" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#183F32" stopOpacity="0.01" />
                </linearGradient>
              </defs>
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = padY + plotH * (1 - t);
                return (
                  <g key={t}>
                    <line
                      x1={padX}
                      x2={chartW - padX}
                      y1={y}
                      y2={y}
                      stroke="#EFE8D8"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={4}
                      y={y + 3}
                      fontSize="10"
                      fill="#65716B"
                      className="tabular-nums"
                    >
                      {Math.round((maxChartValue * t) / 1000)}k
                    </text>
                  </g>
                );
              })}

              <polygon points={revArea} fill="url(#gcRevFill)" />
              <polyline
                fill="none"
                stroke="#183F32"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={revLine}
              />
              <polyline
                fill="none"
                stroke="#B68D40"
                strokeWidth="2.2"
                strokeDasharray="5 4"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={expLine}
              />

              {monthlySeries.map((m, idx) => {
                const x = padX + (idx / Math.max(1, monthlySeries.length - 1)) * plotW;
                const yRev = padY + plotH - (m.revenue / maxChartValue) * plotH;
                const yExp = padY + plotH - (m.expenses / maxChartValue) * plotH;
                return (
                  <g key={m.key}>
                    <circle cx={x} cy={yRev} r="3.5" fill="#183F32" stroke="#FFFFFF" strokeWidth="1.5" />
                    <circle cx={x} cy={yExp} r="3" fill="#B68D40" stroke="#FFFFFF" strokeWidth="1.5" />
                    <text
                      x={x}
                      y={chartH + 14}
                      textAnchor="middle"
                      fontSize="11"
                      fill="#65716B"
                    >
                      {m.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-3 border-t border-[#E6DFD1] pt-3 text-xs">
            <div>
              <span className="text-[#65716B]">Net Position</span>
              <p className="mt-0.5 font-semibold text-[#1F2623] tabular-nums">
                {formatPkr(metrics.totalRevenue - metrics.totalExpenses)}
              </p>
            </div>
            <div>
              <span className="text-[#65716B]">Recorded Payments</span>
              <p className="mt-0.5 font-semibold text-[#1F2623] tabular-nums">
                {data.payments.length} transaction(s)
              </p>
            </div>
            <div>
              <span className="text-[#65716B]">Recorded Expenses</span>
              <p className="mt-0.5 font-semibold text-[#1F2623] tabular-nums">
                {data.expenses.length} entry(ies)
              </p>
            </div>
          </div>
        </div>

        {/* Widget 7: Notification Delivery Summary */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E6DFD1] bg-white p-5 xl:col-span-4">
          <div>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-[15px] font-semibold text-[#183F32]">
                  Notification Delivery Summary
                </h2>
                <p className="text-xs text-[#65716B]">Live Firestore notifications & broadcasts</p>
              </div>
              <Bell className="h-4 w-4 text-[#183F32]" />
            </div>

            <div className="my-5 flex items-center justify-center">
              <div className="relative flex h-36 w-36 items-center justify-center">
                <svg viewBox="0 0 120 120" className="h-36 w-36 -rotate-90">
                  <circle cx="60" cy="60" r="46" fill="none" stroke="#EFE8D8" strokeWidth="14" />
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke="#183F32"
                    strokeWidth="14"
                    strokeLinecap="round"
                    strokeDasharray={`${(notifSummary.readRate / 100) * 289} 289`}
                  />
                </svg>
                <div className="absolute text-center">
                  <p className="text-2xl font-bold text-[#183F32] tabular-nums">
                    {notifSummary.total}
                  </p>
                  <p className="text-[11px] text-[#65716B]">Total Sent</p>
                </div>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between rounded-lg bg-[#F7F5EF] px-3 py-2">
                <span className="flex items-center gap-2 font-medium text-[#414B47]">
                  <span className="h-2 w-2 rounded-full bg-[#183F32]" />
                  In-App Alerts
                </span>
                <span className="font-semibold text-[#1F2623] tabular-nums">
                  {notifSummary.inAppCount}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#F7F5EF] px-3 py-2">
                <span className="flex items-center gap-2 font-medium text-[#414B47]">
                  <span className="h-2 w-2 rounded-full bg-[#B68D40]" />
                  Push Notifications
                </span>
                <span className="font-semibold text-[#1F2623] tabular-nums">
                  {notifSummary.pushCount}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#F7F5EF] px-3 py-2">
                <span className="flex items-center gap-2 font-medium text-[#414B47]">
                  <span className="h-2 w-2 rounded-full bg-[#3A6B58]" />
                  WhatsApp Updates
                </span>
                <span className="font-semibold text-[#1F2623] tabular-nums">
                  {notifSummary.whatsappCount}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#EFE8D8] px-3 py-2">
                <span className="font-medium text-[#183F32]">Read Rate</span>
                <span className="font-semibold text-[#183F32] tabular-nums">
                  {notifSummary.readRate}% ({notifSummary.readCount}/{notifSummary.total})
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('notifications')}
            className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#D8C7A2] bg-[#F7F5EF] py-2 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
          >
            Manage Notifications & Announcements
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Row 2: Widget 1 (Recently Registered Users) + Widget 2 (Pending Approval Requests) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Widget 1: Recently Registered Users */}
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-[15px] font-semibold text-[#183F32]">
                Recently Registered Users
              </h3>
              <p className="text-xs text-[#65716B]">Latest customer accounts from the mobile app</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('users')}
              className="text-xs font-semibold text-[#183F32] hover:underline"
            >
              View all ({data.users.length})
            </button>
          </div>
          {data.users.length === 0 ? (
            <AdminEmptyState
              title="No registered users yet"
              description="Customer profiles created in the mobile app will appear here automatically."
            />
          ) : (
            <div className="divide-y divide-[#E6DFD1]/70">
              {data.users.slice(0, 5).map((u) => (
                <div key={u.uid} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#1F2623]">{u.fullName}</p>
                    <p className="truncate text-xs text-[#65716B]">
                      {u.email} · {u.countryOfResidence}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <AccountStatusBadge status={u.accountStatus} />
                    <button
                      type="button"
                      onClick={() => onInspectUser(u)}
                      className="rounded-lg border border-[#D8C7A2] px-2.5 py-1 text-xs font-medium text-[#183F32] hover:bg-[#EFE8D8]"
                    >
                      View
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Widget 2: Pending Approval Requests */}
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-[15px] font-semibold text-[#183F32]">
                Pending Approval Requests
              </h3>
              <p className="text-xs text-[#65716B]">
                Account approvals (separate from grave verification)
              </p>
            </div>
            <span className="rounded-md bg-[#EFE8D8] px-2 py-0.5 text-xs font-semibold text-[#183F32] tabular-nums">
              {metrics.pendingUsers} pending
            </span>
          </div>
          {pendingApprovalUsers.length === 0 ? (
            <AdminEmptyState
              title="All caught up"
              description="There are no customer account approvals waiting in the queue."
            />
          ) : (
            <div className="divide-y divide-[#E6DFD1]/70">
              {pendingApprovalUsers.map((u) => (
                <div key={u.uid} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#1F2623]">{u.fullName}</p>
                    <p className="truncate text-xs text-[#65716B]">
                      {u.countryCode} {u.mobileNumber} · Registered {u.createdAt || '—'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onInspectUser(u)}
                      className="rounded-lg border border-[#E6DFD1] px-2.5 py-1 text-xs font-medium text-[#414B47] hover:bg-[#F7F5EF]"
                    >
                      Review
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickApproveUser(u)}
                      className="rounded-lg bg-[#183F32] px-2.5 py-1 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23]"
                    >
                      Approve
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Row 3: Widget 3 (Upcoming Visiting Sessions) + Widget 4 (Recent Bookings) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Widget 3: Upcoming Visiting Sessions */}
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-[15px] font-semibold text-[#183F32]">
                Upcoming Visiting Sessions
              </h3>
              <p className="text-xs text-[#65716B]">Published sessions visible to customers</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('sessions')}
              className="text-xs font-semibold text-[#183F32] hover:underline"
            >
              Manage →
            </button>
          </div>
          {data.sessions.length === 0 ? (
            <AdminEmptyState
              title="No visiting sessions published in Firestore"
              description="Create and publish a visiting session to sync it live to the customer mobile app."
              action={
                <button
                  type="button"
                  onClick={() => onNavigate('sessions')}
                  className="rounded-lg bg-[#183F32] px-3 py-1.5 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23]"
                >
                  Create Visiting Session
                </button>
              }
            />
          ) : (
            <div className="divide-y divide-[#E6DFD1]/70">
              {data.sessions.slice(0, 5).map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#1F2623]">
                      {s.cemeteryName}
                    </p>
                    <p className="text-xs text-[#65716B]">
                      {s.displayDateEn || s.dateIso} · {s.startTime} – {s.endTime}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xs font-semibold text-[#183F32] tabular-nums">
                      {s.slotsRemaining}/{s.totalCapacity} open
                    </p>
                    <span className="text-[11px] capitalize text-[#65716B]">{s.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Widget 4: Recent Bookings */}
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-[15px] font-semibold text-[#183F32]">Recent Bookings</h3>
              <p className="text-xs text-[#65716B]">Latest grave care service bookings</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('bookings')}
              className="text-xs font-semibold text-[#183F32] hover:underline"
            >
              View all ({data.bookings.length})
            </button>
          </div>
          {data.bookings.length === 0 ? (
            <AdminEmptyState
              title="No bookings recorded yet"
              description="Customer maintenance bookings submitted from the mobile app will appear here."
            />
          ) : (
            <div className="divide-y divide-[#E6DFD1]/70">
              {data.bookings.slice(0, 5).map((b) => (
                <div key={b.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#1F2623]">
                      {b.bookingRef} · {b.deceasedName}
                    </p>
                    <p className="truncate text-xs text-[#65716B]">
                      {b.cemeteryName} · {b.sessionDate}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-xs font-semibold text-[#1F2623] tabular-nums">
                      {formatPkr(b.totalPkr)}
                    </span>
                    <BookingStatusBadge status={b.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Row 4: Widget 5 (Recent Payments) + Widget 6 (Recent Expenses) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Widget 5: Recent Payments */}
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-[#183F32]" />
              <div>
                <h3 className="text-[15px] font-semibold text-[#183F32]">Recent Payments</h3>
                <p className="text-xs text-[#65716B]">Verified customer payment transactions</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="text-xs font-semibold text-[#183F32] hover:underline"
            >
              Manage →
            </button>
          </div>
          {data.payments.length === 0 ? (
            <AdminEmptyState
              title="No payment transactions recorded"
              description="Payment entries logged in Firestore will populate revenue and transaction tables here."
            />
          ) : (
            <div className="divide-y divide-[#E6DFD1]/70">
              {data.payments.slice(0, 5).map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#1F2623]">
                      {p.transactionRef}
                    </p>
                    <p className="truncate text-xs text-[#65716B]">
                      {p.customerName || p.ownerId.slice(0, 10)} · {p.createdAt}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-xs font-semibold text-[#1F2623] tabular-nums">
                      {formatPkr(p.amountPkr)}
                    </span>
                    <PaymentStatusBadge status={p.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Widget 6: Recent Expenses */}
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-[#B68D40]" />
              <div>
                <h3 className="text-[15px] font-semibold text-[#183F32]">Recent Expenses</h3>
                <p className="text-xs text-[#65716B]">Latest operational expense entries</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="text-xs font-semibold text-[#183F32] hover:underline"
            >
              Add / View →
            </button>
          </div>
          {data.expenses.length === 0 ? (
            <AdminEmptyState
              title="No operational expenses recorded"
              description="Create expense heads and record operational expenses to monitor monthly margins."
              action={
                <button
                  type="button"
                  onClick={() => onNavigate('expenses')}
                  className="rounded-lg border border-[#D8C7A2] bg-white px-3 py-1.5 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
                >
                  Record Expense
                </button>
              }
            />
          ) : (
            <div className="divide-y divide-[#E6DFD1]/70">
              {data.expenses.slice(0, 5).map((e) => (
                <div key={e.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#1F2623]">{e.title}</p>
                    <p className="truncate text-xs text-[#65716B]">
                      {e.expenseHeadName} · {e.expenseDate}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Receipt className="h-3.5 w-3.5 text-[#65716B]" />
                    <span className="text-xs font-semibold text-[#1F2623] tabular-nums">
                      {formatPkr(e.amountPkr)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
