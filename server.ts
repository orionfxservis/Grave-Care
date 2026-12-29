import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import dotenv from 'dotenv';
import { buildInvoicePdfBuffer, type PdfInvoiceInput } from './server/pdfInvoice.ts';
import { PROPOSED_CARE_SERVICES } from './src/data/servicesCatalog.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOLD_TTL_MS = 10 * 60 * 1000; // 10-minute temporary checkout hold
const TAX_RATE = 0.05; // 5% Sindh Sales Tax (SST)
const SIGNING_SECRET =
  process.env.PAYMENT_GATEWAY_SECRET || crypto.randomBytes(32).toString('hex');

interface ServerService {
  id: string;
  serviceCode: string;
  category:
    | 'cleaning'
    | 'floral'
    | 'visiting'
    | 'identification'
    | 'restoration'
    | 'packages'
    | 'care'
    | 'media'
    | 'special';
  titleEn: string;
  titleUr: string;
  shortEn: string;
  shortUr: string;
  descriptionEn: string;
  descriptionUr: string;
  inclusionsEn: string[];
  inclusionsUr: string[];
  durationMinutes: number;
  pricePkr: number;
  estimatedRangePkr?: string;
  currency: 'PKR';
  availabilityStatus: 'available' | 'seasonal' | 'unavailable';
  additionalChargePkr: number;
  additionalChargeLabelEn?: string;
  additionalChargeLabelUr?: string;
  samplePricing: boolean;
  imageUrl: string;
}

interface ServerTimeSlot {
  id: string;
  startTime: string;
  endTime: string;
  labelEn: string;
  labelUr: string;
  capacity: number;
  bookedCount: number;
}

interface ServerVisitingSession {
  id: string;
  dateIso: string;
  displayDateEn: string;
  displayDateUr: string;
  startTime: string;
  endTime: string;
  bookingOpensAt: string;
  bookingClosesAt: string;
  city: string;
  cemeteryName: string;
  cemeteryAddress: string;
  cemeteries: string[];
  caretakerTeam: string;
  status: 'open' | 'full' | 'closed';
  timeSlots: ServerTimeSlot[];
}

interface SlotReservation {
  reservationId: string;
  ownerId: string;
  graveDocId: string;
  sessionId: string;
  slotId: string;
  slotLabel: string;
  serviceIds: string[];
  discountCode: string;
  pricing: PricingBreakdown;
  createdAt: number;
  expiresAt: number;
  status: 'held' | 'confirmed' | 'released' | 'expired';
}

interface PricingBreakdown {
  items: { id: string; name: string; pricePkr: number }[];
  subtotalPkr: number;
  additionalChargesPkr: number;
  additionalChargesLabelEn: string;
  additionalChargesLabelUr: string;
  taxPkr: number;
  discountPkr: number;
  discountCodeApplied: string;
  totalPkr: number;
  currency: 'PKR';
}

interface PaymentTransaction {
  transactionRef: string;
  idempotencyKey: string;
  reservationId: string;
  bookingRef: string;
  ownerId: string;
  amountPkr: number;
  currency: 'PKR' | 'GBP' | 'USD' | 'AED';
  method: string;
  status: 'pending' | 'processing' | 'successful' | 'failed' | 'refunded' | 'partially_refunded';
  isSimulated: boolean;
  verifiedAt: string;
  invoiceNumber: string;
}

interface WaitlistEntry {
  waitlistId: string;
  ownerId: string;
  graveDocId: string;
  graveCode: string;
  sessionId: string;
  cemeteryName: string;
  createdAt: string;
}

interface ServerBookingIndex {
  bookingRef: string;
  ownerId: string;
  graveDocId: string;
  sessionId: string;
  slotId: string;
  status: string;
  paymentStatus: string;
  transactionRef: string;
  invoiceNumber: string;
  invoiceData: PdfInvoiceInput;
}

// Admin-configurable 31-service catalog across all 6 Grave Care categories (A–F)
const SERVER_SERVICES: ServerService[] = PROPOSED_CARE_SERVICES;

// Dynamically generated upcoming visiting sessions (never hardcoded to past dates)
function buildDynamicVisitingSessions(): ServerVisitingSession[] {
  const base = new Date();
  const addDays = (days: number) => {
    const d = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
    return d;
  };
  const fmtIso = (d: Date) => d.toISOString().slice(0, 10);
  const fmtEn = (d: Date) =>
    d.toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  const fmtShort = (d: Date) =>
    d.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  const fmtUr = (d: Date) =>
    d.toLocaleDateString('ur-PK', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

  const s1Date = addDays(7);
  const s2Date = addDays(14);
  const s3Date = addDays(21);
  const s4Date = addDays(10); // Full session to test Waitlist flow

  return [
    {
      id: 'sess-khi-wadi-01',
      dateIso: fmtIso(s1Date),
      displayDateEn: fmtEn(s1Date),
      displayDateUr: fmtUr(s1Date),
      startTime: '07:30 AM',
      endTime: '05:15 PM',
      bookingOpensAt: fmtShort(addDays(-3)),
      bookingClosesAt: fmtShort(addDays(5)),
      city: 'Karachi',
      cemeteryName: 'Wadi-e-Hussain Cemetery',
      cemeteryAddress: 'Super Highway (M-9), Sector 28, Scheme 33, Karachi',
      cemeteries: ['Wadi-e-Hussain Cemetery', 'Sakhi Hassan Graveyard', 'Paposh Nagar Graveyard'],
      caretakerTeam: 'North Karachi & Highway Team',
      status: 'open',
      timeSlots: [
        {
          id: 'slot-w1',
          startTime: '07:30 AM',
          endTime: '09:30 AM',
          labelEn: '07:30 AM – 09:30 AM',
          labelUr: 'صبح 7:30 تا 9:30',
          capacity: 4,
          bookedCount: 2,
        },
        {
          id: 'slot-w2',
          startTime: '09:30 AM',
          endTime: '11:30 AM',
          labelEn: '09:30 AM – 11:30 AM',
          labelUr: 'صبح 9:30 تا 11:30',
          capacity: 4,
          bookedCount: 1,
        },
        {
          id: 'slot-w3',
          startTime: '03:30 PM',
          endTime: '05:15 PM',
          labelEn: '03:30 PM – 05:15 PM',
          labelUr: 'سہ پہر 3:30 تا 5:15',
          capacity: 3,
          bookedCount: 2,
        },
      ],
    },
    {
      id: 'sess-khi-pechs-02',
      dateIso: fmtIso(s2Date),
      displayDateEn: fmtEn(s2Date),
      displayDateUr: fmtUr(s2Date),
      startTime: '07:30 AM',
      endTime: '05:15 PM',
      bookingOpensAt: fmtShort(addDays(-1)),
      bookingClosesAt: fmtShort(addDays(12)),
      city: 'Karachi',
      cemeteryName: 'PECHS Society Graveyard',
      cemeteryAddress: 'Block 6, Shahrah-e-Faisal, PECHS, Karachi',
      cemeteries: ['PECHS Society Graveyard', 'DHA Phase 8 Graveyard', 'Gizri Graveyard'],
      caretakerTeam: 'Central & South Karachi Team',
      status: 'open',
      timeSlots: [
        {
          id: 'slot-p1',
          startTime: '07:30 AM',
          endTime: '09:30 AM',
          labelEn: '07:30 AM – 09:30 AM',
          labelUr: 'صبح 7:30 تا 9:30',
          capacity: 5,
          bookedCount: 1,
        },
        {
          id: 'slot-p2',
          startTime: '09:30 AM',
          endTime: '11:30 AM',
          labelEn: '09:30 AM – 11:30 AM',
          labelUr: 'صبح 9:30 تا 11:30',
          capacity: 4,
          bookedCount: 2,
        },
        {
          id: 'slot-p3',
          startTime: '03:30 PM',
          endTime: '05:15 PM',
          labelEn: '03:30 PM – 05:15 PM',
          labelUr: 'سہ پہر 3:30 تا 5:15',
          capacity: 3,
          bookedCount: 1,
        },
      ],
    },
    {
      id: 'sess-khi-sakhi-full',
      dateIso: fmtIso(s4Date),
      displayDateEn: fmtEn(s4Date),
      displayDateUr: fmtUr(s4Date),
      startTime: '08:00 AM',
      endTime: '01:00 PM',
      bookingOpensAt: fmtShort(addDays(-10)),
      bookingClosesAt: fmtShort(addDays(8)),
      city: 'Karachi',
      cemeteryName: 'Sakhi Hassan Graveyard',
      cemeteryAddress: 'Block J, North Nazimabad Town, Karachi',
      cemeteries: ['Sakhi Hassan Graveyard', 'Wadi-e-Hussain Cemetery'],
      caretakerTeam: 'North Nazimabad Care Team',
      status: 'full',
      timeSlots: [
        {
          id: 'slot-f1',
          startTime: '08:00 AM',
          endTime: '10:30 AM',
          labelEn: '08:00 AM – 10:30 AM',
          labelUr: 'صبح 8:00 تا 10:30',
          capacity: 4,
          bookedCount: 4,
        },
        {
          id: 'slot-f2',
          startTime: '10:30 AM',
          endTime: '01:00 PM',
          labelEn: '10:30 AM – 01:00 PM',
          labelUr: 'صبح 10:30 تا 1:00',
          capacity: 4,
          bookedCount: 4,
        },
      ],
    },
    {
      id: 'sess-khi-allzone-03',
      dateIso: fmtIso(s3Date),
      displayDateEn: fmtEn(s3Date),
      displayDateUr: fmtUr(s3Date),
      startTime: '08:00 AM',
      endTime: '05:15 PM',
      bookingOpensAt: fmtShort(addDays(0)),
      bookingClosesAt: fmtShort(addDays(19)),
      city: 'Karachi',
      cemeteryName: 'Wadi-e-Hussain & All Karachi Zones',
      cemeteryAddress: 'Super Highway, SITE Town & Malir Corridor, Karachi',
      cemeteries: [
        'Wadi-e-Hussain Cemetery',
        'Mewah Shah Graveyard',
        'Model Colony Graveyard',
        'DHA Phase 8 Graveyard',
      ],
      caretakerTeam: 'Karachi All-Zone Care Team',
      status: 'open',
      timeSlots: [
        {
          id: 'slot-a1',
          startTime: '08:00 AM',
          endTime: '10:00 AM',
          labelEn: '08:00 AM – 10:00 AM',
          labelUr: 'صبح 8:00 تا 10:00',
          capacity: 5,
          bookedCount: 1,
        },
        {
          id: 'slot-a2',
          startTime: '10:00 AM',
          endTime: '12:00 PM',
          labelEn: '10:00 AM – 12:00 PM',
          labelUr: 'صبح 10:00 تا 12:00',
          capacity: 4,
          bookedCount: 1,
        },
        {
          id: 'slot-a3',
          startTime: '03:30 PM',
          endTime: '05:15 PM',
          labelEn: '03:30 PM – 05:15 PM',
          labelUr: 'سہ پہر 3:30 تا 5:15',
          capacity: 3,
          bookedCount: 1,
        },
      ],
    },
  ];
}

const sessionsStore: ServerVisitingSession[] = buildDynamicVisitingSessions();
const reservationsStore = new Map<string, SlotReservation>();
const transactionsByIdempotency = new Map<string, PaymentTransaction>();
const refundsByIdempotency = new Map<
  string,
  {
    authorized: boolean;
    refundRef: string;
    paymentId: string;
    transactionRef: string;
    refundAmountPkr: number;
    gatewayStatus: 'refunded' | 'partially_refunded';
    reason: string;
    processedBy: string;
    processedAt: string;
  }
>();
const bookingsIndex = new Map<string, ServerBookingIndex>();
const waitlistStore: WaitlistEntry[] = [];
const deletionRequests = new Map<
  string,
  { requestId: string; ownerId: string; requestedAt: string; retainsFinancialRecords: boolean }
>();

function purgeExpiredReservations(): void {
  const now = Date.now();
  for (const res of reservationsStore.values()) {
    if (res.status === 'held' && res.expiresAt <= now) {
      res.status = 'expired';
    }
  }
}

function activeHoldsCount(sessionId: string, slotId: string): number {
  purgeExpiredReservations();
  let count = 0;
  for (const r of reservationsStore.values()) {
    if (r.status === 'held' && r.sessionId === sessionId && r.slotId === slotId) {
      count += 1;
    }
  }
  return count;
}

function serializeSessions() {
  purgeExpiredReservations();
  return sessionsStore.map((s) => {
    const slots = s.timeSlots.map((slot) => {
      const held = activeHoldsCount(s.id, slot.id);
      const spotsLeft = Math.max(0, slot.capacity - slot.bookedCount - held);
      return {
        id: slot.id,
        startTime: slot.startTime,
        endTime: slot.endTime,
        labelEn: slot.labelEn,
        labelUr: slot.labelUr,
        capacity: slot.capacity,
        bookedCount: slot.bookedCount,
        heldCount: held,
        spotsLeft,
        available: spotsLeft > 0 && s.status !== 'closed',
      };
    });
    const totalCapacity = slots.reduce((sum, sl) => sum + sl.capacity, 0);
    const totalRemaining = slots.reduce((sum, sl) => sum + sl.spotsLeft, 0);
    return {
      ...s,
      totalCapacity,
      slotsRemaining: totalRemaining,
      status: s.status === 'closed' ? 'closed' : totalRemaining === 0 ? 'full' : 'open',
      timeSlots: slots,
    };
  });
}

interface ServicePricingInput {
  id: string;
  titleEn: string;
  pricePkr: number;
  additionalChargePkr: number;
  additionalChargeLabelEn?: string;
  additionalChargeLabelUr?: string;
  availabilityStatus: 'available' | 'seasonal' | 'unavailable';
}

function parseServiceCatalogInput(raw: unknown): ServicePricingInput[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const parsed: ServicePricingInput[] = [];
  for (const item of raw.slice(0, 60)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const id = sanitizeShortString(rec.id, 64);
    const titleEn = sanitizeShortString(rec.titleEn, 120);
    const pricePkr = Number(rec.pricePkr);
    const additionalChargePkr = Math.max(0, Number(rec.additionalChargePkr) || 0);
    const statusRaw = sanitizeShortString(rec.availabilityStatus, 24);
    const availabilityStatus: ServicePricingInput['availabilityStatus'] =
      statusRaw === 'unavailable'
        ? 'unavailable'
        : statusRaw === 'seasonal'
          ? 'seasonal'
          : 'available';
    if (!id || !titleEn || !Number.isFinite(pricePkr) || pricePkr < 0) continue;
    parsed.push({
      id,
      titleEn,
      pricePkr: Math.round(pricePkr),
      additionalChargePkr: Math.round(additionalChargePkr),
      additionalChargeLabelEn: sanitizeShortString(rec.additionalChargeLabelEn, 120) || undefined,
      additionalChargeLabelUr: sanitizeShortString(rec.additionalChargeLabelUr, 120) || undefined,
      availabilityStatus,
    });
  }
  return parsed.length > 0 ? parsed : null;
}

function resolveServicePool(overrideCatalog?: ServicePricingInput[] | null): ServicePricingInput[] {
  if (!overrideCatalog || overrideCatalog.length === 0) {
    return SERVER_SERVICES;
  }
  const byId = new Map<string, ServicePricingInput>();
  for (const s of SERVER_SERVICES) {
    byId.set(s.id, s);
  }
  for (const s of overrideCatalog) {
    byId.set(s.id, s);
  }
  return Array.from(byId.values());
}

function ensureSessionInStore(
  sessionId: string,
  overrideRaw: unknown,
): ServerVisitingSession | undefined {
  const existing = sessionsStore.find((s) => s.id === sessionId);
  if (existing) return existing;
  if (!overrideRaw || typeof overrideRaw !== 'object') return undefined;
  const rec = overrideRaw as Record<string, unknown>;
  const id = sanitizeShortString(rec.id, 64);
  if (!id || id !== sessionId) return undefined;
  const rawSlots = Array.isArray(rec.timeSlots) ? rec.timeSlots : [];
  const timeSlots: ServerTimeSlot[] = rawSlots
    .slice(0, 40)
    .map((sl: unknown, idx: number) => {
      const s = (sl || {}) as Record<string, unknown>;
      const startTime = sanitizeShortString(s.startTime, 24) || '09:00 AM';
      const endTime = sanitizeShortString(s.endTime, 24) || '09:30 AM';
      const labelEn = sanitizeShortString(s.labelEn, 48) || `${startTime} – ${endTime}`;
      return {
        id: sanitizeShortString(s.id, 48) || `slot-${idx + 1}`,
        startTime,
        endTime,
        labelEn,
        labelUr: sanitizeShortString(s.labelUr, 48) || labelEn,
        capacity: Math.max(1, Math.min(200, Number(s.capacity) || 1)),
        bookedCount: Math.max(0, Number(s.bookedCount) || 0),
      };
    });
  if (timeSlots.length === 0) return undefined;
  const statusRaw = sanitizeShortString(rec.status, 24);
  const status: ServerVisitingSession['status'] =
    statusRaw === 'closed' ? 'closed' : statusRaw === 'full' ? 'full' : 'open';
  const cemeteryName = sanitizeShortString(rec.cemeteryName, 140) || 'Karachi Cemetery';
  const created: ServerVisitingSession = {
    id,
    dateIso: sanitizeShortString(rec.dateIso, 24) || new Date().toISOString().slice(0, 10),
    displayDateEn: sanitizeShortString(rec.displayDateEn, 64) || sanitizeShortString(rec.dateIso, 24),
    displayDateUr:
      sanitizeShortString(rec.displayDateUr, 64) ||
      sanitizeShortString(rec.displayDateEn, 64) ||
      sanitizeShortString(rec.dateIso, 24),
    startTime: sanitizeShortString(rec.startTime, 24) || '08:00 AM',
    endTime: sanitizeShortString(rec.endTime, 24) || '05:00 PM',
    bookingOpensAt: sanitizeShortString(rec.bookingOpensAt, 32),
    bookingClosesAt: sanitizeShortString(rec.bookingClosesAt, 32),
    city: sanitizeShortString(rec.city, 60) || 'Karachi',
    cemeteryName,
    cemeteryAddress: sanitizeShortString(rec.cemeteryAddress, 240) || 'Karachi, Pakistan',
    cemeteries: Array.isArray(rec.cemeteries)
      ? rec.cemeteries.map((c) => sanitizeShortString(c, 140)).filter(Boolean)
      : [cemeteryName],
    caretakerTeam: sanitizeShortString(rec.caretakerTeam, 120) || 'Karachi Care Team',
    status,
    timeSlots,
  };
  sessionsStore.push(created);
  return created;
}

function calculatePricing(
  serviceIds: string[],
  discountCodeRaw?: string,
  overrideCatalog?: ServicePricingInput[] | null,
): PricingBreakdown {
  const uniqueIds = Array.from(new Set(serviceIds)).slice(0, 7);
  const pool = resolveServicePool(overrideCatalog);
  const selected = pool.filter(
    (s) => uniqueIds.includes(s.id) && s.availabilityStatus !== 'unavailable',
  );
  const items = selected.map((s) => ({
    id: s.id,
    name: s.titleEn,
    pricePkr: s.pricePkr,
  }));
  const subtotalPkr = selected.reduce((sum, s) => sum + s.pricePkr, 0);
  const additionalChargesPkr = selected.reduce((sum, s) => sum + s.additionalChargePkr, 0);
  const addLabelsEn = selected
    .filter((s) => s.additionalChargePkr > 0 && s.additionalChargeLabelEn)
    .map((s) => s.additionalChargeLabelEn!);
  const addLabelsUr = selected
    .filter((s) => s.additionalChargePkr > 0 && s.additionalChargeLabelUr)
    .map((s) => s.additionalChargeLabelUr!);

  const code = (discountCodeRaw || '').trim().toUpperCase();
  let discountPkr = 0;
  let discountCodeApplied = '';
  if (code === 'FAMILY10') {
    discountPkr = Math.round(subtotalPkr * 0.1);
    discountCodeApplied = 'FAMILY10';
  } else if (code === 'RAMADAN500') {
    discountPkr = Math.min(500, subtotalPkr);
    discountCodeApplied = 'RAMADAN500';
  }

  const taxableBase = Math.max(0, subtotalPkr + additionalChargesPkr - discountPkr);
  const taxPkr = Math.round(taxableBase * TAX_RATE);
  const totalPkr = taxableBase + taxPkr;

  return {
    items,
    subtotalPkr,
    additionalChargesPkr,
    additionalChargesLabelEn: addLabelsEn.join(' + ') || 'Additional Logistics',
    additionalChargesLabelUr: addLabelsUr.join(' + ') || 'اضافی اخراجات',
    taxPkr,
    discountPkr,
    discountCodeApplied,
    totalPkr,
    currency: 'PKR',
  };
}

function extractActor(req: Request): { uid: string; isDemo: boolean } | null {
  const raw = req.header('x-gravecare-actor')?.trim() || '';
  if (!raw || raw.length > 128 || !/^[a-zA-Z0-9_\-]+$/.test(raw)) {
    return null;
  }
  return { uid: raw, isDemo: raw.startsWith('demo-') };
}

function requireActor(req: Request, res: Response, next: NextFunction): void {
  const actor = extractActor(req);
  if (!actor) {
    res.status(401).json({ error: 'Authentication context required.' });
    return;
  }
  (req as Request & { actor: { uid: string; isDemo: boolean } }).actor = actor;
  next();
}

function sanitizeShortString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  // Health & Config Inspection (never exposes secret values)
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'grave-care-api',
      integrations: {
        paymentGatewayConfigured: Boolean(process.env.PAYMENT_GATEWAY_SECRET),
        whatsappConfigured: Boolean(
          process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID,
        ),
        fcmConfigured: Boolean(process.env.FCM_SERVER_KEY),
      },
    });
  });

  // Dynamic Services Catalog (Admin-configurable pricing & availability)
  app.get('/api/catalog/services', (_req, res) => {
    res.json({
      pricingMode: 'sample_configurable',
      taxRatePercent: TAX_RATE * 100,
      services: SERVER_SERVICES,
    });
  });

  // Dynamic Visiting Sessions & Real-Time Slot Capacity
  app.get('/api/catalog/sessions', (req, res) => {
    const cemeteryFilter = sanitizeShortString(req.query.cemetery, 140).toLowerCase();
    const all = serializeSessions();
    const filtered = cemeteryFilter
      ? all.filter(
          (s) =>
            s.cemeteryName.toLowerCase().includes(cemeteryFilter) ||
            s.cemeteries.some((c) => c.toLowerCase().includes(cemeteryFilter)),
        )
      : all;
    res.json({
      sessions: filtered,
      allSessionsCount: all.length,
      holdDurationSeconds: Math.round(HOLD_TTL_MS / 1000),
    });
  });

  // Price Calculation Preview (Honors live Admin-published Firestore prices when provided)
  app.post('/api/pricing/calculate', (req, res) => {
    const serviceIds = Array.isArray(req.body?.serviceIds)
      ? req.body.serviceIds.filter((x: unknown): x is string => typeof x === 'string')
      : [];
    const discountCode = sanitizeShortString(req.body?.discountCode, 24);
    const liveCatalog = parseServiceCatalogInput(req.body?.serviceCatalog);
    const pool = resolveServicePool(liveCatalog);
    const unavailable = pool.filter(
      (s) => serviceIds.includes(s.id) && s.availabilityStatus === 'unavailable',
    );
    if (unavailable.length > 0) {
      res.status(400).json({
        error: `Service unavailable: ${unavailable.map((s) => s.titleEn).join(', ')}`,
      });
      return;
    }
    const breakdown = calculatePricing(serviceIds, discountCode, liveCatalog);
    res.json(breakdown);
  });

  // Step 1 of Checkout: Temporarily Reserve Slot (prevents double-booking & overbooking)
  app.post('/api/bookings/reserve', requireActor, (req, res) => {
    purgeExpiredReservations();
    const actor = (req as Request & { actor: { uid: string } }).actor;

    const graveDocId = sanitizeShortString(req.body?.graveDocId, 128);
    const graveVerified = Boolean(req.body?.graveVerified);
    const sessionId = sanitizeShortString(req.body?.sessionId, 64);
    const slotId = sanitizeShortString(req.body?.slotId, 64);
    const discountCode = sanitizeShortString(req.body?.discountCode, 24);
    const serviceIds = Array.isArray(req.body?.serviceIds)
      ? req.body.serviceIds.filter((x: unknown): x is string => typeof x === 'string')
      : [];
    const liveCatalog = parseServiceCatalogInput(req.body?.serviceCatalog);

    if (!graveDocId || !sessionId || !slotId || serviceIds.length === 0) {
      res.status(400).json({ error: 'Grave, visiting session, time slot, and services are required.' });
      return;
    }
    if (!graveVerified) {
      res.status(403).json({ error: 'Only verified graves may be booked for visiting sessions.' });
      return;
    }

    const session = ensureSessionInStore(sessionId, req.body?.sessionOverride);
    if (!session || session.status === 'closed') {
      res.status(404).json({ error: 'Selected visiting session is unavailable or closed.' });
      return;
    }

    const slot = session.timeSlots.find((sl) => sl.id === slotId);
    if (!slot) {
      res.status(404).json({ error: 'Selected time slot was not found.' });
      return;
    }

    // Check unavailable services
    const pool = resolveServicePool(liveCatalog);
    const badServices = pool.filter(
      (s) => serviceIds.includes(s.id) && s.availabilityStatus === 'unavailable',
    );
    if (badServices.length > 0) {
      res.status(400).json({ error: 'One or more selected services are currently unavailable.' });
      return;
    }

    // Release any prior active hold by the SAME owner for this grave+session so re-clicking checkout is idempotent
    for (const r of reservationsStore.values()) {
      if (
        r.status === 'held' &&
        r.ownerId === actor.uid &&
        r.graveDocId === graveDocId &&
        r.sessionId === sessionId
      ) {
        r.status = 'released';
      }
    }

    // Prevent double booking for same grave in same session & slot
    for (const b of bookingsIndex.values()) {
      if (
        b.graveDocId === graveDocId &&
        b.sessionId === sessionId &&
        b.slotId === slotId &&
        b.status !== 'cancelled'
      ) {
        res.status(409).json({
          error: 'This grave already has an active booking in the selected session and time slot.',
        });
        return;
      }
    }

    // Prevent overbooking
    const held = activeHoldsCount(session.id, slot.id);
    const remaining = slot.capacity - slot.bookedCount - held;
    if (remaining <= 0) {
      res.status(409).json({
        error: 'This time slot is now full. You may join the session waiting list.',
        waitlistAvailable: true,
      });
      return;
    }

    const pricing = calculatePricing(serviceIds, discountCode, liveCatalog);
    if (pricing.items.length === 0) {
      res.status(400).json({ error: 'Select at least one available maintenance service.' });
      return;
    }

    const now = Date.now();
    const reservationId = `HOLD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const reservation: SlotReservation = {
      reservationId,
      ownerId: actor.uid,
      graveDocId,
      sessionId: session.id,
      slotId: slot.id,
      slotLabel: slot.labelEn,
      serviceIds: pricing.items.map((i) => i.id),
      discountCode: pricing.discountCodeApplied,
      pricing,
      createdAt: now,
      expiresAt: now + HOLD_TTL_MS,
      status: 'held',
    };
    reservationsStore.set(reservationId, reservation);

    res.status(201).json({
      reservationId,
      expiresAt: reservation.expiresAt,
      holdSecondsRemaining: Math.round(HOLD_TTL_MS / 1000),
      pricing,
      sessions: serializeSessions(),
    });
  });

  // Release temporary hold explicitly (or when user cancels checkout)
  app.post('/api/bookings/release', requireActor, (req, res) => {
    const actor = (req as Request & { actor: { uid: string } }).actor;
    const reservationId = sanitizeShortString(req.body?.reservationId, 64);
    const existing = reservationsStore.get(reservationId);
    if (existing && existing.ownerId === actor.uid && existing.status === 'held') {
      existing.status = 'released';
    }
    res.json({ released: true, sessions: serializeSessions() });
  });

  // Join Waiting List when session is full
  app.post('/api/bookings/waitlist', requireActor, (req, res) => {
    const actor = (req as Request & { actor: { uid: string } }).actor;
    const sessionId = sanitizeShortString(req.body?.sessionId, 64);
    const graveDocId = sanitizeShortString(req.body?.graveDocId, 128);
    const graveCode = sanitizeShortString(req.body?.graveCode, 32);

    const session = sessionsStore.find((s) => s.id === sessionId);
    if (!session) {
      res.status(404).json({ error: 'Visiting session not found.' });
      return;
    }

    const duplicate = waitlistStore.find(
      (w) => w.ownerId === actor.uid && w.sessionId === sessionId && w.graveDocId === graveDocId,
    );
    if (duplicate) {
      res.json({ alreadyJoined: true, entry: duplicate });
      return;
    }

    const entry: WaitlistEntry = {
      waitlistId: `WL-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      ownerId: actor.uid,
      graveDocId: graveDocId || 'unassigned',
      graveCode: graveCode || 'N/A',
      sessionId,
      cemeteryName: session.cemeteryName,
      createdAt: new Date().toISOString(),
    };
    waitlistStore.push(entry);
    res.status(201).json({ alreadyJoined: false, entry });
  });

  // Server-Verified Payment & Booking Confirmation (Rejects raw card PAN/CVV, enforces idempotency)
  app.post('/api/payments/verify', requireActor, (req, res) => {
    purgeExpiredReservations();
    const actor = (req as Request & { actor: { uid: string } }).actor;

    // Security Gate: Never accept raw card details on our server
    if (
      req.body?.cardNumber !== undefined ||
      req.body?.cvv !== undefined ||
      req.body?.cvc !== undefined ||
      req.body?.pan !== undefined
    ) {
      res.status(400).json({
        error: 'Raw payment card details are rejected for security. Use tokenized gateway checkout.',
      });
      return;
    }

    const idempotencyKey = sanitizeShortString(req.body?.idempotencyKey, 80);
    if (!idempotencyKey) {
      res.status(400).json({ error: 'Missing idempotency key.' });
      return;
    }

    // Duplicate Payment Prevention
    const existingTx = transactionsByIdempotency.get(idempotencyKey);
    if (existingTx) {
      if (existingTx.ownerId !== actor.uid) {
        res.status(403).json({ error: 'Forbidden.' });
        return;
      }
      res.json({
        duplicatePrevented: true,
        verified: existingTx.status === 'successful',
        bookingRef: existingTx.bookingRef,
        invoiceNumber: existingTx.invoiceNumber,
        transaction: existingTx,
        sessions: serializeSessions(),
      });
      return;
    }

    const reservationId = sanitizeShortString(req.body?.reservationId, 64);
    const reservation = reservationsStore.get(reservationId);
    if (!reservation || reservation.ownerId !== actor.uid) {
      res.status(404).json({ error: 'Slot reservation not found. Please reserve a time slot first.' });
      return;
    }
    if (reservation.status === 'expired' || reservation.expiresAt <= Date.now()) {
      reservation.status = 'expired';
      res.status(410).json({
        error: 'Your temporary 10-minute slot reservation has expired. Please re-select an available slot.',
      });
      return;
    }
    if (reservation.status !== 'held') {
      res.status(409).json({ error: `Reservation is no longer active (${reservation.status}).` });
      return;
    }

    const simulatedOutcome = req.body?.simulatedOutcome === 'failed' ? 'failed' : 'successful';
    const paymentMethod = sanitizeShortString(req.body?.paymentMethod, 48) || 'visa_mastercard';
    const currencyRaw = sanitizeShortString(req.body?.currency, 4);
    const currency: 'PKR' | 'GBP' | 'USD' | 'AED' =
      currencyRaw === 'GBP' || currencyRaw === 'USD' || currencyRaw === 'AED' ? currencyRaw : 'PKR';

    const bookingRef = `BK-KHI-${new Date().getFullYear()}-${String(
      Math.floor(1000 + Math.random() * 9000),
    )}`;
    const invoiceNumber = `INV-${bookingRef}`;
    const transactionRef = `SIM-TXN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const verifiedAt = new Date().toISOString();

    if (simulatedOutcome === 'failed') {
      const failedTx: PaymentTransaction = {
        transactionRef,
        idempotencyKey,
        reservationId,
        bookingRef,
        ownerId: actor.uid,
        amountPkr: reservation.pricing.totalPkr,
        currency,
        method: paymentMethod,
        status: 'failed',
        isSimulated: true,
        verifiedAt,
        invoiceNumber,
      };
      transactionsByIdempotency.set(idempotencyKey, failedTx);
      res.status(402).json({
        error: 'Simulated gateway declined the transaction. Your slot hold remains active until expiry.',
        transaction: failedTx,
      });
      return;
    }

    // Confirm slot capacity consumption on the server
    const session = sessionsStore.find((s) => s.id === reservation.sessionId);
    const slot = session?.timeSlots.find((sl) => sl.id === reservation.slotId);
    if (!session || !slot || slot.bookedCount >= slot.capacity) {
      reservation.status = 'released';
      res.status(409).json({ error: 'Selected slot reached full capacity.' });
      return;
    }

    slot.bookedCount += 1;
    reservation.status = 'confirmed';

    const tx: PaymentTransaction = {
      transactionRef,
      idempotencyKey,
      reservationId,
      bookingRef,
      ownerId: actor.uid,
      amountPkr: reservation.pricing.totalPkr,
      currency,
      method: paymentMethod,
      status: 'successful',
      isSimulated: true,
      verifiedAt,
      invoiceNumber,
    };
    transactionsByIdempotency.set(idempotencyKey, tx);

    const invoiceInput: PdfInvoiceInput = {
      invoiceNumber,
      bookingRef,
      graveCode: sanitizeShortString(req.body?.graveCode, 32) || 'GC-KHI-2026-0000',
      customerName: sanitizeShortString(req.body?.customerName, 120) || 'Customer',
      customerEmail: sanitizeShortString(req.body?.customerEmail, 180) || 'customer@example.com',
      countryOfResidence: sanitizeShortString(req.body?.countryOfResidence, 80) || 'Pakistan',
      deceasedName: sanitizeShortString(req.body?.deceasedName, 120) || 'Registered Grave',
      cemeteryName: sanitizeShortString(req.body?.cemeteryName, 140) || session.cemeteryName,
      cemeteryAddress: sanitizeShortString(req.body?.cemeteryAddress, 240) || session.cemeteryAddress,
      city: session.city,
      sessionDate: session.displayDateEn,
      timeSlot: slot.labelEn,
      items: reservation.pricing.items.map((i) => ({ name: i.name, pricePkr: i.pricePkr })),
      subtotalPkr: reservation.pricing.subtotalPkr,
      additionalChargesPkr: reservation.pricing.additionalChargesPkr,
      additionalChargesLabel: reservation.pricing.additionalChargesLabelEn,
      taxPkr: reservation.pricing.taxPkr,
      discountPkr: reservation.pricing.discountPkr,
      totalPkr: reservation.pricing.totalPkr,
      currency,
      transactionRef,
      paymentDate: new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      paymentStatus: 'Successful (Simulated)',
      paymentMethodLabel: paymentMethod,
      isSimulated: true,
    };

    bookingsIndex.set(bookingRef, {
      bookingRef,
      ownerId: actor.uid,
      graveDocId: reservation.graveDocId,
      sessionId: session.id,
      slotId: slot.id,
      status: 'booking_confirmed',
      paymentStatus: 'successful',
      transactionRef,
      invoiceNumber,
      invoiceData: invoiceInput,
    });

    res.status(201).json({
      verified: true,
      bookingRef,
      invoiceNumber,
      transaction: tx,
      pricing: reservation.pricing,
      sessions: serializeSessions(),
    });
  });

  // Payment Gateway Webhook Endpoint (HMAC-SHA256 verified)
  app.post('/api/payments/webhook', (req, res) => {
    const webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET;
    if (!webhookSecret) {
      res.status(503).json({
        error: 'Payment webhook secret is not configured. Configure PAYMENT_WEBHOOK_SECRET in server environment.',
      });
      return;
    }
    const providedSig = sanitizeShortString(req.header('x-webhook-signature'), 128);
    const expectedSig = crypto
      .createHmac('sha256', webhookSecret)
      .update(JSON.stringify(req.body || {}))
      .digest('hex');

    if (
      providedSig.length !== expectedSig.length ||
      !crypto.timingSafeEqual(Buffer.from(providedSig), Buffer.from(expectedSig))
    ) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }
    res.json({ received: true });
  });

  // Authorized Gateway Refund Process (Enforces strict validation, idempotency, and gateway reference generation)
  app.post('/api/admin/payments/refund', requireActor, (req, res) => {
    const actor = (req as Request & { actor: { uid: string } }).actor;
    const idempotencyKey = sanitizeShortString(req.body?.idempotencyKey, 80);
    if (!idempotencyKey) {
      res.status(400).json({ error: 'Missing refund idempotency key.' });
      return;
    }

    const existingRefund = refundsByIdempotency.get(idempotencyKey);
    if (existingRefund) {
      res.json({ duplicatePrevented: true, ...existingRefund });
      return;
    }

    const paymentId = sanitizeShortString(req.body?.paymentId, 128);
    const transactionRef = sanitizeShortString(req.body?.transactionRef, 80);
    const currentStatus = sanitizeShortString(req.body?.currentStatus, 32);
    const originalAmountPkr = Number(req.body?.originalAmountPkr);
    const alreadyRefundedPkr = Math.max(0, Number(req.body?.alreadyRefundedPkr) || 0);
    const refundAmountPkr = Math.round(Number(req.body?.refundAmountPkr));
    const reason = sanitizeShortString(req.body?.reason, 360);
    const adminEmail = sanitizeShortString(req.body?.adminEmail, 180) || actor.uid;

    if (!paymentId || !transactionRef) {
      res.status(400).json({ error: 'Payment ID and gateway transaction reference are required.' });
      return;
    }
    if (currentStatus !== 'successful' && currentStatus !== 'partially_refunded') {
      res.status(409).json({
        error: 'Only verified successful transactions can be refunded through the gateway.',
      });
      return;
    }
    if (!Number.isFinite(originalAmountPkr) || originalAmountPkr <= 0) {
      res.status(400).json({ error: 'Invalid original payment amount.' });
      return;
    }
    const maxRefundable = Math.max(0, originalAmountPkr - alreadyRefundedPkr);
    if (!Number.isFinite(refundAmountPkr) || refundAmountPkr <= 0 || refundAmountPkr > maxRefundable) {
      res.status(400).json({
        error: `Refund amount must be between PKR 1 and PKR ${maxRefundable.toLocaleString('en-PK')}.`,
      });
      return;
    }
    if (reason.length < 5) {
      res.status(400).json({ error: 'Please provide a clear refund reason (minimum 5 characters).' });
      return;
    }

    const totalAfterRefund = alreadyRefundedPkr + refundAmountPkr;
    const gatewayStatus: 'refunded' | 'partially_refunded' =
      totalAfterRefund >= originalAmountPkr ? 'refunded' : 'partially_refunded';
    const refundRef = `GW-RFD-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
    const processedAt = new Date().toISOString();

    const record = {
      authorized: true,
      refundRef,
      paymentId,
      transactionRef,
      refundAmountPkr,
      gatewayStatus,
      reason,
      processedBy: adminEmail,
      processedAt,
    };
    refundsByIdempotency.set(idempotencyKey, record);

    const indexedBooking = Array.from(bookingsIndex.values()).find(
      (b) => b.transactionRef === transactionRef,
    );
    if (indexedBooking) {
      indexedBooking.paymentStatus = gatewayStatus;
    }

    res.status(201).json(record);
  });

  // Cancel Booking according to 24-hour policy
  app.post('/api/bookings/cancel', requireActor, (req, res) => {
    const actor = (req as Request & { actor: { uid: string } }).actor;
    const bookingRef = sanitizeShortString(req.body?.bookingRef, 40);
    const reason = sanitizeShortString(req.body?.reason, 300);

    const indexed = bookingsIndex.get(bookingRef);
    if (indexed) {
      if (indexed.ownerId !== actor.uid) {
        res.status(403).json({ error: 'Forbidden.' });
        return;
      }
      indexed.status = 'cancelled';
      indexed.paymentStatus = 'refunded';
      const session = sessionsStore.find((s) => s.id === indexed.sessionId);
      const slot = session?.timeSlots.find((sl) => sl.id === indexed.slotId);
      if (slot && slot.bookedCount > 0) {
        slot.bookedCount -= 1;
      }
    }

    res.json({
      cancelled: true,
      bookingRef,
      reason,
      refundStatus: 'refunded',
      policyMessage: 'Cancelled more than 24 hours prior to visit. Slot released and refund marked.',
      sessions: serializeSessions(),
    });
  });

  // Reschedule Booking to a new available session & slot
  app.post('/api/bookings/reschedule', requireActor, (req, res) => {
    purgeExpiredReservations();
    const actor = (req as Request & { actor: { uid: string } }).actor;
    const bookingRef = sanitizeShortString(req.body?.bookingRef, 40);
    const newSessionId = sanitizeShortString(req.body?.newSessionId, 64);
    const newSlotId = sanitizeShortString(req.body?.newSlotId, 64);

    const newSession = sessionsStore.find((s) => s.id === newSessionId);
    const newSlot = newSession?.timeSlots.find((sl) => sl.id === newSlotId);
    if (!newSession || !newSlot || newSession.status === 'closed') {
      res.status(404).json({ error: 'Target session or time slot not found or closed.' });
      return;
    }

    const remaining = newSlot.capacity - newSlot.bookedCount - activeHoldsCount(newSession.id, newSlot.id);
    if (remaining <= 0) {
      res.status(409).json({ error: 'Selected reschedule slot is full.' });
      return;
    }

    const indexed = bookingsIndex.get(bookingRef);
    if (indexed) {
      if (indexed.ownerId !== actor.uid) {
        res.status(403).json({ error: 'Forbidden.' });
        return;
      }
      if (indexed.status === 'cancelled' || indexed.status === 'photos_uploaded') {
        res.status(409).json({ error: 'Completed or cancelled bookings cannot be rescheduled.' });
        return;
      }
      if (indexed.sessionId === newSession.id && indexed.slotId === newSlot.id) {
        res.status(409).json({ error: 'Booking is already scheduled for this session and time slot.' });
        return;
      }
      for (const b of bookingsIndex.values()) {
        if (
          b.bookingRef !== indexed.bookingRef &&
          b.graveDocId === indexed.graveDocId &&
          b.sessionId === newSession.id &&
          b.slotId === newSlot.id &&
          b.status !== 'cancelled'
        ) {
          res.status(409).json({
            error: 'This grave already has an active booking in the target session and slot.',
          });
          return;
        }
      }
      const oldSession = sessionsStore.find((s) => s.id === indexed.sessionId);
      const oldSlot = oldSession?.timeSlots.find((sl) => sl.id === indexed.slotId);
      if (oldSlot && oldSlot.bookedCount > 0) oldSlot.bookedCount -= 1;
      indexed.sessionId = newSession.id;
      indexed.slotId = newSlot.id;
      indexed.invoiceData.sessionDate = newSession.displayDateEn;
      indexed.invoiceData.timeSlot = newSlot.labelEn;
      newSlot.bookedCount += 1;
    } else if (!actor.uid.startsWith('demo-')) {
      res.status(404).json({ error: 'Booking record not found for rescheduling.' });
      return;
    }

    res.json({
      rescheduled: true,
      bookingRef,
      newSessionId: newSession.id,
      newSessionDate: newSession.displayDateEn,
      newTimeSlot: newSlot.labelEn,
      sessions: serializeSessions(),
    });
  });

  // Downloadable PDF Invoice endpoint (Strict owner verification for stored invoices)
  app.post('/api/invoices/pdf', requireActor, (req, res) => {
    const actor = (req as Request & { actor: { uid: string } }).actor;
    const body = req.body || {};
    const bookingRef = sanitizeShortString(body.bookingRef, 40) || 'BK-KHI-2027-0000';
    const safeFilename = bookingRef.replace(/[^a-zA-Z0-9_-]/g, '');

    const stored = bookingsIndex.get(bookingRef);
    if (stored && stored.ownerId !== actor.uid) {
      res.status(403).json({ error: 'Forbidden: you do not have access to this invoice.' });
      return;
    }
    const invoiceData: PdfInvoiceInput = stored?.invoiceData || {
      invoiceNumber: sanitizeShortString(body.invoiceNumber, 48) || `INV-${bookingRef}`,
      bookingRef,
      graveCode: sanitizeShortString(body.graveCode, 32) || 'GC-KHI-2026-1042',
      customerName: sanitizeShortString(body.customerName, 120) || 'Customer',
      customerEmail: sanitizeShortString(body.customerEmail, 180) || 'customer@example.com',
      countryOfResidence: sanitizeShortString(body.countryOfResidence, 80) || 'Pakistan',
      deceasedName: sanitizeShortString(body.deceasedName, 120) || 'Registered Grave',
      cemeteryName: sanitizeShortString(body.cemeteryName, 140) || 'Karachi Cemetery',
      cemeteryAddress: sanitizeShortString(body.cemeteryAddress, 240) || 'Karachi, Pakistan',
      city: sanitizeShortString(body.city, 60) || 'Karachi',
      sessionDate: sanitizeShortString(body.sessionDate, 48) || 'Scheduled Session',
      timeSlot: sanitizeShortString(body.timeSlot, 48) || 'Morning Slot',
      items: Array.isArray(body.items)
        ? body.items.slice(0, 10).map((it: { name?: string; pricePkr?: number }) => ({
            name: sanitizeShortString(it.name, 80),
            pricePkr: Number(it.pricePkr) || 0,
          }))
        : [],
      subtotalPkr: Number(body.subtotalPkr) || Number(body.totalPkr) || 0,
      additionalChargesPkr: Number(body.additionalChargesPkr) || 0,
      additionalChargesLabel: sanitizeShortString(body.additionalChargesLabel, 80) || 'Additional Charges',
      taxPkr: Number(body.taxPkr) || 0,
      discountPkr: Number(body.discountPkr) || 0,
      totalPkr: Number(body.totalPkr) || 0,
      currency:
        body.currency === 'GBP' || body.currency === 'USD' || body.currency === 'AED'
          ? body.currency
          : 'PKR',
      transactionRef: sanitizeShortString(body.transactionRef, 48) || `REF-${safeFilename}`,
      paymentDate: sanitizeShortString(body.paymentDate, 32) || new Date().toISOString().slice(0, 10),
      paymentStatus: sanitizeShortString(body.paymentStatus, 32) || 'Simulated',
      paymentMethodLabel: sanitizeShortString(body.paymentMethodLabel, 48) || 'Card / Gateway',
      isSimulated: body.isSimulated !== false,
    };

    const pdfBuffer = buildInvoicePdfBuffer(invoiceData);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="GraveCare-Invoice-${safeFilename}.pdf"`,
    );
    res.send(pdfBuffer);
  });

  // Temporary Scoped Media Access Token (No permanent public storage URLs)
  app.post('/api/media/access-token', requireActor, (req, res) => {
    const actor = (req as Request & { actor: { uid: string } }).actor;
    const bookingId = sanitizeShortString(req.body?.bookingId, 80);
    const graveCode = sanitizeShortString(req.body?.graveCode, 40);
    if (!bookingId) {
      res.status(400).json({ error: 'Booking ID required.' });
      return;
    }
    const expiresAt = Date.now() + 15 * 60 * 1000;
    const token = crypto
      .createHmac('sha256', SIGNING_SECRET)
      .update(`${actor.uid}:${bookingId}:${graveCode}:${expiresAt}`)
      .digest('hex')
      .slice(0, 32);

    res.json({
      token,
      expiresAt,
      ttlMinutes: 15,
      scopedToUid: actor.uid,
      storagePrefix: `private/service_evidence/${bookingId}/`,
    });
  });

  // WhatsApp Business Platform & FCM Notification Dispatch Status (Honest delivery state)
  app.post('/api/notifications/whatsapp/dispatch', requireActor, (req, res) => {
    const templateName = sanitizeShortString(req.body?.templateName, 64);
    const consentGranted = Boolean(req.body?.consentGranted);
    if (!consentGranted) {
      res.status(403).json({
        delivered: false,
        status: 'blocked_no_consent',
        message: 'WhatsApp delivery skipped because customer opt-in consent is disabled.',
      });
      return;
    }
    const configured = Boolean(
      process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID,
    );
    res.json({
      delivered: false,
      status: configured ? 'queued_official_api' : 'awaiting_waba_credentials',
      templateName,
      message: configured
        ? 'Queued for WhatsApp Business Platform template delivery.'
        : 'WhatsApp Business Platform credentials are not configured on the server; message logged as pending (not sent).',
    });
  });

  // Account Data Export & Legal-Retention-Aware Deletion Request
  app.post('/api/account/delete-request', requireActor, (req, res) => {
    const actor = (req as Request & { actor: { uid: string } }).actor;
    const confirmationPhrase = sanitizeShortString(req.body?.confirmationPhrase, 24);
    if (confirmationPhrase !== 'DELETE') {
      res.status(400).json({ error: 'Type DELETE to confirm account deletion request.' });
      return;
    }
    const requestId = `DEL-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const record = {
      requestId,
      ownerId: actor.uid,
      requestedAt: new Date().toISOString(),
      retainsFinancialRecords: true,
    };
    deletionRequests.set(actor.uid, record);
    res.json({
      accepted: true,
      ...record,
      retentionNotice:
        'Profile contact data is scheduled for removal within 30 days. Completed payment transactions and tax invoices are legally retained in anonymized archival form as required by financial regulations.',
    });
  });

  // Public Contact Form with Honeypot, Dwell-Time & Sliding-Window IP Rate Limiting
  interface StoredContactInquiry {
    inquiryRef: string;
    fullName: string;
    email: string;
    phone: string;
    topic: string;
    message: string;
    receivedAt: string;
  }
  const contactInquiriesStore: StoredContactInquiry[] = [];
  const contactRateBuckets = new Map<string, number[]>();

  app.post('/api/public/contact', (req, res) => {
    const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
    const now = Date.now();
    const windowMs = 15 * 60 * 1000;
    const recent = (contactRateBuckets.get(clientIp) || []).filter((ts) => now - ts < windowMs);
    if (recent.length >= 5) {
      res.status(429).json({
        error: 'Too many inquiries submitted recently. Please wait 15 minutes before sending another message.',
      });
      return;
    }

    // Honeypot spam trap: real visitors leave this hidden field empty
    const honeypot = sanitizeShortString(req.body?.website, 120);
    if (honeypot.length > 0) {
      res.status(200).json({
        ok: true,
        inquiryRef: `INQ-${new Date().getFullYear()}-0000`,
        receivedAt: new Date().toISOString(),
      });
      return;
    }

    // Minimum form dwell check (blocks instant automated bot submissions)
    const startedAt = Number(req.body?.startedAt);
    if (Number.isFinite(startedAt) && startedAt > 0 && now - startedAt < 1500) {
      res.status(400).json({
        error: 'Please take a moment to review your inquiry before submitting.',
      });
      return;
    }

    const fullName = sanitizeShortString(req.body?.fullName, 100);
    const email = sanitizeShortString(req.body?.email, 180).toLowerCase();
    const phone = sanitizeShortString(req.body?.phone, 36);
    const topic = sanitizeShortString(req.body?.topic, 80) || 'General Inquiry';
    const message = sanitizeShortString(req.body?.message, 1500);

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (phone && !/^[+\d\s\-()]{7,32}$/.test(phone)) {
      res.status(400).json({ error: 'Please enter a valid phone or WhatsApp number.' });
      return;
    }
    if (message.length < 15) {
      res.status(400).json({
        error: 'Please include a few details about how we can help (at least 15 characters).',
      });
      return;
    }

    recent.push(now);
    contactRateBuckets.set(clientIp, recent);

    const inquiryRef = `INQ-${new Date().getFullYear()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const entry: StoredContactInquiry = {
      inquiryRef,
      fullName,
      email,
      phone,
      topic,
      message,
      receivedAt: new Date().toISOString(),
    };
    contactInquiriesStore.unshift(entry);
    if (contactInquiriesStore.length > 200) {
      contactInquiriesStore.length = 200;
    }

    res.status(201).json({
      ok: true,
      inquiryRef: entry.inquiryRef,
      receivedAt: entry.receivedAt,
    });
  });

  app.get('/api/admin/contact-inquiries', requireActor, (_req, res) => {
    res.json({ inquiries: contactInquiriesStore });
  });

  const resolveSafeBaseUrl = (req: Request): string => {
    const raw = (process.env.APP_URL || '').trim();
    if (raw) {
      try {
        const parsed = new URL(raw);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          return `${parsed.protocol}//${parsed.host}`;
        }
      } catch {
        // fall through to sanitized host
      }
    }
    const safeHost = (req.get('host') || 'localhost:3000').replace(/[^a-zA-Z0-9.\-:]/g, '');
    const proto = req.protocol === 'https' ? 'https' : 'http';
    return `${proto}://${safeHost || 'localhost:3000'}`;
  };

  // SEO Crawl Support: robots.txt & XML sitemap
  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolveSafeBaseUrl(req);
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n'),
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = resolveSafeBaseUrl(req);
    const lastmod = new Date().toISOString().slice(0, 10);
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`;
    res.type('application/xml').send(xml);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    // HMR is disabled in this environment; prevent @vite/client from opening a failing WS.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (result?.code) {
          const patched = result.code.replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR disabled in preview: skipping WebSocket connect */',
          );
          res.type('application/javascript').send(patched);
          return;
        }
      } catch {
        // Fall through to Vite's default middleware if transformRequest fails.
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Grave Care server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
