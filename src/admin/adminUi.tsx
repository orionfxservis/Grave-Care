import React from 'react';
import { AccountStatus, BookingStatus, PaymentStatus, VerificationStatus } from '../types/app';

export function formatPkr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `PKR ${safe.toLocaleString('en-PK')}`;
}

export function exportRowsToCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function AccountStatusBadge({ status }: { status?: AccountStatus }) {
  const s = status || 'pending';
  const styles: Record<AccountStatus, { bg: string; text: string; dot: string; label: string }> = {
    approved: {
      bg: 'bg-emerald-50 border-emerald-200',
      text: 'text-emerald-800',
      dot: 'bg-emerald-500',
      label: 'Approved',
    },
    pending: {
      bg: 'bg-amber-50 border-amber-200',
      text: 'text-amber-800',
      dot: 'bg-amber-500',
      label: 'Pending',
    },
    rejected: {
      bg: 'bg-rose-50 border-rose-200',
      text: 'text-rose-800',
      dot: 'bg-rose-500',
      label: 'Rejected',
    },
    info_requested: {
      bg: 'bg-sky-50 border-sky-200',
      text: 'text-sky-800',
      dot: 'bg-sky-500',
      label: 'Info Requested',
    },
    suspended: {
      bg: 'bg-stone-100 border-stone-300',
      text: 'text-stone-800',
      dot: 'bg-stone-600',
      label: 'Suspended',
    },
  };
  const cfg = styles[s] || styles.pending;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${cfg.bg} ${cfg.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

export function GraveStatusBadge({ status }: { status: VerificationStatus }) {
  const map: Record<VerificationStatus, { cls: string; label: string }> = {
    verified: { cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', label: 'Verified' },
    pending_verification: { cls: 'bg-amber-50 text-amber-800 border-amber-200', label: 'Pending' },
    under_review: { cls: 'bg-sky-50 text-sky-800 border-sky-200', label: 'Under Review' },
    additional_documents_required: {
      cls: 'bg-orange-50 text-orange-800 border-orange-200',
      label: 'Docs Needed',
    },
    rejected: { cls: 'bg-rose-50 text-rose-800 border-rose-200', label: 'Rejected' },
  };
  const cfg = map[status] || map.pending_verification;
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const isDone = status === 'service_completed' || status === 'photos_uploaded';
  const isCancel = status === 'cancelled';
  const cls = isDone
    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
    : isCancel
      ? 'bg-rose-50 text-rose-800 border-rose-200'
      : 'bg-amber-50 text-amber-800 border-amber-200';
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus | string }) {
  const isPaid = status === 'successful' || status === 'paid';
  const isBad = status === 'failed' || status === 'refunded' || status === 'partially_refunded';
  const cls = isPaid
    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
    : isBad
      ? 'bg-rose-50 text-rose-800 border-rose-200'
      : 'bg-amber-50 text-amber-800 border-amber-200';
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function AdminEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D8C7A2] bg-[#F7F5EF]/70 px-6 py-10 text-center">
      <p className="text-sm font-semibold text-[#183F32]">{title}</p>
      <p className="mt-1 max-w-md text-xs text-[#65716B]">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function AdminPagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (nextPage: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= pageSize) return null;
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6DFD1] bg-[#F7F5EF]/60 px-4 py-2.5 text-xs text-[#414B47]">
      <span className="tabular-nums">
        Showing <strong className="text-[#183F32]">{startIdx}–{endIdx}</strong> of{' '}
        <strong className="text-[#183F32]">{totalItems}</strong> records
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          className="rounded-md border border-[#E6DFD1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#183F32] hover:bg-[#EFE8D8] disabled:opacity-40"
        >
          Previous
        </button>
        <span className="px-2 text-[11px] font-semibold text-[#183F32] tabular-nums">
          Page {safePage} of {totalPages}
        </span>
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          className="rounded-md border border-[#E6DFD1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#183F32] hover:bg-[#EFE8D8] disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}

export const ADMIN_INPUT_CLS =
  'h-9 w-full rounded-lg border border-[#E6DFD1] bg-white px-3 text-[13px] text-[#1F2623] placeholder:text-[#65716B]/70 focus:border-[#183F32] focus:outline-none focus:ring-2 focus:ring-[#183F32]/15';

export const ADMIN_LABEL_CLS = 'mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#65716B]';

export const PRESET_ADMIN_IMAGES = [
  {
    label: 'Grave After Care',
    url: './src/assets/images/grave_after_care_1798215663699.jpg',
  },
  {
    label: 'Floral Offering',
    url: './src/assets/images/grave_flower_offering_1798215664341.jpg',
  },
  {
    label: 'Cemetery Garden',
    url: './src/assets/images/grave_care_hero_garden_1798215664089.jpg',
  },
  {
    label: 'Before Maintenance',
    url: './src/assets/images/grave_before_care_1798215663976.jpg',
  },
];

export async function compressAdminImageFile(file: File, maxWidth = 720, quality = 0.78): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP image.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image file must be 5 MB or smaller.');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas compression unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length > 240000) {
          resolve(canvas.toDataURL('image/jpeg', 0.6));
        } else {
          resolve(dataUrl);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export async function prepareExpenseReceiptFile(file: File): Promise<{
  fileName: string;
  mimeType: string;
  dataUrl: string;
}> {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  if (!allowed.includes(file.type)) {
    throw new Error('Receipts must be JPG, PNG, WebP, or PDF.');
  }
  if (file.type === 'application/pdf') {
    if (file.size > 280 * 1024) {
      throw new Error('PDF receipt must be 280 KB or smaller for secure Firestore attachment.');
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read PDF file.'));
      reader.onload = () => resolve(String(reader.result || ''));
      reader.readAsDataURL(file);
    });
    if (dataUrl.length > 410000) {
      throw new Error('Encoded PDF exceeds attachment size limit.');
    }
    return { fileName: file.name.slice(0, 160), mimeType: 'application/pdf', dataUrl };
  }
  const compressed = await compressAdminImageFile(file, 900, 0.78);
  return {
    fileName: file.name.slice(0, 160),
    mimeType: 'image/jpeg',
    dataUrl: compressed,
  };
}

