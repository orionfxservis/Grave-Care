import { CareService, PricingBreakdown, VisitingSession } from '../types/app';

function actorHeaders(actorUid: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'X-GraveCare-Actor': actorUid,
  };
}

export async function fetchServerServices(): Promise<{
  pricingMode: string;
  taxRatePercent: number;
  services: CareService[];
}> {
  const res = await fetch('/api/catalog/services');
  if (!res.ok) throw new Error('Could not load services catalog.');
  return res.json();
}

export async function fetchServerSessions(cemetery?: string): Promise<{
  sessions: VisitingSession[];
  allSessionsCount: number;
  holdDurationSeconds: number;
}> {
  const qs = cemetery ? `?cemetery=${encodeURIComponent(cemetery)}` : '';
  const res = await fetch(`/api/catalog/sessions${qs}`);
  if (!res.ok) throw new Error('Could not load visiting sessions.');
  return res.json();
}

export async function calculateServerPricing(
  serviceIds: string[],
  discountCode?: string,
  serviceCatalog?: CareService[],
): Promise<PricingBreakdown> {
  const res = await fetch('/api/pricing/calculate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      serviceIds,
      discountCode,
      serviceCatalog: serviceCatalog?.map((s) => ({
        id: s.id,
        titleEn: s.titleEn,
        pricePkr: s.pricePkr,
        additionalChargePkr: s.additionalChargePkr,
        additionalChargeLabelEn: s.additionalChargeLabelEn,
        additionalChargeLabelUr: s.additionalChargeLabelUr,
        availabilityStatus: s.availabilityStatus,
      })),
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not calculate pricing.');
  return data;
}

export async function reserveSlotOnServer(params: {
  actorUid: string;
  graveDocId: string;
  graveVerified: boolean;
  sessionId: string;
  slotId: string;
  serviceIds: string[];
  discountCode?: string;
  serviceCatalog?: CareService[];
  sessionOverride?: VisitingSession;
}): Promise<{
  reservationId: string;
  expiresAt: number;
  holdSecondsRemaining: number;
  pricing: PricingBreakdown;
  sessions: VisitingSession[];
}> {
  const payload = {
    actorUid: params.actorUid,
    graveDocId: params.graveDocId,
    graveVerified: params.graveVerified,
    sessionId: params.sessionId,
    slotId: params.slotId,
    serviceIds: params.serviceIds,
    discountCode: params.discountCode,
    serviceCatalog: params.serviceCatalog?.map((s) => ({
      id: s.id,
      titleEn: s.titleEn,
      pricePkr: s.pricePkr,
      additionalChargePkr: s.additionalChargePkr,
      additionalChargeLabelEn: s.additionalChargeLabelEn,
      additionalChargeLabelUr: s.additionalChargeLabelUr,
      availabilityStatus: s.availabilityStatus,
    })),
    sessionOverride: params.sessionOverride
      ? {
          id: params.sessionOverride.id,
          dateIso: params.sessionOverride.dateIso,
          displayDateEn: params.sessionOverride.displayDateEn,
          displayDateUr: params.sessionOverride.displayDateUr,
          startTime: params.sessionOverride.startTime,
          endTime: params.sessionOverride.endTime,
          bookingOpensAt: params.sessionOverride.bookingOpensAt,
          bookingClosesAt: params.sessionOverride.bookingClosesAt,
          city: params.sessionOverride.city,
          cemeteryName: params.sessionOverride.cemeteryName,
          cemeteryAddress: params.sessionOverride.cemeteryAddress,
          cemeteries: params.sessionOverride.cemeteries,
          caretakerTeam: params.sessionOverride.caretakerTeam,
          status: params.sessionOverride.status,
          timeSlots: params.sessionOverride.timeSlots.map((sl) => ({
            id: sl.id,
            startTime: sl.startTime,
            endTime: sl.endTime,
            labelEn: sl.labelEn,
            labelUr: sl.labelUr,
            capacity: sl.capacity,
            bookedCount: sl.bookedCount,
          })),
        }
      : undefined,
  };
  const res = await fetch('/api/bookings/reserve', {
    method: 'POST',
    headers: actorHeaders(params.actorUid),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not reserve time slot.');
  return data;
}

export async function releaseSlotOnServer(actorUid: string, reservationId: string): Promise<void> {
  await fetch('/api/bookings/release', {
    method: 'POST',
    headers: actorHeaders(actorUid),
    body: JSON.stringify({ reservationId }),
  });
}

export async function joinSessionWaitlistOnServer(params: {
  actorUid: string;
  sessionId: string;
  graveDocId: string;
  graveCode: string;
}): Promise<{ alreadyJoined: boolean; entry: { waitlistId: string; cemeteryName: string } }> {
  const res = await fetch('/api/bookings/waitlist', {
    method: 'POST',
    headers: actorHeaders(params.actorUid),
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not join waiting list.');
  return data;
}

export async function verifySimulatedPaymentOnServer(params: {
  actorUid: string;
  reservationId: string;
  idempotencyKey: string;
  paymentMethod: string;
  currency: 'PKR' | 'GBP' | 'USD' | 'AED';
  simulatedOutcome: 'successful' | 'failed';
  graveCode: string;
  customerName: string;
  customerEmail: string;
  countryOfResidence: string;
  deceasedName: string;
  cemeteryName: string;
  cemeteryAddress: string;
}): Promise<{
  verified?: boolean;
  duplicatePrevented?: boolean;
  bookingRef: string;
  invoiceNumber: string;
  pricing?: PricingBreakdown;
  transaction: {
    transactionRef: string;
    status: 'successful' | 'failed';
    verifiedAt: string;
    invoiceNumber: string;
    isSimulated: boolean;
  };
  sessions: VisitingSession[];
}> {
  const res = await fetch('/api/payments/verify', {
    method: 'POST',
    headers: actorHeaders(params.actorUid),
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Payment verification failed.');
  return data;
}

export async function cancelBookingOnServer(params: {
  actorUid: string;
  bookingRef: string;
  reason: string;
}): Promise<{
  cancelled: boolean;
  refundStatus: string;
  policyMessage: string;
  sessions: VisitingSession[];
}> {
  const res = await fetch('/api/bookings/cancel', {
    method: 'POST',
    headers: actorHeaders(params.actorUid),
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not cancel booking.');
  return data;
}

export async function rescheduleBookingOnServer(params: {
  actorUid: string;
  bookingRef: string;
  newSessionId: string;
  newSlotId: string;
}): Promise<{
  rescheduled: boolean;
  newSessionId: string;
  newSessionDate: string;
  newTimeSlot: string;
  sessions: VisitingSession[];
}> {
  const res = await fetch('/api/bookings/reschedule', {
    method: 'POST',
    headers: actorHeaders(params.actorUid),
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not reschedule booking.');
  return data;
}

export async function downloadInvoicePdf(
  actorUid: string,
  payload: Record<string, unknown>,
  filename: string,
): Promise<void> {
  const res = await fetch('/api/invoices/pdf', {
    method: 'POST',
    headers: actorHeaders(actorUid),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Could not generate PDF invoice.');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function requestPrivateMediaToken(
  actorUid: string,
  bookingId: string,
  graveCode: string,
): Promise<{ token: string; expiresAt: number; ttlMinutes: number; storagePrefix: string }> {
  const res = await fetch('/api/media/access-token', {
    method: 'POST',
    headers: actorHeaders(actorUid),
    body: JSON.stringify({ bookingId, graveCode }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not authorize private media access.');
  return data;
}

export async function requestWhatsAppDispatchStatus(
  actorUid: string,
  templateName: string,
  consentGranted: boolean,
): Promise<{ delivered: boolean; status: string; message: string }> {
  const res = await fetch('/api/notifications/whatsapp/dispatch', {
    method: 'POST',
    headers: actorHeaders(actorUid),
    body: JSON.stringify({ templateName, consentGranted }),
  });
  const data = await res.json();
  return data;
}

export async function requestAccountDeletion(
  actorUid: string,
  confirmationPhrase: string,
): Promise<{
  accepted: boolean;
  requestId: string;
  requestedAt: string;
  retainsFinancialRecords: boolean;
  retentionNotice: string;
}> {
  const res = await fetch('/api/account/delete-request', {
    method: 'POST',
    headers: actorHeaders(actorUid),
    body: JSON.stringify({ confirmationPhrase }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not submit deletion request.');
  return data;
}

export async function requestAuthorizedGatewayRefund(params: {
  actorUid: string;
  adminEmail: string;
  paymentId: string;
  transactionRef: string;
  currentStatus: string;
  originalAmountPkr: number;
  alreadyRefundedPkr: number;
  refundAmountPkr: number;
  reason: string;
  idempotencyKey: string;
}): Promise<{
  authorized: boolean;
  refundRef: string;
  paymentId: string;
  transactionRef: string;
  refundAmountPkr: number;
  gatewayStatus: 'refunded' | 'partially_refunded';
  reason: string;
  processedBy: string;
  processedAt: string;
}> {
  const res = await fetch('/api/admin/payments/refund', {
    method: 'POST',
    headers: actorHeaders(params.actorUid),
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Authorized gateway refund could not be processed.');
  return data;
}

