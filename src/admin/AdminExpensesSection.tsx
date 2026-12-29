import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Download,
  Edit3,
  FileImage,
  FileText,
  FolderKanban,
  History,
  Lock,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import {
  AdminDashboardSnapshot,
  createExpenseEntry,
  createExpenseHead,
  deleteExpenseEntry,
  deleteExpenseHead,
  seedStandardExpenseHeads,
  toggleExpenseHeadActive,
  updateExpenseHead,
} from '../lib/adminFirestoreService';
import { ExpenseHead, ExpenseRecord } from '../types/app';
import {
  ADMIN_INPUT_CLS,
  ADMIN_LABEL_CLS,
  AdminEmptyState,
  exportRowsToCsv,
  formatPkr,
  prepareExpenseReceiptFile,
} from './adminUi';

interface AdminActor {
  uid: string;
  email: string;
}

type ExpenseMainTab = 'entry' | 'heads' | 'reports';
type ExpenseReportType = 'daily' | 'weekly' | 'monthly' | 'head_summary' | 'annual' | 'receipts';

function getIsoWeekKey(dateStr: string): string {
  const parsed = Date.parse(`${dateStr}T12:00:00`);
  if (Number.isNaN(parsed)) return 'Unknown Week';
  const d = new Date(parsed);
  const day = d.getDay() || 7;
  d.setDate(d.getDate() - day + 1); // Monday of week
  const startLabel = d.toISOString().slice(0, 10);
  const end = new Date(d.getTime() + 6 * 86400000).toISOString().slice(0, 10);
  return `${startLabel} to ${end}`;
}

export const AdminExpensesSection: React.FC<{
  data: AdminDashboardSnapshot;
  actor: AdminActor;
  initialTab?: ExpenseMainTab;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}> = ({ data, actor, initialTab = 'entry', onRefresh, onToast }) => {
  const [activeTab, setActiveTab] = useState<ExpenseMainTab>(initialTab);
  const [reportType, setReportType] = useState<ExpenseReportType>('monthly');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Subsection A: Manage Expense Heads state
  const [editingHead, setEditingHead] = useState<ExpenseHead | null>(null);
  const [headCode, setHeadCode] = useState('');
  const [headName, setHeadName] = useState('');
  const [headDesc, setHeadDesc] = useState('');
  const [headActive, setHeadActive] = useState(true);
  const [headBusy, setHeadBusy] = useState(false);
  const [historyHead, setHistoryHead] = useState<ExpenseHead | null>(null);

  // Subsection B: Add New Expense state (all 11 required fields)
  const [expenseCode, setExpenseCode] = useState(
    () => `EXP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
  );
  const [selectedHeadId, setSelectedHeadId] = useState('');
  const [amountPkr, setAmountPkr] = useState<number>(0);
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [paidTo, setPaidTo] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [description, setDescription] = useState('');
  const [receiptFile, setReceiptFile] = useState<{
    fileName: string;
    mimeType: string;
    dataUrl: string;
  } | null>(null);
  const [receiptError, setReceiptError] = useState('');
  const [entryBusy, setEntryBusy] = useState(false);

  // Ledger filters & receipt lightbox
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerHeadFilter, setLedgerHeadFilter] = useState('all');
  const [receiptModal, setReceiptModal] = useState<ExpenseRecord | null>(null);

  const activeHeads = useMemo(
    () => data.expenseHeads.filter((h) => h.active),
    [data.expenseHeads],
  );

  // Map headId -> { count, totalPkr, entries }
  const usageByHead = useMemo(() => {
    const map = new Map<string, { count: number; totalPkr: number; entries: ExpenseRecord[] }>();
    for (const e of data.expenses) {
      const cur = map.get(e.expenseHeadId) || { count: 0, totalPkr: 0, entries: [] };
      cur.count += 1;
      cur.totalPkr += e.amountPkr;
      cur.entries.push(e);
      map.set(e.expenseHeadId, cur);
    }
    return map;
  }, [data.expenses]);

  const totalExpensesPkr = useMemo(
    () => data.expenses.reduce((s, e) => s + e.amountPkr, 0),
    [data.expenses],
  );

  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const currentMonthExpensesPkr = useMemo(
    () =>
      data.expenses
        .filter((e) => (e.expenseDate || '').startsWith(currentMonthKey))
        .reduce((s, e) => s + e.amountPkr, 0),
    [data.expenses, currentMonthKey],
  );

  const receiptsCount = useMemo(
    () => data.expenses.filter((e) => Boolean(e.receiptDataUrl)).length,
    [data.expenses],
  );

  const filteredLedger = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return data.expenses.filter((e) => {
      if (ledgerHeadFilter !== 'all' && e.expenseHeadId !== ledgerHeadFilter) return false;
      if (q) {
        const hay =
          `${e.expenseCode} ${e.expenseHeadName} ${e.paidTo} ${e.referenceNumber} ${e.description} ${e.title}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.expenses, ledgerSearch, ledgerHeadFilter]);

  // Subsection A handlers
  const resetHeadForm = () => {
    setEditingHead(null);
    setHeadCode('');
    setHeadName('');
    setHeadDesc('');
    setHeadActive(true);
  };

  const handleSaveHead = async (e: React.FormEvent) => {
    e.preventDefault();
    setHeadBusy(true);
    try {
      if (editingHead) {
        await updateExpenseHead({
          id: editingHead.id,
          code: headCode,
          name: headName,
          description: headDesc,
          active: headActive,
          adminUid: actor.uid,
          adminEmail: actor.email,
        });
        onToast(`Updated expense head "${headName}".`);
      } else {
        await createExpenseHead({
          code: headCode || `EXP-${headName.slice(0, 3).toUpperCase()}`,
          name: headName,
          description: headDesc,
          adminUid: actor.uid,
          adminEmail: actor.email,
        });
        onToast(`Expense head "${headName}" created.`);
      }
      resetHeadForm();
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save expense head.');
    } finally {
      setHeadBusy(false);
    }
  };

  const handleLoadStandardHeads = async () => {
    setHeadBusy(true);
    try {
      const added = await seedStandardExpenseHeads(data.expenseHeads, actor.uid, actor.email);
      await onRefresh();
      onToast(
        added > 0
          ? `Added ${added} standard Grave Care expense head(s) to Firestore.`
          : 'All 10 standard Grave Care expense heads are already configured.',
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load standard expense heads.');
    } finally {
      setHeadBusy(false);
    }
  };

  const handleDeleteHead = async (head: ExpenseHead) => {
    const usedCount = usageByHead.get(head.id)?.count || 0;
    if (usedCount > 0) {
      onToast(
        `"${head.name}" is used in ${usedCount} expense record(s) and cannot be deleted. Deactivate it instead.`,
      );
      return;
    }
    try {
      await deleteExpenseHead(head.id, usedCount, actor.uid, actor.email);
      await onRefresh();
      onToast(`Deleted unused expense head "${head.name}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete expense head.');
    }
  };

  // Subsection B handlers
  const handleReceiptChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setReceiptError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const prepared = await prepareExpenseReceiptFile(file);
      setReceiptFile(prepared);
    } catch (err) {
      setReceiptError(err instanceof Error ? err.message : 'Unsupported receipt file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const head = activeHeads.find((h) => h.id === selectedHeadId);
    if (!head) {
      onToast('Please select an active Expense Head first.');
      return;
    }
    setEntryBusy(true);
    try {
      await createExpenseEntry({
        expenseCode,
        expenseHeadId: head.id,
        expenseHeadName: head.name,
        title: description.trim().slice(0, 80) || `${head.name} — ${paidTo || expenseDate}`,
        amountPkr: Number(amountPkr),
        expenseDate,
        paymentMethod,
        paidTo,
        referenceNumber,
        description,
        receiptFileName: receiptFile?.fileName,
        receiptMimeType: receiptFile?.mimeType,
        receiptDataUrl: receiptFile?.dataUrl,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      setExpenseCode(`EXP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`);
      setAmountPkr(0);
      setPaidTo('');
      setReferenceNumber('');
      setDescription('');
      setReceiptFile(null);
      await onRefresh();
      onToast(`Expense recorded under "${head.name}" (${formatPkr(amountPkr)}).`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save expense entry.');
    } finally {
      setEntryBusy(false);
    }
  };

  // Subsection C: Report groupings computed strictly from Firestore expenses
  const reportRows = useMemo(() => {
    const bucket = new Map<string, { label: string; count: number; totalPkr: number }>();

    for (const e of data.expenses) {
      let key = '';
      let label = '';
      const dateStr = e.expenseDate || new Date(e.createdAtMs || Date.now()).toISOString().slice(0, 10);

      if (reportType === 'daily') {
        key = dateStr;
        label = dateStr;
      } else if (reportType === 'weekly') {
        key = getIsoWeekKey(dateStr);
        label = `Week: ${key}`;
      } else if (reportType === 'monthly') {
        key = dateStr.slice(0, 7);
        const [yr, mo] = key.split('-').map(Number);
        label =
          yr && mo
            ? new Date(yr, mo - 1, 1).toLocaleDateString('en-GB', {
                month: 'long',
                year: 'numeric',
              })
            : key;
      } else if (reportType === 'annual') {
        key = dateStr.slice(0, 4);
        label = `Year ${key}`;
      } else if (reportType === 'head_summary') {
        key = e.expenseHeadId || e.expenseHeadName;
        label = e.expenseHeadName || 'Uncategorized';
      }

      if (!key) continue;
      const cur = bucket.get(key) || { label, count: 0, totalPkr: 0 };
      cur.count += 1;
      cur.totalPkr += e.amountPkr;
      bucket.set(key, cur);
    }

    const list = Array.from(bucket.entries()).map(([key, v]) => ({
      key,
      ...v,
      pct: totalExpensesPkr > 0 ? Math.round((v.totalPkr / totalExpensesPkr) * 100) : 0,
    }));

    return reportType === 'head_summary'
      ? list.sort((a, b) => b.totalPkr - a.totalPkr)
      : list.sort((a, b) => b.key.localeCompare(a.key));
  }, [data.expenses, reportType, totalExpensesPkr]);

  const handleExportActiveReport = () => {
    if (reportType === 'receipts') {
      exportRowsToCsv(
        'grave-care-expense-receipts.csv',
        ['Expense ID', 'Date', 'Expense Head', 'Paid To', 'Amount (PKR)', 'Receipt File'],
        data.expenses
          .filter((e) => Boolean(e.receiptDataUrl))
          .map((e) => [
            e.expenseCode,
            e.expenseDate,
            e.expenseHeadName,
            e.paidTo || '—',
            e.amountPkr,
            e.receiptFileName || 'Attached',
          ]),
      );
      return;
    }
    exportRowsToCsv(
      `grave-care-expenses-${reportType}.csv`,
      ['Period / Category', 'Entries', 'Total (PKR)', 'Share (%)'],
      reportRows.map((r) => [r.label, r.count, r.totalPkr, `${r.pct}%`]),
    );
  };

  return (
    <div className="space-y-5">
      {/* Live KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#65716B]">
            Total Operating Expenses
          </p>
          <p className="mt-1 text-2xl font-bold text-[#183F32] tabular-nums">
            {formatPkr(totalExpensesPkr)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#65716B]">{data.expenses.length} recorded entry(ies)</p>
        </div>
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#65716B]">
            This Month&apos;s Expenses
          </p>
          <p className="mt-1 text-2xl font-bold text-[#B68D40] tabular-nums">
            {formatPkr(currentMonthExpensesPkr)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#65716B]">{currentMonthKey}</p>
        </div>
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#65716B]">
            Expense Heads
          </p>
          <p className="mt-1 text-2xl font-bold text-[#1F2623] tabular-nums">
            {activeHeads.length} / {data.expenseHeads.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#65716B]">Active / total categories</p>
        </div>
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#65716B]">
            Supporting Receipts
          </p>
          <p className="mt-1 text-2xl font-bold text-[#183F32] tabular-nums">{receiptsCount}</p>
          <p className="mt-0.5 text-[11px] text-[#65716B]">Images & PDFs archived</p>
        </div>
      </div>

      {/* Main Module Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6DFD1] pb-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'entry' as ExpenseMainTab, label: 'Add New Expense & Ledger', icon: Wallet },
            {
              id: 'heads' as ExpenseMainTab,
              label: `Manage Expense Heads (${data.expenseHeads.length})`,
              icon: FolderKanban,
            },
            { id: 'reports' as ExpenseMainTab, label: 'Expense Reports & Receipts', icon: BarChart3 },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#183F32] text-[#F7F5EF]'
                    : 'border border-[#E6DFD1] bg-white text-[#414B47] hover:bg-[#EFE8D8]/60'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() =>
            exportRowsToCsv(
              'grave-care-expenses-ledger.csv',
              [
                'Expense ID',
                'Date',
                'Expense Head',
                'Amount (PKR)',
                'Payment Method',
                'Paid To',
                'Reference #',
                'Description',
                'Receipt',
                'Added By',
                'Entry Timestamp',
              ],
              data.expenses.map((e) => [
                e.expenseCode,
                e.expenseDate,
                e.expenseHeadName,
                e.amountPkr,
                e.paymentMethod,
                e.paidTo || '',
                e.referenceNumber || '',
                e.description || e.title,
                e.receiptFileName || '',
                e.addedByEmail || e.createdBy,
                e.createdAt,
              ]),
            )
          }
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#D8C7A2] bg-white px-3.5 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8]/60"
        >
          <Download className="h-3.5 w-3.5" />
          Export Expense Ledger CSV
        </button>
      </div>

      {/* SUBSECTION A: Manage Expense Heads */}
      {activeTab === 'heads' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleSaveHead}
            className="rounded-2xl border border-[#E6DFD1] bg-white p-5 lg:col-span-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#183F32]">
                <FolderKanban className="h-4 w-4" />
                {editingHead ? 'Edit Expense Head' : 'Add Expense Head'}
              </h3>
              {editingHead ? (
                <button
                  type="button"
                  onClick={resetHeadForm}
                  className="text-xs font-semibold text-[#65716B] hover:text-[#183F32]"
                >
                  Cancel Edit
                </button>
              ) : null}
            </div>
            <p className="mt-1 text-[11px] text-[#65716B]">
              Categorize operational expenses. Heads referenced in expenses cannot be deleted — deactivate them instead.
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className={ADMIN_LABEL_CLS}>Head Code</label>
                <input
                  required
                  maxLength={24}
                  value={headCode}
                  onChange={(e) => setHeadCode(e.target.value)}
                  placeholder="e.g. EXP-TRN"
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Expense Head Name</label>
                <input
                  required
                  maxLength={120}
                  value={headName}
                  onChange={(e) => setHeadName(e.target.value)}
                  placeholder="e.g. Transportation"
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Description</label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={headDesc}
                  onChange={(e) => setHeadDesc(e.target.value)}
                  placeholder="e.g. Travel and fuel for cemetery visits"
                  className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs focus:border-[#183F32] focus:outline-none"
                />
              </div>
              {editingHead ? (
                <label className="flex items-center gap-2 rounded-lg bg-[#F7F5EF] px-3 py-2 text-xs text-[#1F2623]">
                  <input
                    type="checkbox"
                    checked={headActive}
                    onChange={(e) => setHeadActive(e.target.checked)}
                    className="rounded border-[#D8C7A2] text-[#183F32]"
                  />
                  <span>Active (available for new expense entries)</span>
                </label>
              ) : null}

              <button
                type="submit"
                disabled={headBusy}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#183F32] text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {headBusy ? 'Saving…' : editingHead ? 'Update Expense Head' : 'Create Expense Head'}
              </button>

              <div className="border-t border-[#E6DFD1] pt-3">
                <button
                  type="button"
                  disabled={headBusy}
                  onClick={handleLoadStandardHeads}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[#D8C7A2] bg-[#EFE8D8]/70 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8] disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Load 10 Standard Grave Care Heads
                </button>
                <p className="mt-1 text-center text-[10px] text-[#65716B]">
                  Adds Caretaker Payments, Transportation, Flowers, Cleaning Supplies, Equipment, Marketing, Software, Communication, Office & Miscellaneous.
                </p>
              </div>
            </div>
          </form>

          <div className="overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white lg:col-span-8">
            <div className="border-b border-[#E6DFD1] bg-[#F7F5EF] px-5 py-3.5">
              <h3 className="text-sm font-bold text-[#183F32]">
                Configured Expense Heads ({data.expenseHeads.length})
              </h3>
            </div>
            {data.expenseHeads.length === 0 ? (
              <div className="p-6">
                <AdminEmptyState
                  title="No expense heads created yet"
                  description="Create your first expense category or click 'Load 10 Standard Grave Care Heads' to set up the recommended chart of accounts."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E6DFD1] bg-[#F7F5EF]/60 text-[11px] font-semibold uppercase text-[#65716B]">
                      <th className="px-4 py-3">Code</th>
                      <th className="px-4 py-3">Expense Head</th>
                      <th className="px-4 py-3">Used</th>
                      <th className="px-4 py-3">Total Recorded</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6DFD1]/70">
                    {data.expenseHeads.map((h) => {
                      const usage = usageByHead.get(h.id) || { count: 0, totalPkr: 0, entries: [] };
                      const inUse = usage.count > 0;
                      return (
                        <tr key={h.id} className="hover:bg-[#F7F5EF]/60">
                          <td className="px-4 py-3 font-mono font-semibold text-[#183F32]">
                            {h.code}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[#1F2623]">{h.name}</p>
                            {h.description ? (
                              <p className="text-[11px] text-[#65716B]">{h.description}</p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 tabular-nums text-[#414B47]">
                            {usage.count} entry(ies)
                          </td>
                          <td className="px-4 py-3 font-semibold text-[#1F2623] tabular-nums">
                            {formatPkr(usage.totalPkr)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                                h.active
                                  ? 'border-emerald-200 bg-emerald-50 text-[#183F32]'
                                  : 'border-[#E6DFD1] bg-stone-100 text-stone-600'
                              }`}
                            >
                              {h.active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setHistoryHead(h)}
                                title="View Expense History"
                                className="inline-flex items-center gap-1 rounded-md border border-[#E6DFD1] bg-white px-2 py-1 text-[11px] font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
                              >
                                <History className="h-3 w-3" /> History
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingHead(h);
                                  setHeadCode(h.code);
                                  setHeadName(h.name);
                                  setHeadDesc(h.description || '');
                                  setHeadActive(h.active);
                                }}
                                title="Edit Expense Head"
                                className="rounded-md border border-[#E6DFD1] bg-white p-1.5 text-[#414B47] hover:text-[#183F32]"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await toggleExpenseHeadActive(h.id, !h.active, actor.uid, actor.email);
                                  await onRefresh();
                                  onToast(
                                    h.active
                                      ? `Deactivated "${h.name}". Existing records remain intact.`
                                      : `Activated "${h.name}".`,
                                  );
                                }}
                                className="rounded-md border border-[#D8C7A2] bg-[#F7F5EF] px-2 py-1 text-[11px] font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
                              >
                                {h.active ? 'Deactivate' : 'Activate'}
                              </button>
                              {inUse ? (
                                <span
                                  title="Used in financial records — deactivate instead of deleting"
                                  className="inline-flex items-center gap-1 rounded-md border border-[#E6DFD1] bg-stone-100 px-2 py-1 text-[10px] font-semibold text-stone-500"
                                >
                                  <Lock className="h-3 w-3" /> In Use
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteHead(h)}
                                  title="Delete unused expense head"
                                  className="rounded-md border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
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
      )}

      {/* SUBSECTION B: Add New Expense & Live Expense Ledger */}
      {activeTab === 'entry' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Add New Expense Form (All 11 Fields) */}
          <form
            onSubmit={handleAddExpense}
            className="rounded-2xl border border-[#E6DFD1] bg-white p-5 lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#183F32]">
                <Wallet className="h-4 w-4" /> Add New Expense
              </h3>
              <span className="font-mono text-[11px] font-semibold text-[#65716B]">
                {expenseCode}
              </span>
            </div>

            {activeHeads.length === 0 ? (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                <p className="font-semibold">No active Expense Heads found.</p>
                <p className="mt-1">
                  Open <span className="font-semibold">Manage Expense Heads</span> to create or load the 10 standard Grave Care categories first.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('heads')}
                  className="mt-2.5 rounded-lg bg-[#183F32] px-3 py-1.5 text-xs font-semibold text-[#F7F5EF]"
                >
                  Open Manage Expense Heads
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={ADMIN_LABEL_CLS}>Expense ID</label>
                    <input
                      required
                      maxLength={40}
                      value={expenseCode}
                      onChange={(e) => setExpenseCode(e.target.value)}
                      className={`${ADMIN_INPUT_CLS} font-mono`}
                    />
                  </div>
                  <div>
                    <label className={ADMIN_LABEL_CLS}>Expense Head</label>
                    <select
                      required
                      value={selectedHeadId}
                      onChange={(e) => setSelectedHeadId(e.target.value)}
                      className={ADMIN_INPUT_CLS}
                    >
                      <option value="">Select active head…</option>
                      {activeHeads.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} ({h.code})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={ADMIN_LABEL_CLS}>Expense Amount (PKR)</label>
                    <input
                      required
                      type="number"
                      min={1}
                      max={10000000}
                      value={amountPkr || ''}
                      onChange={(e) => setAmountPkr(Number(e.target.value))}
                      placeholder="e.g. 2500"
                      className={ADMIN_INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={ADMIN_LABEL_CLS}>Expense Date</label>
                    <input
                      required
                      type="date"
                      value={expenseDate}
                      onChange={(e) => setExpenseDate(e.target.value)}
                      className={ADMIN_INPUT_CLS}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={ADMIN_LABEL_CLS}>Payment Method</label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className={ADMIN_INPUT_CLS}
                    >
                      <option value="Cash">Cash</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="JazzCash / EasyPaisa">JazzCash / EasyPaisa</option>
                      <option value="Corporate Card">Corporate Card</option>
                      <option value="Cheque">Cheque</option>
                    </select>
                  </div>
                  <div>
                    <label className={ADMIN_LABEL_CLS}>Paid To</label>
                    <input
                      required
                      maxLength={140}
                      value={paidTo}
                      onChange={(e) => setPaidTo(e.target.value)}
                      placeholder="Vendor, caretaker, supplier…"
                      className={ADMIN_INPUT_CLS}
                    />
                  </div>
                </div>

                <div>
                  <label className={ADMIN_LABEL_CLS}>Reference Number (Voucher / Bill / Transfer #)</label>
                  <input
                    maxLength={80}
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    placeholder="e.g. VCH-2026-014 or IBFT-88412"
                    className={ADMIN_INPUT_CLS}
                  />
                </div>

                <div>
                  <label className={ADMIN_LABEL_CLS}>Description</label>
                  <textarea
                    required
                    rows={2}
                    maxLength={600}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g. Travel expenses for Wadi-e-Hussain cemetery visit"
                    className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs focus:border-[#183F32] focus:outline-none"
                  />
                </div>

                {/* Supporting Receipt / Image / PDF */}
                <div>
                  <label className={ADMIN_LABEL_CLS}>Supporting Receipt (Image or PDF)</label>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#D8C7A2] bg-[#F7F5EF] px-3 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8]">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{receiptFile ? 'Replace Receipt' : 'Upload JPG / PNG / PDF'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        onChange={handleReceiptChange}
                        className="hidden"
                      />
                    </label>
                    {receiptFile ? (
                      <div className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] text-[#183F32]">
                        <span className="truncate font-medium">{receiptFile.fileName}</span>
                        <button
                          type="button"
                          onClick={() => setReceiptFile(null)}
                          className="text-[#65716B] hover:text-rose-700"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : null}
                  </div>
                  {receiptError ? (
                    <p className="mt-1 text-[11px] text-rose-700">{receiptError}</p>
                  ) : null}
                </div>

                {/* Added By & Entry Timestamp metadata */}
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F7F5EF] px-3 py-2 text-[11px] text-[#65716B]">
                  <div>
                    <span className="block text-[10px] font-semibold uppercase">Added By</span>
                    <span className="truncate font-medium text-[#1F2623]">
                      {actor.email || 'Authenticated Admin'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-semibold uppercase">Entry Timestamp</span>
                    <span className="font-medium text-[#1F2623]">Auto (Firestore Server Time)</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={entryBusy}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#183F32] text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {entryBusy ? 'Saving Expense…' : 'Save Expense to Firestore'}
                </button>
              </div>
            )}
          </form>

          {/* Expense Ledger Table */}
          <div className="overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6DFD1] bg-[#F7F5EF] px-4 py-3">
              <h3 className="text-sm font-bold text-[#183F32]">
                Recorded Expenses ({filteredLedger.length})
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={ledgerSearch}
                  onChange={(e) => setLedgerSearch(e.target.value)}
                  placeholder="Search ID, payee, ref…"
                  className="h-8 rounded-lg border border-[#E6DFD1] bg-white px-2.5 text-xs focus:border-[#183F32] focus:outline-none"
                />
                <select
                  value={ledgerHeadFilter}
                  onChange={(e) => setLedgerHeadFilter(e.target.value)}
                  className="h-8 rounded-lg border border-[#E6DFD1] bg-white px-2 text-xs focus:border-[#183F32] focus:outline-none"
                >
                  <option value="all">All Heads</option>
                  {data.expenseHeads.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredLedger.length === 0 ? (
              <div className="p-6">
                <AdminEmptyState
                  title="No expenses recorded yet"
                  description="Expenses saved through the form appear here and feed automatically into Monthly Financial Overview and Profit & Loss reporting."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E6DFD1] bg-[#F7F5EF]/60 text-[10.5px] font-semibold uppercase text-[#65716B]">
                      <th className="px-3 py-2.5">Expense ID & Date</th>
                      <th className="px-3 py-2.5">Head & Details</th>
                      <th className="px-3 py-2.5">Paid To / Method</th>
                      <th className="px-3 py-2.5">Amount</th>
                      <th className="px-3 py-2.5 text-right">Receipt / Del</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6DFD1]/70">
                    {filteredLedger.map((exp) => (
                      <tr key={exp.id} className="hover:bg-[#F7F5EF]/60">
                        <td className="px-3 py-3">
                          <p className="font-mono text-[11px] font-semibold text-[#183F32]">
                            {exp.expenseCode}
                          </p>
                          <p className="text-[11px] text-[#65716B]">{exp.expenseDate}</p>
                        </td>
                        <td className="px-3 py-3">
                          <span className="inline-flex rounded bg-[#EFE8D8] px-1.5 py-0.5 text-[10px] font-semibold text-[#183F32]">
                            {exp.expenseHeadName}
                          </span>
                          <p className="mt-1 font-medium text-[#1F2623]">
                            {exp.description || exp.title}
                          </p>
                          {exp.referenceNumber ? (
                            <p className="font-mono text-[10px] text-[#65716B]">
                              Ref: {exp.referenceNumber}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-3 py-3 text-[#414B47]">
                          <p className="font-medium text-[#1F2623]">{exp.paidTo || '—'}</p>
                          <p className="text-[11px] text-[#65716B]">{exp.paymentMethod}</p>
                          <p className="text-[10px] text-[#65716B]/80">
                            By {exp.addedByEmail || exp.createdBy.slice(0, 8)}
                          </p>
                        </td>
                        <td className="px-3 py-3 font-bold text-[#1F2623] tabular-nums">
                          {formatPkr(exp.amountPkr)}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            {exp.receiptDataUrl ? (
                              <button
                                type="button"
                                onClick={() => setReceiptModal(exp)}
                                title="View Supporting Receipt"
                                className="inline-flex items-center gap-1 rounded-md border border-[#D8C7A2] bg-[#F7F5EF] px-2 py-1 text-[11px] font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
                              >
                                {exp.receiptMimeType === 'application/pdf' ? (
                                  <FileText className="h-3 w-3" />
                                ) : (
                                  <FileImage className="h-3 w-3" />
                                )}
                                Receipt
                              </button>
                            ) : (
                              <span className="text-[10px] text-stone-400">No file</span>
                            )}
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteExpenseEntry(exp.id, actor.uid, actor.email);
                                await onRefresh();
                                onToast(`Deleted expense ${exp.expenseCode}.`);
                              }}
                              title="Delete Expense"
                              className="rounded-md p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBSECTION C: Expense Reports (Daily, Weekly, Monthly, Head Summary, Annual, Receipts) */}
      {activeTab === 'reports' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DFD1] bg-white p-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'daily' as ExpenseReportType, label: 'Daily Expenses' },
                { id: 'weekly' as ExpenseReportType, label: 'Weekly Expenses' },
                { id: 'monthly' as ExpenseReportType, label: 'Monthly Expenses' },
                { id: 'head_summary' as ExpenseReportType, label: 'Expense Head Summary' },
                { id: 'annual' as ExpenseReportType, label: 'Annual Expenses' },
                { id: 'receipts' as ExpenseReportType, label: `Expense Receipts (${receiptsCount})` },
              ].map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setReportType(r.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    reportType === r.id
                      ? 'bg-[#183F32] text-[#F7F5EF]'
                      : 'bg-[#F7F5EF] text-[#414B47] hover:bg-[#EFE8D8]'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleExportActiveReport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8C7A2] bg-white px-3 py-1.5 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
            >
              <Download className="h-3.5 w-3.5" /> Export Report CSV
            </button>
          </div>

          {reportType === 'receipts' ? (
            <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#183F32]">
                <Receipt className="h-4 w-4" /> Supporting Expense Receipts Archive
              </h3>
              {receiptsCount === 0 ? (
                <AdminEmptyState
                  title="No receipts uploaded yet"
                  description="Attach JPG, PNG, WebP, or PDF bills when recording expenses to browse and audit them here."
                />
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {data.expenses
                    .filter((e) => Boolean(e.receiptDataUrl))
                    .map((exp) => (
                      <div
                        key={exp.id}
                        className="flex flex-col justify-between rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/60 p-3.5"
                      >
                        <div>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-mono font-semibold text-[#183F32]">
                              {exp.expenseCode}
                            </span>
                            <span className="text-[#65716B]">{exp.expenseDate}</span>
                          </div>
                          <p className="mt-1 text-xs font-bold text-[#1F2623]">
                            {exp.expenseHeadName} · {formatPkr(exp.amountPkr)}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-[#65716B]">
                            {exp.paidTo || exp.description}
                          </p>
                          {exp.receiptMimeType !== 'application/pdf' && exp.receiptDataUrl ? (
                            <img
                              src={exp.receiptDataUrl}
                              alt={exp.receiptFileName || 'Expense receipt'}
                              className="mt-2.5 h-32 w-full rounded-lg border border-[#E6DFD1] object-cover"
                            />
                          ) : (
                            <div className="mt-2.5 flex h-24 items-center justify-center gap-2 rounded-lg border border-[#E6DFD1] bg-white text-xs font-semibold text-[#183F32]">
                              <FileText className="h-5 w-5" />
                              <span className="max-w-[180px] truncate">
                                {exp.receiptFileName || 'PDF Receipt'}
                              </span>
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setReceiptModal(exp)}
                          className="mt-3 w-full rounded-lg border border-[#D8C7A2] bg-white py-1.5 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
                        >
                          Open Full Receipt
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white">
              {reportRows.length === 0 ? (
                <div className="p-6">
                  <AdminEmptyState
                    title="No expense records for this report"
                    description="Add operational expenses in the ledger to populate Daily, Weekly, Monthly, Expense Head, and Annual reports automatically."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E6DFD1] bg-[#F7F5EF] text-[11px] font-semibold uppercase text-[#65716B]">
                        <th className="px-4 py-3">
                          {reportType === 'head_summary' ? 'Expense Head' : 'Period'}
                        </th>
                        <th className="px-4 py-3">Entries</th>
                        <th className="px-4 py-3">Total Expenses</th>
                        <th className="px-4 py-3">Share of Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6DFD1]/70">
                      {reportRows.map((row) => (
                        <tr key={row.key} className="hover:bg-[#F7F5EF]/60">
                          <td className="px-4 py-3 font-semibold text-[#1F2623]">{row.label}</td>
                          <td className="px-4 py-3 tabular-nums text-[#414B47]">{row.count}</td>
                          <td className="px-4 py-3 font-bold text-[#183F32] tabular-nums">
                            {formatPkr(row.totalPkr)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="h-2 w-32 overflow-hidden rounded-full bg-[#EFE8D8]">
                                <div
                                  className="h-full rounded-full bg-[#183F32]"
                                  style={{ width: `${row.pct}%` }}
                                />
                              </div>
                              <span className="font-semibold tabular-nums text-[#414B47]">
                                {row.pct}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* MODAL: Expense History for Selected Expense Head */}
      {historyHead ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/45 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-2xl rounded-2xl border border-[#E6DFD1] bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E6DFD1] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#183F32]">
                  Expense History — {historyHead.name} ({historyHead.code})
                </h3>
                <p className="text-xs text-[#65716B]">{historyHead.description}</p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryHead(null)}
                className="text-[#65716B] hover:text-[#183F32]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 max-h-80 overflow-y-auto">
              {(usageByHead.get(historyHead.id)?.entries || []).length === 0 ? (
                <p className="py-8 text-center text-xs text-[#65716B]">
                  No expenses recorded under this head yet.
                </p>
              ) : (
                <div className="divide-y divide-[#E6DFD1]/70 text-xs">
                  {(usageByHead.get(historyHead.id)?.entries || []).map((e) => (
                    <div key={e.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div>
                        <p className="font-semibold text-[#1F2623]">
                          {e.expenseCode} · {e.description || e.title}
                        </p>
                        <p className="text-[11px] text-[#65716B]">
                          {e.expenseDate} · Paid to {e.paidTo || '—'} ({e.paymentMethod})
                        </p>
                      </div>
                      <span className="font-bold text-[#183F32] tabular-nums">
                        {formatPkr(e.amountPkr)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-[#E6DFD1] pt-3 text-xs">
              <span className="font-semibold text-[#183F32]">
                Total: {formatPkr(usageByHead.get(historyHead.id)?.totalPkr || 0)}
              </span>
              <button
                type="button"
                onClick={() => setHistoryHead(null)}
                className="rounded-lg bg-[#183F32] px-4 py-1.5 font-semibold text-[#F7F5EF]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* MODAL: Supporting Receipt Viewer */}
      {receiptModal && receiptModal.receiptDataUrl ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/55 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-2xl rounded-2xl border border-[#E6DFD1] bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E6DFD1] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#183F32]">
                  Receipt — {receiptModal.expenseCode} ({receiptModal.expenseHeadName})
                </h3>
                <p className="text-xs text-[#65716B]">
                  {receiptModal.receiptFileName} · {formatPkr(receiptModal.amountPkr)} ·{' '}
                  {receiptModal.expenseDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                className="text-[#65716B] hover:text-[#183F32]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 flex max-h-[65vh] items-center justify-center overflow-auto rounded-xl bg-[#F7F5EF] p-3">
              {receiptModal.receiptMimeType === 'application/pdf' ? (
                <iframe
                  title={receiptModal.receiptFileName || 'PDF Receipt'}
                  src={receiptModal.receiptDataUrl}
                  className="h-[55vh] w-full rounded-lg border border-[#E6DFD1]"
                />
              ) : (
                <img
                  src={receiptModal.receiptDataUrl}
                  alt={receiptModal.receiptFileName || 'Supporting Receipt'}
                  className="max-h-[60vh] rounded-lg object-contain"
                />
              )}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <a
                href={receiptModal.receiptDataUrl}
                download={receiptModal.receiptFileName || `${receiptModal.expenseCode}-receipt`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8C7A2] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#183F32]"
              >
                <Download className="h-3.5 w-3.5" /> Download Receipt
              </a>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                className="rounded-lg bg-[#183F32] px-4 py-1.5 text-xs font-semibold text-[#F7F5EF]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
