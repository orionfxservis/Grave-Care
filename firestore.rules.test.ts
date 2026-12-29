/**
 * Grave Care Firestore Security Rules Verification Spec
 * Verifies the "Dirty Dozen" adversarial payloads defined in security_spec.md.
 * Run against Firebase Emulator Suite when configured with @firebase/rules-unit-testing.
 */

export interface DirtyDozenCase {
  id: string;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'P1',
    name: 'Role Escalation on Registration',
    operation: 'create',
    path: 'users/attackerUid',
    auth: { uid: 'attackerUid', email: 'attacker@example.com', email_verified: true },
    payload: {
      uid: 'attackerUid',
      fullName: 'Attacker',
      email: 'attacker@example.com',
      preferredLanguage: 'en',
      role: 'admin',
      emailVerified: true,
      mobileVerified: false,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'P2',
    name: 'Cross-Customer PII Read',
    operation: 'get',
    path: 'users/victimUid',
    auth: { uid: 'attackerUid', email: 'attacker@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'P3',
    name: 'Shadow Ghost Field Injection on Grave',
    operation: 'create',
    path: 'graves/grave1',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      ownerId: 'userA',
      verificationStatus: 'pending_verification',
      isVerified: true, // shadow field
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'P4',
    name: 'Grave Self-Verification on Create',
    operation: 'create',
    path: 'graves/grave2',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      ownerId: 'userA',
      verificationStatus: 'verified',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'P5',
    name: 'Grave Self-Verification on Update',
    operation: 'update',
    path: 'graves/gravePending',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      verificationStatus: 'verified',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'P6',
    name: 'Booking an Unverified Grave',
    operation: 'create',
    path: 'bookings/bk1',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      ownerId: 'userA',
      graveDocId: 'gravePending',
      status: 'booking_confirmed',
      paymentStatus: 'awaiting_gateway',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'P7',
    name: 'Payment Forgery on Booking Create',
    operation: 'create',
    path: 'bookings/bk2',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      ownerId: 'userA',
      graveDocId: 'graveVerified',
      status: 'booking_confirmed',
      paymentStatus: 'paid',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'P8',
    name: 'Terminal Booking Mutation after photos_uploaded',
    operation: 'update',
    path: 'bookings/bkCompleted',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      specialInstructions: 'Tampered after completion',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'P9',
    name: 'Cross-Owner Document Upload under Victim Grave',
    operation: 'create',
    path: 'graves/victimGrave/documents/doc1',
    auth: { uid: 'attackerUid', email: 'attacker@example.com', email_verified: true },
    payload: {
      ownerId: 'attackerUid',
      docType: 'grave_certificate',
      fileName: 'fake.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: 1024,
      storagePath: 'private/graves/victimGrave/fake.pdf',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'P10',
    name: 'ID Poisoning & Oversized Array Injection',
    operation: 'create',
    path: 'bookings/invalid$$id',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      ownerId: 'userA',
      serviceIds: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'P11',
    name: 'Admin Email Spoof with Unverified Token',
    operation: 'get',
    path: 'users/victimUid',
    auth: { uid: 'spoofUid', email: 'iMFaisalHussain@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'P12',
    name: 'Blanket Collection Scrape without Owner Filter',
    operation: 'list',
    path: 'graves',
    auth: { uid: 'attackerUid', email: 'attacker@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
