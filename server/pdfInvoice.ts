export interface PdfInvoiceInput {
  invoiceNumber: string;
  bookingRef: string;
  graveCode: string;
  customerName: string;
  customerEmail: string;
  countryOfResidence: string;
  deceasedName: string;
  cemeteryName: string;
  cemeteryAddress: string;
  city: string;
  sessionDate: string;
  timeSlot: string;
  items: { name: string; pricePkr: number }[];
  subtotalPkr: number;
  additionalChargesPkr: number;
  additionalChargesLabel: string;
  taxPkr: number;
  discountPkr: number;
  totalPkr: number;
  currency: 'PKR' | 'GBP' | 'USD' | 'AED';
  transactionRef: string;
  paymentDate: string;
  paymentStatus: string;
  paymentMethodLabel: string;
  isSimulated: boolean;
}

function escapePdfText(input: string): string {
  return String(input ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .slice(0, 110);
}

function formatAmount(pkr: number, currency: 'PKR' | 'GBP' | 'USD' | 'AED'): string {
  const safe = Math.round(Number(pkr) || 0);
  if (currency === 'PKR') {
    return `PKR ${safe.toLocaleString('en-US')}`;
  }
  const rates: Record<'GBP' | 'USD' | 'AED', number> = {
    GBP: 0.0028,
    USD: 0.0036,
    AED: 0.0132,
  };
  const symbols: Record<'GBP' | 'USD' | 'AED', string> = {
    GBP: 'GBP ',
    USD: 'USD ',
    AED: 'AED ',
  };
  const conv = Math.round(safe * rates[currency]);
  return `${symbols[currency]}${conv} (PKR ${safe.toLocaleString('en-US')})`;
}

/**
 * Generates a valid, standards-compliant single-page PDF 1.4 binary buffer
 * with zero external dependencies for immediate mobile download.
 */
export function buildInvoicePdfBuffer(inv: PdfInvoiceInput): Buffer {
  const ops: string[] = [];

  // Header band (Deep Forest Green #183F32 => 0.094 0.247 0.196)
  ops.push('0.094 0.247 0.196 rg 0 732 612 110 re f');
  // Warm Beige accent rule (#D8C7A2 => 0.847 0.780 0.635)
  ops.push('0.847 0.780 0.635 rg 0 726 612 6 re f');

  const drawText = (
    text: string,
    x: number,
    y: number,
    size: number,
    bold = false,
    color = '0.12 0.15 0.14',
  ) => {
    const font = bold ? '/F2' : '/F1';
    ops.push(`BT ${font} ${size} Tf ${color} rg 1 0 0 1 ${x} ${y} Tm (${escapePdfText(text)}) Tj ET`);
  };

  // Header Brand Text
  drawText('GRAVE CARE PAKISTAN', 46, 800, 18, true, '0.969 0.961 0.937');
  drawText('Care, Respect & Remembrance - Karachi, Pakistan', 46, 780, 10, false, '0.847 0.780 0.635');
  drawText(
    inv.isSimulated ? 'OFFICIAL SERVICE INVOICE (DEV SIMULATION)' : 'OFFICIAL SERVICE INVOICE',
    46,
    756,
    9,
    true,
    '0.969 0.961 0.937',
  );

  // Invoice Meta Right Column
  drawText(`Invoice #: ${inv.invoiceNumber}`, 360, 800, 10, true, '0.969 0.961 0.937');
  drawText(`Booking ID: ${inv.bookingRef}`, 360, 784, 9, false, '0.969 0.961 0.937');
  drawText(`Payment Date: ${inv.paymentDate}`, 360, 769, 9, false, '0.847 0.780 0.635');
  drawText(`Status: ${inv.paymentStatus.toUpperCase()}`, 360, 754, 9, true, '0.847 0.780 0.635');

  // Customer & Grave Summary Box
  ops.push('0.969 0.961 0.937 rg 46 588 520 116 re f');
  ops.push('0.90 0.87 0.82 RG 0.75 w 46 588 520 116 re S');

  drawText('CUSTOMER DETAILS', 60, 686, 9, true, '0.094 0.247 0.196');
  drawText(inv.customerName, 60, 670, 10.5, true);
  drawText(inv.customerEmail, 60, 655, 9, false, '0.25 0.29 0.28');
  drawText(`Residence: ${inv.countryOfResidence}`, 60, 641, 9, false, '0.25 0.29 0.28');
  drawText(`Method: ${inv.paymentMethodLabel}`, 60, 623, 9, false, '0.25 0.29 0.28');
  drawText(`Transaction Ref: ${inv.transactionRef}`, 60, 608, 9, true, '0.094 0.247 0.196');

  drawText('GRAVE & CEMETERY DETAILS', 310, 686, 9, true, '0.094 0.247 0.196');
  drawText(`Deceased: ${inv.deceasedName}`, 310, 670, 10, true);
  drawText(`Grave ID: ${inv.graveCode}`, 310, 655, 9, true, '0.094 0.247 0.196');
  drawText(inv.cemeteryName, 310, 641, 9, false, '0.25 0.29 0.28');
  drawText(inv.cemeteryAddress.slice(0, 48), 310, 627, 8.5, false, '0.35 0.40 0.38');
  drawText(`Session: ${inv.sessionDate}`, 310, 611, 9, false, '0.25 0.29 0.28');
  drawText(`Time Slot: ${inv.timeSlot}`, 310, 597, 8.5, false, '0.25 0.29 0.28');

  // Services Table Header
  let y = 556;
  ops.push(`0.094 0.247 0.196 rg 46 ${y - 6} 520 22 re f`);
  drawText('SELECTED MAINTENANCE SERVICES', 60, y, 9, true, '0.969 0.961 0.937');
  drawText('AMOUNT', 440, y, 9, true, '0.969 0.961 0.937');

  y -= 24;
  for (const item of inv.items.slice(0, 10)) {
    drawText(item.name, 60, y, 10, false);
    drawText(formatAmount(item.pricePkr, inv.currency), 410, y, 9.5, false);
    ops.push(`0.92 0.90 0.85 RG 0.5 w 46 ${y - 7} m 566 ${y - 7} l S`);
    y -= 22;
  }

  // Breakdown totals
  y -= 10;
  const drawTotalRow = (label: string, value: string, bold = false, accent = false) => {
    drawText(
      label.slice(0, 56),
      60,
      y,
      bold ? 11 : 9.5,
      bold,
      accent ? '0.094 0.247 0.196' : '0.25 0.29 0.28',
    );
    drawText(value, 410, y, bold ? 11 : 9.5, bold, accent ? '0.094 0.247 0.196' : '0.12 0.15 0.14');
    y -= 18;
  };

  drawTotalRow('Services Subtotal:', formatAmount(inv.subtotalPkr, inv.currency));
  if (inv.additionalChargesPkr > 0) {
    drawTotalRow(
      `${(inv.additionalChargesLabel || 'Additional Charges').slice(0, 52)}:`,
      formatAmount(inv.additionalChargesPkr, inv.currency),
    );
  }
  drawTotalRow('Applicable Tax (5% SST):', formatAmount(inv.taxPkr, inv.currency));
  if (inv.discountPkr > 0) {
    drawTotalRow('Family Discount:', `- ${formatAmount(inv.discountPkr, inv.currency)}`);
  }

  ops.push(`0.094 0.247 0.196 RG 1.2 w 46 ${y + 8} m 566 ${y + 8} l S`);
  y -= 8;
  drawTotalRow('TOTAL PAYABLE:', formatAmount(inv.totalPkr, inv.currency), true, true);

  // Compliance & Footer Note
  ops.push('0.969 0.961 0.937 rg 46 84 520 56 re f');
  ops.push('0.847 0.780 0.635 RG 0.75 w 46 84 520 56 re S');
  drawText('SECURITY & RECORD RETENTION NOTICE', 60, 124, 8.5, true, '0.094 0.247 0.196');
  drawText(
    'No raw card numbers are stored by Grave Care. Invoices and payment records are retained',
    60,
    110,
    8,
    false,
    '0.30 0.35 0.33',
  );
  drawText(
    'in accordance with financial audit obligations. All cemetery photographs remain private.',
    60,
    97,
    8,
    false,
    '0.30 0.35 0.33',
  );
  drawText(
    'Grave Care Customer Support | Karachi, Pakistan | gravecaresupport@gmail.com',
    46,
    52,
    8,
    false,
    '0.45 0.50 0.47',
  );

  const streamContent = ops.join('\n');
  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj',
    `6 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream\nendobj`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${obj}\n`;
  }
  const xrefStart = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return Buffer.from(pdf, 'utf8');
}
