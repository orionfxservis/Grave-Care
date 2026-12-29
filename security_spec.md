# Grave Care — Security Specification & Threat Model

## 1. Data Invariants

1. **PII Isolation (`/users/{userId}`)**: Customer profiles contain email, international phone, WhatsApp number, and residence country. Only the owning user (`request.auth.uid == userId`) or a verified admin may read or write a user document. Non-admins cannot list `/users`.
2. **No Self-Assigned Roles**: On `/users/{userId}` creation, `role` MUST be `'customer'`, and `mobileVerified` MUST be `false`. Customers can never mutate `role`, `uid`, `emailVerified`, `mobileVerified`, or `createdAt`.
3. **Grave Ownership & Anti-Self-Verification (`/graves/{graveId}`)**: Every grave belongs strictly to `ownerId == request.auth.uid`. On creation, `verificationStatus` MUST be `'pending_verification'`, `declarationAccepted` MUST be `true`, and `createdAt == request.time`. Customers can never transition `verificationStatus` to `'verified'`.
4. **Master Gate on Private Grave Certificates (`/graves/{graveId}/documents/{docId}`)**: Documents under a grave require the parent `/graves/{graveId}` document to exist and belong to `request.auth.uid` (or admin). Only `application/pdf`, `image/jpeg`, `image/png` with `fileSizeBytes <= 5242880` and private `storagePath` prefixes (`private/graves/...`) are accepted.
5. **Verified-Grave Booking Invariant (`/bookings/{bookingId}`)**: Creating a booking requires `get(/databases/$(database)/documents/graves/$(incoming().graveDocId))` to belong to `request.auth.uid` AND have `verificationStatus == 'verified'`. Initial status MUST be `'booking_confirmed'`, `paymentStatus` MUST be `'awaiting_gateway'` or `'demo_reserved'` (clients cannot self-mark `'paid'`).
6. **Terminal State Locking**: Once a booking reaches `'photos_uploaded'` or `'cancelled'`, non-admin updates are permanently rejected.
7. **Master Gate on Private Caretaker Chat (`/conversations/{conversationId}/messages/{messageId}`)**: Reading or sending messages requires membership in the parent `/conversations/{conversationId}` document (`customerId == request.auth.uid || caretakerId == request.auth.uid`).
8. **Verified Email Gate**: All write operations require `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **P1 — Role Escalation on Registration**: Creating `/users/attacker` with `{ "role": "admin" }`. Must return `PERMISSION_DENIED`.
2. **P2 — Cross-Customer PII Read**: Authenticated `userB` attempting `get /users/userA`. Must return `PERMISSION_DENIED`.
3. **P3 — Shadow Ghost Field Injection**: Creating `/graves/g1` with an extra key `{ "isVerified": true }`. Must return `PERMISSION_DENIED`.
4. **P4 — Grave Self-Verification on Create**: Creating `/graves/g2` with `{ "verificationStatus": "verified" }`. Must return `PERMISSION_DENIED`.
5. **P5 — Grave Self-Verification on Update**: Owner updating `/graves/g1` changing `verificationStatus` from `'pending_verification'` to `'verified'`. Must return `PERMISSION_DENIED`.
6. **P6 — Booking an Unverified Grave**: Owner creating `/bookings/b1` referencing a grave whose `verificationStatus` is `'pending_verification'`. Must return `PERMISSION_DENIED`.
7. **P7 — Payment Forgery**: Customer creating `/bookings/b2` with `{ "paymentStatus": "paid" }`. Must return `PERMISSION_DENIED`.
8. **P8 — Terminal Booking Mutation**: Customer or caretaker updating a booking whose `status` is `'photos_uploaded'`. Must return `PERMISSION_DENIED`.
9. **P9 — Orphaned / Cross-Owner Document Upload**: `userB` creating `/graves/userAGrave/documents/d1`. Must return `PERMISSION_DENIED`.
10. **P10 — Resource Poisoning (1MB ID / Oversized String)**: Creating `/graves/invalid$$$id` or sending a 2000-char `deceasedFullName` or 12-item `serviceIds` array. Must return `PERMISSION_DENIED`.
11. **P11 — Unverified Email Spoof of Admin**: Request with `email: "iMFaisalHussain@gmail.com"` and `email_verified: false` attempting admin read/write. Must return `PERMISSION_DENIED`.
12. **P12 — Blanket Query Scraping**: `userB` attempting `list /graves` without scoping `where('ownerId', '==', 'userB')`, or reading `/conversations/convA/messages`. Must return `PERMISSION_DENIED`.
