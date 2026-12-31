export type Language = 'en' | 'ur';

export type BottomTab = 'home' | 'services' | 'bookings' | 'chat' | 'profile';

export type ScreenRoute =
  | { name: 'splash' }
  | { name: 'welcome' }
  | { name: 'onboarding'; step?: number }
  | { name: 'login' }
  | { name: 'register' }
  | { name: 'email_verification' }
  | { name: 'mobile_verification' }
  | { name: 'forgot_password' }
  | { name: 'home' }
  | { name: 'customer_registration' }
  | { name: 'services' }
  | { name: 'service_details'; serviceId: string }
  | { name: 'grave_registration'; initialStep?: number }
  | { name: 'certificate_upload'; graveId: string }
  | { name: 'verification_status'; graveId: string }
  | { name: 'my_graves' }
  | { name: 'grave_details'; graveId: string }
  | { name: 'visiting_sessions'; preselectedGraveId?: string; preselectedServiceId?: string }
  | { name: 'time_slots'; sessionId: string; preselectedGraveId?: string; preselectedServiceId?: string }
  | { name: 'booking_summary' }
  | { name: 'payment' }
  | { name: 'booking_confirmation'; bookingId: string }
  | { name: 'booking_tracking'; bookingId: string }
  | { name: 'before_after_gallery'; bookingId: string }
  | { name: 'video_updates'; bookingId: string }
  | { name: 'caretaker_details'; caretakerId: string; bookingId?: string }
  | { name: 'chat'; conversationId?: string }
  | { name: 'notifications' }
  | { name: 'my_bookings' }
  | { name: 'service_history'; graveId?: string }
  | { name: 'invoice'; bookingId: string }
  | { name: 'profile' }
  | { name: 'settings' }
  | { name: 'language_selection' }
  | { name: 'help_support' }
  | { name: 'legal'; tab: 'privacy' | 'terms' };

export type VerificationStatus =
  | 'pending_verification'
  | 'under_review'
  | 'verified'
  | 'rejected'
  | 'additional_documents_required';

export type BookingStatus =
  | 'booking_confirmed'
  | 'caretaker_assigned'
  | 'reminder_sent'
  | 'visit_started'
  | 'service_in_progress'
  | 'service_completed'
  | 'photos_uploaded'
  | 'cancelled';

export type PaymentStatus =
  | 'pending'
  | 'processing'
  | 'successful'
  | 'failed'
  | 'refunded'
  | 'partially_refunded'
  | 'awaiting_gateway'
  | 'demo_reserved'
  | 'paid';

export type PaymentMethodId =
  | 'visa_mastercard_credit'
  | 'visa_mastercard_debit'
  | 'pak_raast_payfast'
  | 'pak_jazzcash_easypaisa'
  | 'intl_stripe_wallet';

export type DocumentType =
  | 'grave_certificate'
  | 'burial_record'
  | 'cemetery_receipt'
  | 'supporting_document';

export type SupportCategory =
  | 'report_problem'
  | 'booking'
  | 'payment'
  | 'missing_media'
  | 'general_inquiry'
  | 'verification'
  | 'caretaker'
  | 'other';

export type AccountStatus = 'pending' | 'approved' | 'rejected' | 'info_requested' | 'suspended';

export interface CustomerProfile {
  uid: string;
  fullName: string;
  email: string;
  countryCode: string;
  mobileNumber: string;
  internationalMobileNumber?: string;
  whatsappNumber: string;
  countryOfResidence: string;
  preferredLanguage: Language;
  role: 'customer' | 'caretaker' | 'admin';
  emailVerified: boolean;
  mobileVerified: boolean;
  accountStatus?: AccountStatus;
  accountStatusNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt?: string;
  createdAtMs?: number;
  isDemo?: boolean;
  photoURL?: string;
}

export interface GraveDocumentMeta {
  id: string;
  ownerId: string;
  docType: DocumentType;
  fileName: string;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png';
  fileSizeBytes: number;
  storagePath: string;
  uploadedAt: string;
  localPreviewUrl?: string;
}

export interface VerificationHistoryEntry {
  status: VerificationStatus;
  date: string;
  note: string;
  noteUr: string;
}

export interface GraveRecord {
  id: string;
  graveCode: string;
  registrationRef: string;
  ownerId: string;
  deceasedFullName: string;
  fatherOrSpouseName: string;
  dateOfBirth?: string;
  dateOfDeath: string;
  gender: 'male' | 'female' | 'unspecified';
  relationship: string;
  additionalInfo?: string;
  country: string;
  city: string;
  cemeteryName: string;
  cemeteryAddress: string;
  block?: string;
  section?: string;
  graveNumber: string;
  rowNumber?: string;
  plotNumber?: string;
  nearbyLandmark?: string;
  gpsCoordinates?: string;
  verificationStatus: VerificationStatus;
  reviewNote?: string;
  declarationAccepted: boolean;
  lastMaintenanceDate?: string;
  nextScheduledVisit?: string;
  documents: GraveDocumentMeta[];
  verificationHistory: VerificationHistoryEntry[];
  createdAt: string;
  createdAtMs?: number;
  isDemo?: boolean;
}

export interface ServicePriceHistoryEntry {
  version: number;
  pricePkr: number;
  additionalChargePkr: number;
  changedBy: string;
  changedAt: string;
  reason?: string;
}

export type ServiceCategory =
  | 'cleaning'
  | 'floral'
  | 'visiting'
  | 'identification'
  | 'restoration'
  | 'packages'
  | 'care'
  | 'media'
  | 'special';

export interface CareService {
  id: string;
  serviceCode: string;
  category: ServiceCategory;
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
  publishStatus?: 'draft' | 'published';
  displayOrder?: number;
  version?: number;
  priceHistory?: ServicePriceHistoryEntry[];
  additionalChargePkr: number;
  additionalChargeLabelEn?: string;
  additionalChargeLabelUr?: string;
  samplePricing: boolean;
  imageUrl: string;
  updatedAt?: string;
}

export interface BookingServiceSnapshot {
  serviceId: string;
  serviceCode: string;
  titleEn: string;
  titleUr: string;
  version: number;
  pricePkr: number;
  additionalChargePkr: number;
}

export interface SessionTimeSlot {
  id: string;
  startTime: string;
  endTime: string;
  labelEn: string;
  labelUr: string;
  capacity: number;
  bookedCount: number;
  heldCount?: number;
  spotsLeft: number;
  available: boolean;
}

export interface SessionNotificationSummary {
  lastSentAt?: string;
  pushSent: number;
  pushSkippedOptOut: number;
  pushDuplicateSkipped: number;
  pushFailed: number;
  whatsappSent: number;
  whatsappSkippedNoConsent: number;
  whatsappTemplate?: string;
  audienceMode?: 'cemetery_eligible' | 'all_opted_in';
}

export interface VisitingSession {
  id: string;
  sessionCode?: string;
  title?: string;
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
  totalCapacity: number;
  slotsRemaining: number;
  slotDurationMinutes?: number;
  availableServiceIds?: string[];
  description?: string;
  instructions?: string;
  imageUrl?: string;
  caretakerTeam: string;
  publishStatus?: 'draft' | 'published' | 'closed' | 'cancelled';
  status: 'open' | 'full' | 'closed' | 'cancelled';
  cancellationReason?: string;
  rescheduleNote?: string;
  notifiedUserIds?: string[];
  notificationSummary?: SessionNotificationSummary;
  timeSlots: SessionTimeSlot[];
}

export interface PricingBreakdown {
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

export interface CaretakerProfile {
  id: string;
  caretakerCode: string;
  fullName: string;
  fullNameUr: string;
  city: string;
  assignedCemeteries: string[];
  yearsExperience: number;
  completedVisits: number;
  languages: string[];
  verifiedSince: string;
  bioEn: string;
  bioUr: string;
  photoUrl: string;
}

export interface BookingRecord {
  id: string;
  bookingRef: string;
  ownerId: string;
  graveDocId: string;
  graveCode: string;
  deceasedName: string;
  cemeteryName: string;
  cemeteryAddress?: string;
  city: string;
  sessionId: string;
  sessionDate: string;
  timeSlot: string;
  slotId?: string;
  serviceIds: string[];
  serviceNames: string[];
  serviceSnapshots?: BookingServiceSnapshot[];
  subtotalPkr?: number;
  additionalChargesPkr?: number;
  additionalChargesLabel?: string;
  taxPkr?: number;
  discountPkr?: number;
  discountCode?: string;
  totalPkr: number;
  currency?: 'PKR' | 'GBP' | 'USD' | 'AED';
  specialInstructions?: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  invoiceNumber?: string;
  transactionRef?: string;
  paymentDate?: string;
  paymentMethodLabel?: string;
  isSimulatedPayment?: boolean;
  assignedCaretakerId: string;
  assignedCaretakerName: string;
  caretakerCode?: string;
  createdAt: string;
  beforePhotoUrl?: string;
  afterPhotoUrl?: string;
  flowerPhotoUrl?: string;
  evidenceBeforeUploadedAt?: string;
  evidenceAfterUploadedAt?: string;
  completionNotes?: string;
  completionNotesUr?: string;
  videoDuration?: string;
  isDemo?: boolean;
}

export interface BookingDraft {
  graveDocId: string;
  sessionId: string;
  sessionDate: string;
  slotId: string;
  timeSlot: string;
  serviceIds: string[];
  specialInstructions: string;
  discountCode: string;
  paymentMethod: PaymentMethodId;
  reservationId?: string;
  reservationExpiresAt?: number;
  pricing?: PricingBreakdown;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderRole: 'customer' | 'caretaker';
  senderName: string;
  messageType?: 'text' | 'voice' | 'image';
  text: string;
  voiceDurationSec?: number;
  attachmentName?: string;
  attachmentPreviewUrl?: string;
  deliveryStatus?: 'sent' | 'delivered' | 'read';
  reported?: boolean;
  createdAt: string;
}

export interface ConversationThread {
  id: string;
  customerId: string;
  caretakerId: string;
  caretakerName: string;
  caretakerCode?: string;
  bookingRef: string;
  graveCode?: string;
  graveLabel: string;
  lastMessagePreview: string;
  updatedAt: string;
  unreadCount: number;
  messages: ChatMessage[];
  isDemo?: boolean;
}

export interface AppNotification {
  id: string;
  channel: 'push' | 'whatsapp' | 'in_app';
  type: 'verification' | 'booking' | 'media' | 'session' | 'chat' | 'payment';
  eventType?: string;
  titleEn: string;
  titleUr: string;
  bodyEn: string;
  bodyUr: string;
  timeLabelEn: string;
  timeLabelUr: string;
  deliveryNoteEn?: string;
  deliveryNoteUr?: string;
  read: boolean;
  targetRoute?: ScreenRoute;
  isDemo?: boolean;
}

export interface UserSettings {
  currency: 'PKR' | 'GBP' | 'USD' | 'AED';
  emailUpdates: boolean;
  pushPreview: boolean;
  whatsappPreview: boolean;
  whatsappConsentAt?: string;
  largeText: boolean;
  pushEvents: {
    newSession: boolean;
    bookingConfirmation: boolean;
    paymentConfirmation: boolean;
    caretakerAssignment: boolean;
    visitReminder: boolean;
    visitStarted: boolean;
    serviceCompleted: boolean;
    newPhoto: boolean;
    newVideo: boolean;
    newChatMessage: boolean;
    invoiceGenerated: boolean;
  };
  whatsappEvents: {
    bookingConfirmation: boolean;
    reminder48h: boolean;
    reminder24h: boolean;
    visitCommencement: boolean;
    serviceCompletion: boolean;
    newMediaAvailable: boolean;
  };
  privacyHideCemeteryInPreviews: boolean;
}

// -----------------------------------------------------------------------------
// Admin Management Dashboard Types
// -----------------------------------------------------------------------------
export type AdminNavSection =
  | 'overview'
  | 'users'
  | 'services'
  | 'sessions'
  | 'bookings'
  | 'payments'
  | 'expenses'
  | 'expense_heads'
  | 'cemeteries'
  | 'caretakers'
  | 'grave_verification'
  | 'notifications'
  | 'support'
  | 'reports'
  | 'landing_content'
  | 'settings';

export interface AdminSectionPermission {
  read: boolean;
  edit: boolean;
}

export type AdminPermissionsMap = Partial<Record<AdminNavSection, AdminSectionPermission>>;

export interface DelegatedAdminRecord {
  uid: string;
  email: string;
  fullName: string;
  role: 'delegated_admin';
  active: boolean;
  permissions: AdminPermissionsMap;
  updatedBy: string;
  updatedAt: string;
}

export interface PaymentRefundEntry {
  refundRef: string;
  amountPkr: number;
  reason: string;
  processedBy: string;
  processedAt: string;
  gatewayStatus: 'refunded' | 'partially_refunded';
}

export interface AdminPaymentRecord {
  id: string;
  paymentCode: string;
  ownerId: string;
  bookingId: string;
  bookingRef?: string;
  graveId?: string;
  graveCode?: string;
  customerName?: string;
  transactionRef: string;
  invoiceNumber?: string;
  amountPkr: number;
  currency: 'PKR' | 'GBP' | 'USD' | 'AED';
  method?: string;
  gatewayProvider?: string;
  gatewayVerified?: boolean;
  status: 'pending' | 'processing' | 'successful' | 'failed' | 'refunded' | 'partially_refunded';
  refundAmountPkr?: number;
  refundRef?: string;
  refundReason?: string;
  refundedAt?: string;
  refundHistory?: PaymentRefundEntry[];
  createdAt: string;
  createdAtMs: number;
}

export interface ExpenseHead {
  id: string;
  code: string;
  name: string;
  description: string;
  active: boolean;
  createdAt: string;
}

export interface ExpenseRecord {
  id: string;
  expenseCode: string;
  expenseHeadId: string;
  expenseHeadName: string;
  title: string;
  amountPkr: number;
  expenseDate: string;
  paymentMethod: string;
  paidTo: string;
  referenceNumber: string;
  description: string;
  referenceNote: string;
  receiptFileName?: string;
  receiptMimeType?: string;
  receiptDataUrl?: string;
  createdBy: string;
  addedByEmail?: string;
  createdAt: string;
  createdAtMs: number;
}

export interface AdminCemetery {
  id: string;
  cemeteryId: string;
  name: string;
  city: string;
  address: string;
  sections?: string[];
  gpsLocation?: string;
  active: boolean;
  updatedAt: string;
}

export interface AdminCaretaker {
  id: string;
  caretakerCode: string;
  fullName: string;
  city: string;
  phone?: string;
  verificationStatus?: 'verified' | 'pending' | 'suspended';
  assignedCemeteries?: string[];
  active: boolean;
  updatedAt: string;
}

export interface AdminCustomerConsent {
  ownerId: string;
  whatsappOptIn: boolean;
  pushOptIn: boolean;
  emailOptIn: boolean;
  updatedAt: string;
}

export interface AdminNotificationRecord {
  id: string;
  ownerId: string;
  channel: 'push' | 'whatsapp' | 'in_app';
  eventType: string;
  sessionId?: string;
  templateName?: string;
  titleEn: string;
  titleUr?: string;
  bodyEn: string;
  bodyUr?: string;
  deliveryStatus?: 'delivered' | 'queued' | 'read' | 'failed' | 'skipped_opted_out';
  failureReason?: string;
  read: boolean;
  createdAt: string;
  createdAtMs: number;
}

export interface AdminAnnouncement {
  id: string;
  titleEn: string;
  titleUr?: string;
  bodyEn: string;
  bodyUr?: string;
  audience: 'all_customers' | 'verified_users' | 'pending_users';
  active: boolean;
  createdAt: string;
}

export interface AdminSupportTicket {
  id: string;
  ownerId: string;
  subject: string;
  category: SupportCategory;
  bookingRef?: string;
  message: string;
  status: 'open' | 'in_review' | 'resolved';
  adminReply?: string;
  createdAt: string;
  createdAtMs: number;
}

export interface AdminAuditLog {
  id: string;
  actorId: string;
  actorEmail?: string;
  action: string;
  resourcePath: string;
  details?: string;
  createdAt: string;
  createdAtMs: number;
}

export interface AdminSettings {
  businessName: string;
  defaultCurrency: 'PKR' | 'GBP' | 'USD' | 'AED';
  taxRatePercent: number;
  supportEmail: string;
  supportWhatsapp: string;
  autoApproveAccounts: boolean;
  updatedAt: string;
}

// -----------------------------------------------------------------------------
// Public Landing Page Content & Admin CMS Types
// -----------------------------------------------------------------------------
export interface PublicSiteConfig {
  heroHeadline: string;
  heroDescription: string;
  heroImageUrl: string;
  heroPrimaryCtaText: string;
  heroPrimaryCtaLink: string;
  heroSecondaryCtaText: string;
  heroSecondaryCtaLink: string;
  aboutHeading: string;
  aboutDescription: string;
  aboutImageUrl: string;
  contactEmail: string;
  contactWhatsapp: string;
  contactAddress: string;
  footerDescription: string;
  socialFacebook: string;
  socialTiktok?: string;
  socialInstagram: string;
  socialYoutube: string;
  socialLinkedin: string;
  privacyPolicyUrl: string;
  termsUrl: string;
  providerAgreementUrl: string;
  cancellationPolicyUrl: string;
  seoPageTitle: string;
  seoMetaDescription: string;
  seoCanonicalUrl: string;
  seoOgTitle: string;
  seoOgDescription: string;
  seoOgImageUrl: string;
  seoFaviconUrl: string;
  updatedAt?: string;
}

export type WorkProgressStage = 'before' | 'during' | 'after';

export interface PublicWorkProgressItem {
  id: string;
  title: string;
  stage: WorkProgressStage;
  mediaType: 'image' | 'video';
  mediaUrl: string;
  thumbnailUrl?: string;
  caption: string;
  serviceId?: string;
  serviceName: string;
  city: string;
  cemeteryName: string;
  completionDate: string;
  approvedForPublic: boolean;
  published: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface PublicCustomerReview {
  id: string;
  displayName: string;
  rating: number;
  reviewText: string;
  serviceCategory: string;
  reviewDate: string;
  approvedForPublic: boolean;
  published: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface PublicContactInquiry {
  inquiryRef: string;
  fullName: string;
  email: string;
  phone: string;
  topic: string;
  message: string;
  receivedAt: string;
}


