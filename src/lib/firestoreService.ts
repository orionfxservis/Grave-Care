import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  type Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { normalizeServiceCategory } from '../data/servicesCatalog';
import { formatSessionDateEn, formatSessionDateUr } from './sessionDates';
import {
  AccountStatus,
  AdminAnnouncement,
  AppNotification,
  BookingRecord,
  BookingServiceSnapshot,
  CareService,
  ChatMessage,
  ConversationThread,
  CustomerProfile,
  GraveDocumentMeta,
  GraveRecord,
  SupportCategory,
  VisitingSession,
} from '../types/app';

function formatTimestamp(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  if (typeof ts === 'string' && ts.trim()) {
    return ts;
  }
  return new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function clampString(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

export async function fetchCustomerProfile(uid: string): Promise<CustomerProfile | null> {
  const path = `customers/${uid}`;
  try {
    let snap = await getDoc(doc(db, 'customers', uid));
    if (!snap.exists()) {
      snap = await getDoc(doc(db, 'users', uid));
    }
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: d.uid,
      fullName: d.fullName,
      email: d.email,
      countryCode: d.countryCode ?? '+44',
      mobileNumber: d.mobileNumber ?? '',
      internationalMobileNumber: d.internationalMobileNumber ?? '',
      whatsappNumber: d.whatsappNumber ?? '',
      countryOfResidence: d.countryOfResidence ?? '',
      preferredLanguage: d.preferredLanguage === 'ur' ? 'ur' : 'en',
      role: d.role ?? 'customer',
      emailVerified: Boolean(d.emailVerified),
      mobileVerified: Boolean(d.mobileVerified),
      accountStatus: (d.accountStatus as AccountStatus) || 'pending',
      accountStatusNote: d.accountStatusNote || '',
      reviewedBy: d.reviewedBy || '',
      reviewedAt: d.reviewedAt ? formatTimestamp(d.reviewedAt) : '',
      createdAt: formatTimestamp(d.createdAt),
      createdAtMs: d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : Date.now(),
      isDemo: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createCustomerProfile(profile: CustomerProfile): Promise<void> {
  const path = `customers/${profile.uid}`;
  try {
    const uid = clampString(profile.uid, 128);
    const [custSnap, userSnap] = await Promise.all([
      getDoc(doc(db, 'customers', uid)),
      getDoc(doc(db, 'users', uid)),
    ]);

    const payload = {
      uid,
      fullName: clampString(profile.fullName || 'Customer', 120),
      email: clampString(profile.email, 180).toLowerCase(),
      countryCode: clampString(profile.countryCode || '+44', 8),
      mobileNumber: clampString(profile.mobileNumber, 24),
      internationalMobileNumber: clampString(profile.internationalMobileNumber, 24),
      whatsappNumber: clampString(profile.whatsappNumber, 28),
      countryOfResidence: clampString(profile.countryOfResidence, 80),
      preferredLanguage: profile.preferredLanguage === 'ur' ? 'ur' : 'en',
      role: 'customer',
      accountStatus: 'pending',
      emailVerified: Boolean(profile.emailVerified),
      mobileVerified: Boolean(profile.mobileVerified),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const editableUpdates: Record<string, unknown> = {
      fullName: payload.fullName,
      countryCode: payload.countryCode,
      mobileNumber: payload.mobileNumber,
      internationalMobileNumber: payload.internationalMobileNumber,
      whatsappNumber: payload.whatsappNumber,
      countryOfResidence: payload.countryOfResidence,
      preferredLanguage: payload.preferredLanguage,
      updatedAt: serverTimestamp(),
    };

    const custExists = custSnap.exists();
    const userExists = userSnap.exists();

    if (!custExists || !userExists) {
      const batch = writeBatch(db);
      if (!custExists) batch.set(doc(db, 'customers', uid), payload);
      if (!userExists) batch.set(doc(db, 'users', uid), payload);
      await batch.commit();
    }

    if (custExists) {
      await updateDoc(doc(db, 'customers', uid), editableUpdates);
      if (profile.emailVerified && !custSnap.data()?.emailVerified) {
        await updateDoc(doc(db, 'customers', uid), {
          emailVerified: true,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    }
    if (userExists) {
      await updateDoc(doc(db, 'users', uid), editableUpdates).catch(() => {});
      if (profile.emailVerified && !userSnap.data()?.emailVerified) {
        await updateDoc(doc(db, 'users', uid), {
          emailVerified: true,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitAccountApprovalNotification(profile: CustomerProfile): Promise<void> {
  const uid = clampString(profile.uid, 128);
  if (!uid) return;
  const docId = `approval_req_${uid}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const ref = doc(db, 'notifications', docId);
  try {
    const existing = await getDoc(ref).catch(() => null);
    if (existing && existing.exists()) return;
    const phonePart = profile.mobileNumber
      ? `${profile.countryCode || ''} ${profile.mobileNumber}`.trim()
      : 'Phone pending';
    const statusLabel = profile.emailVerified ? 'Email Verified' : 'Email Pending';
    await setDoc(ref, {
      ownerId: uid,
      channel: 'in_app',
      eventType: 'new_customer_approval_request',
      titleEn: clampString(`New Account Approval Request: ${profile.fullName || 'Customer'}`, 140),
      titleUr: clampString(`نئے اکاؤنٹ کی منظوری کی درخواست: ${profile.fullName || 'کسٹمر'}`, 160),
      bodyEn: clampString(`${profile.email} · ${phonePart} · ${statusLabel}`, 500),
      bodyUr: clampString(`${profile.email} · ${phonePart} · ${statusLabel}`, 500),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking notification write; customer record remains the source of truth
  }
}

export async function submitLoginHoldNotification(email: string): Promise<void> {
  const cleanEmail = clampString(email.toLowerCase(), 180);
  if (!cleanEmail) return;
  const docId = `hold_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'notifications', docId), {
      ownerId: 'admin_security',
      channel: 'in_app',
      eventType: 'account_login_hold',
      titleEn: clampString(`Account On Hold: ${cleanEmail}`, 140),
      titleUr: clampString(`اکاؤنٹ ہولڈ پر ہے: ${cleanEmail}`, 160),
      bodyEn: clampString(
        `User (${cleanEmail}) entered the wrong password 3 times during login. The account is now on hold. Please contact or assist the user.`,
        500,
      ),
      bodyUr: clampString(
        `صارف (${cleanEmail}) نے لاگ ان کے دوران 3 مرتبہ غلط پاس ورڈ درج کیا۔ اکاؤنٹ اب ہولڈ پر ہے۔`,
        500,
      ),
      deliveryStatus: 'delivered',
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking alert; hold state remains enforced in the login UI
  }
}

export async function submitContactAdministratorNotification(params: {
  userName: string;
  whatsappNumber: string;
  message: string;
  email?: string;
}): Promise<string> {
  const userName = clampString(params.userName, 80);
  const whatsappNumber = clampString(params.whatsappNumber, 32);
  const message = clampString(params.message, 360);
  const email = clampString(params.email, 120);

  if (userName.length < 2) {
    throw new Error('Please enter your name (at least 2 characters).');
  }
  if (whatsappNumber.length < 6) {
    throw new Error('Please enter a valid WhatsApp number.');
  }
  if (message.length < 5) {
    throw new Error('Please enter your message (at least 5 characters).');
  }

  const docId = `contact_admin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const emailPart = email ? ` · Email: ${email}` : '';
  await setDoc(doc(db, 'notifications', docId), {
    ownerId: 'admin_support',
    channel: 'in_app',
    eventType: 'contact_administrator_request',
    titleEn: clampString(`Contact Administrator: ${userName}`, 140),
    titleUr: clampString(`ایڈمن سے رابطہ: ${userName}`, 160),
    bodyEn: clampString(`WhatsApp: ${whatsappNumber}${emailPart} · Message: ${message}`, 500),
    bodyUr: clampString(`واٹس ایپ: ${whatsappNumber}${emailPart} · پیغام: ${message}`, 500),
    deliveryStatus: 'delivered',
    read: false,
    createdAt: serverTimestamp(),
  });
  return docId;
}

export async function markCustomerEmailVerifiedInFirestore(uid: string): Promise<void> {
  const path = `customers/${uid}`;
  try {
    const payload = {
      emailVerified: true,
      updatedAt: serverTimestamp(),
    };
    await Promise.all([
      updateDoc(doc(db, 'customers', uid), payload).catch(() => {}),
      updateDoc(doc(db, 'users', uid), payload).catch(() => {}),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCustomerProfileFields(
  uid: string,
  updates: Partial<
    Pick<
      CustomerProfile,
      | 'fullName'
      | 'countryCode'
      | 'mobileNumber'
      | 'internationalMobileNumber'
      | 'whatsappNumber'
      | 'countryOfResidence'
      | 'preferredLanguage'
    >
  >,
): Promise<void> {
  const path = `customers/${uid}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.fullName !== undefined) payload.fullName = clampString(updates.fullName, 120);
    if (updates.countryCode !== undefined) payload.countryCode = clampString(updates.countryCode, 8);
    if (updates.mobileNumber !== undefined) payload.mobileNumber = clampString(updates.mobileNumber, 24);
    if (updates.internationalMobileNumber !== undefined)
      payload.internationalMobileNumber = clampString(updates.internationalMobileNumber, 24);
    if (updates.whatsappNumber !== undefined) payload.whatsappNumber = clampString(updates.whatsappNumber, 28);
    if (updates.countryOfResidence !== undefined)
      payload.countryOfResidence = clampString(updates.countryOfResidence, 80);
    if (updates.preferredLanguage !== undefined) payload.preferredLanguage = updates.preferredLanguage;
    await Promise.all([
      updateDoc(doc(db, 'customers', uid), payload).catch(() => {}),
      updateDoc(doc(db, 'users', uid), payload).catch(() => {}),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markCustomerMobileVerifiedInFirestore(uid: string): Promise<void> {
  const path = `customers/${uid}`;
  try {
    const payload = {
      mobileVerified: true,
      updatedAt: serverTimestamp(),
    };
    await Promise.all([
      updateDoc(doc(db, 'customers', uid), payload).catch(() => {}),
      updateDoc(doc(db, 'users', uid), payload).catch(() => {}),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchCemeteriesFromFirestore(): Promise<
  Array<{ id: string; name: string; city: string; address: string; active: boolean }>
> {
  const path = 'cemeteries';
  try {
    const q = query(collection(db, path), where('active', '==', true), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || ''),
        city: String(data.city || 'Karachi'),
        address: String(data.address || ''),
        active: Boolean(data.active),
      };
    });
  } catch {
    return [];
  }
}

export async function saveCustomerConsentInFirestore(
  uid: string,
  consent: { whatsappOptIn: boolean; pushOptIn: boolean; emailOptIn: boolean },
): Promise<void> {
  const path = `customer_consents/${uid}`;
  try {
    await setDoc(
      doc(db, 'customer_consents', uid),
      {
        ownerId: clampString(uid, 128),
        whatsappOptIn: Boolean(consent.whatsappOptIn),
        pushOptIn: Boolean(consent.pushOptIn),
        emailOptIn: Boolean(consent.emailOptIn),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserGraves(uid: string): Promise<GraveRecord[]> {
  const path = 'graves';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const graves: GraveRecord[] = [];
    for (const d of snap.docs) {
      const data = d.data();
      let docsMeta: GraveDocumentMeta[] = [];
      try {
        const docSnap = await getDocs(
          query(
            collection(db, 'graves', d.id, 'documents'),
            where('ownerId', '==', uid),
            limit(20),
          ),
        );
        docsMeta = docSnap.docs.map((docItem) => {
          const dd = docItem.data();
          return {
            id: docItem.id,
            ownerId: dd.ownerId,
            docType: dd.docType,
            fileName: dd.fileName,
            mimeType: dd.mimeType,
            fileSizeBytes: dd.fileSizeBytes,
            storagePath: dd.storagePath,
            uploadedAt: formatTimestamp(dd.createdAt),
          };
        });
      } catch {
        docsMeta = [];
      }

      graves.push({
        id: d.id,
        graveCode: data.graveCode,
        registrationRef: data.registrationRef,
        ownerId: data.ownerId,
        deceasedFullName: data.deceasedFullName,
        fatherOrSpouseName: data.fatherOrSpouseName,
        dateOfBirth: data.dateOfBirth || '',
        dateOfDeath: data.dateOfDeath,
        gender: data.gender || 'unspecified',
        relationship: data.relationship,
        additionalInfo: data.additionalInfo || '',
        country: data.country,
        city: data.city,
        cemeteryName: data.cemeteryName,
        cemeteryAddress: data.cemeteryAddress,
        block: data.block || '',
        section: data.section || '',
        graveNumber: data.graveNumber,
        rowNumber: data.rowNumber || '',
        plotNumber: data.plotNumber || '',
        nearbyLandmark: data.nearbyLandmark || '',
        gpsCoordinates: data.gpsCoordinates || '',
        verificationStatus: data.verificationStatus,
        reviewNote: data.reviewNote || '',
        declarationAccepted: Boolean(data.declarationAccepted),
        lastMaintenanceDate: data.lastMaintenanceDate || 'Not yet serviced',
        nextScheduledVisit: data.nextScheduledVisit || 'Awaiting verification',
        documents: docsMeta,
        verificationHistory: [
          {
            status: 'pending_verification',
            date: formatTimestamp(data.createdAt),
            note: 'Registration submitted with supporting documents.',
            noteUr: 'معاون دستاویزات کے ساتھ رجسٹریشن جمع کرائی گئی۔',
          },
          ...(data.verificationStatus && data.verificationStatus !== 'pending_verification'
            ? [
                {
                  status: data.verificationStatus,
                  date: formatTimestamp(data.updatedAt),
                  note: data.reviewNote || `Status updated to ${data.verificationStatus.replace(/_/g, ' ')}.`,
                  noteUr: data.reviewNote || 'تصدیقی کیفیت اپڈیٹ کر دی گئی ہے۔',
                },
              ]
            : []),
        ],
        createdAt: formatTimestamp(data.createdAt),
        createdAtMs: data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now(),
        isDemo: false,
      });
    }
    return graves;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createGraveInFirestore(
  grave: Omit<GraveRecord, 'id' | 'createdAt' | 'verificationHistory'>,
): Promise<{ graveId: string; documents: GraveDocumentMeta[] }> {
  const path = 'graves';
  try {
    const graveRef = await addDoc(collection(db, path), {
      graveCode: clampString(grave.graveCode, 32),
      registrationRef: clampString(grave.registrationRef, 36),
      ownerId: clampString(grave.ownerId, 128),
      deceasedFullName: clampString(grave.deceasedFullName, 120),
      fatherOrSpouseName: clampString(grave.fatherOrSpouseName, 120),
      dateOfBirth: clampString(grave.dateOfBirth, 20),
      dateOfDeath: clampString(grave.dateOfDeath, 20),
      gender: grave.gender || 'unspecified',
      relationship: clampString(grave.relationship, 60),
      additionalInfo: clampString(grave.additionalInfo, 600),
      country: clampString(grave.country || 'Pakistan', 40),
      city: clampString(grave.city, 60),
      cemeteryName: clampString(grave.cemeteryName, 140),
      cemeteryAddress: clampString(grave.cemeteryAddress, 240),
      block: clampString(grave.block, 60),
      section: clampString(grave.section, 60),
      graveNumber: clampString(grave.graveNumber, 40),
      rowNumber: clampString(grave.rowNumber, 40),
      plotNumber: clampString(grave.plotNumber, 40),
      nearbyLandmark: clampString(grave.nearbyLandmark, 160),
      gpsCoordinates: clampString(grave.gpsCoordinates, 64),
      verificationStatus: 'pending_verification',
      declarationAccepted: true,
      lastMaintenanceDate: '',
      nextScheduledVisit: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const persistedDocs: GraveDocumentMeta[] = [];
    for (const fileMeta of grave.documents.slice(0, 6)) {
      const storagePath = clampString(
        `private/graves/${graveRef.id}/${fileMeta.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
        300,
      );
      const docPayload = {
        ownerId: clampString(grave.ownerId, 128),
        graveDocId: graveRef.id,
        docType: fileMeta.docType,
        fileName: clampString(fileMeta.fileName, 180),
        mimeType: fileMeta.mimeType,
        fileSizeBytes: Number(fileMeta.fileSizeBytes) || 1024,
        storagePath,
        createdAt: serverTimestamp(),
      };
      const docRef = await addDoc(collection(db, 'graves', graveRef.id, 'documents'), docPayload);
      await addDoc(collection(db, 'grave_certificates'), docPayload).catch(() => {});
      persistedDocs.push({
        ...fileMeta,
        id: docRef.id,
        storagePath,
      });
    }

    return { graveId: graveRef.id, documents: persistedDocs };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function addGraveDocumentInFirestore(
  graveDocId: string,
  ownerId: string,
  fileMeta: Omit<GraveDocumentMeta, 'id' | 'uploadedAt' | 'localPreviewUrl'>,
): Promise<string> {
  const path = `graves/${graveDocId}/documents`;
  try {
    const storagePath = clampString(
      `private/graves/${graveDocId}/${fileMeta.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
      300,
    );
    const docPayload = {
      ownerId: clampString(ownerId, 128),
      graveDocId: clampString(graveDocId, 128),
      docType: fileMeta.docType,
      fileName: clampString(fileMeta.fileName, 180),
      mimeType: fileMeta.mimeType,
      fileSizeBytes: Number(fileMeta.fileSizeBytes) || 1024,
      storagePath,
      createdAt: serverTimestamp(),
    };
    const docRef = await addDoc(collection(db, 'graves', graveDocId, 'documents'), docPayload);
    await addDoc(collection(db, 'grave_certificates'), docPayload).catch(() => {});
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserBookings(uid: string): Promise<BookingRecord[]> {
  const path = 'bookings';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const rawSnapshots = Array.isArray(data.serviceSnapshots) ? data.serviceSnapshots : undefined;
      const serviceSnapshots: BookingServiceSnapshot[] | undefined = rawSnapshots
        ? rawSnapshots.map((s: Record<string, unknown>) => ({
            serviceId: String(s.serviceId || ''),
            serviceCode: String(s.serviceCode || ''),
            titleEn: String(s.titleEn || ''),
            titleUr: String(s.titleUr || s.titleEn || ''),
            version: Number(s.version) || 1,
            pricePkr: Number(s.pricePkr) || 0,
            additionalChargePkr: Number(s.additionalChargePkr) || 0,
          }))
        : undefined;
      return {
        id: d.id,
        bookingRef: data.bookingRef,
        ownerId: data.ownerId,
        graveDocId: data.graveDocId,
        graveCode: data.graveCode,
        deceasedName: data.deceasedName,
        cemeteryName: data.cemeteryName,
        city: data.city,
        sessionId: data.sessionId,
        sessionDate: data.sessionDate,
        timeSlot: data.timeSlot,
        serviceIds: Array.isArray(data.serviceIds) ? data.serviceIds : [],
        serviceNames: Array.isArray(data.serviceNames) ? data.serviceNames : [],
        serviceSnapshots,
        subtotalPkr: typeof data.subtotalPkr === 'number' ? data.subtotalPkr : undefined,
        additionalChargesPkr:
          typeof data.additionalChargesPkr === 'number' ? data.additionalChargesPkr : undefined,
        additionalChargesLabel: data.additionalChargesLabel
          ? String(data.additionalChargesLabel)
          : undefined,
        taxPkr: typeof data.taxPkr === 'number' ? data.taxPkr : undefined,
        discountPkr: typeof data.discountPkr === 'number' ? data.discountPkr : undefined,
        discountCode: data.discountCode ? String(data.discountCode) : undefined,
        totalPkr: Number(data.totalPkr) || 0,
        specialInstructions: data.specialInstructions || '',
        status: data.status,
        paymentStatus: data.paymentStatus,
        assignedCaretakerId: data.assignedCaretakerId || 'ct-tariq-khi-01',
        assignedCaretakerName: data.assignedCaretakerName || 'Muhammad Tariq Siddiqui',
        caretakerCode: 'CT-KHI-014',
        createdAt: formatTimestamp(data.createdAt),
        invoiceNumber: data.invoiceNumber ? String(data.invoiceNumber) : `INV-${data.bookingRef}`,
        transactionRef: data.transactionRef ? String(data.transactionRef) : undefined,
        paymentMethodLabel: data.paymentMethodLabel ? String(data.paymentMethodLabel) : undefined,
        slotId: data.slotId ? String(data.slotId) : undefined,
        currency: (data.currency as BookingRecord['currency']) || 'PKR',
        isDemo: false,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createBookingInFirestore(
  booking: Omit<BookingRecord, 'id' | 'createdAt' | 'beforePhotoUrl' | 'afterPhotoUrl' | 'flowerPhotoUrl'>,
  customerName?: string,
): Promise<string> {
  const path = 'bookings';
  try {
    const isVerifiedTxn = Boolean(
      booking.transactionRef && /^TXN-[A-Z0-9-]{6,40}$/.test(booking.transactionRef),
    );
    const resolvedPaymentStatus = isVerifiedTxn ? 'successful' : 'pending';
    const resolvedInvoice = clampString(
      booking.invoiceNumber || `INV-${booking.bookingRef}`,
      64,
    );

    const payload: Record<string, unknown> = {
      bookingRef: clampString(booking.bookingRef, 32),
      ownerId: clampString(booking.ownerId, 128),
      graveDocId: clampString(booking.graveDocId, 128),
      graveCode: clampString(booking.graveCode, 32),
      deceasedName: clampString(booking.deceasedName, 120),
      cemeteryName: clampString(booking.cemeteryName, 140),
      city: clampString(booking.city, 60),
      sessionId: clampString(booking.sessionId, 64),
      sessionDate: clampString(booking.sessionDate, 48),
      timeSlot: clampString(booking.timeSlot, 48),
      serviceIds: booking.serviceIds.slice(0, 7),
      serviceNames: booking.serviceNames.slice(0, 7),
      totalPkr: Number(booking.totalPkr),
      currency: booking.currency || 'PKR',
      specialInstructions: clampString(booking.specialInstructions, 500),
      status: 'booking_confirmed',
      paymentStatus: resolvedPaymentStatus,
      invoiceNumber: resolvedInvoice,
      assignedCaretakerId: clampString(booking.assignedCaretakerId || 'ct-tariq-khi-01', 128),
      assignedCaretakerName: clampString(booking.assignedCaretakerName || 'Muhammad Tariq Siddiqui', 120),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (booking.slotId) payload.slotId = clampString(booking.slotId, 64);
    if (isVerifiedTxn && booking.transactionRef) {
      payload.transactionRef = clampString(booking.transactionRef, 80);
    }
    if (booking.paymentMethodLabel) {
      payload.paymentMethodLabel = clampString(booking.paymentMethodLabel, 120);
    }
    if (booking.serviceSnapshots && booking.serviceSnapshots.length > 0) {
      payload.serviceSnapshots = booking.serviceSnapshots.slice(0, 7).map((s) => ({
        serviceId: clampString(s.serviceId, 64),
        serviceCode: clampString(s.serviceCode, 32),
        titleEn: clampString(s.titleEn, 120),
        titleUr: clampString(s.titleUr, 120),
        version: Number(s.version) || 1,
        pricePkr: Number(s.pricePkr) || 0,
        additionalChargePkr: Number(s.additionalChargePkr) || 0,
      }));
    }
    if (typeof booking.subtotalPkr === 'number') payload.subtotalPkr = booking.subtotalPkr;
    if (typeof booking.additionalChargesPkr === 'number')
      payload.additionalChargesPkr = booking.additionalChargesPkr;
    if (booking.additionalChargesLabel)
      payload.additionalChargesLabel = clampString(booking.additionalChargesLabel, 140);
    if (typeof booking.taxPkr === 'number') payload.taxPkr = booking.taxPkr;
    if (typeof booking.discountPkr === 'number') payload.discountPkr = booking.discountPkr;
    if (booking.discountCode) payload.discountCode = clampString(booking.discountCode, 32);

    // Step 1: Atomic Firestore transaction — reserve visiting session slot + create booking
    const bookingRefDoc = doc(collection(db, path));
    const sessionRef = doc(db, 'visiting_sessions', clampString(booking.sessionId, 64));
    const canonicalSlotDocId = booking.slotId
      ? `${clampString(booking.sessionId, 64)}_${clampString(booking.slotId, 48)}`.replace(/[^a-zA-Z0-9_-]/g, '_')
      : '';
    const slotDocRef = canonicalSlotDocId ? doc(db, 'time_slots', canonicalSlotDocId) : null;

    await runTransaction(db, async (tx) => {
      const sessSnap = await tx.get(sessionRef);
      const slotSnap = slotDocRef ? await tx.get(slotDocRef) : null;

      if (sessSnap.exists()) {
        const sData = sessSnap.data();
        const curRemaining = Number(sData.slotsRemaining ?? 0);
        if (curRemaining <= 0 || sData.status === 'closed' || sData.status === 'cancelled') {
          throw new Error('This visiting session has no remaining slot capacity.');
        }
        const rawSlots = Array.isArray(sData.timeSlots) ? sData.timeSlots : [];
        const updatedSlots = rawSlots.map((sl: Record<string, unknown>) => {
          const matches =
            (booking.slotId && String(sl.id) === booking.slotId) ||
            String(sl.labelEn) === booking.timeSlot;
          if (!matches) return sl;
          const cap = Number(sl.capacity) || 4;
          const nextBooked = Math.min(cap, Number(sl.bookedCount || 0) + 1);
          return {
            ...sl,
            bookedCount: nextBooked,
          };
        });
        const nextRemaining = Math.max(0, curRemaining - 1);
        tx.update(sessionRef, {
          slotsRemaining: nextRemaining,
          status: nextRemaining === 0 ? 'full' : 'open',
          timeSlots: updatedSlots,
          updatedAt: serverTimestamp(),
        });
      }

      if (slotSnap && slotSnap.exists() && slotDocRef) {
        const slData = slotSnap.data();
        const cap = Number(slData.capacity) || 4;
        const nextBooked = Math.min(cap, Number(slData.bookedCount || 0) + 1);
        tx.update(slotDocRef, {
          bookedCount: nextBooked,
          status: nextBooked >= cap ? 'full' : 'open',
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(bookingRefDoc, payload);
    });

    // Step 2: Persist verified Payment & immutable Invoice in Firestore (idempotent by transactionRef)
    if (isVerifiedTxn && booking.transactionRef) {
      const paymentDocId = booking.transactionRef.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
      const paymentPayload: Record<string, unknown> = {
        paymentCode: clampString(`PAY-${booking.bookingRef.replace(/^BK-/, '')}`, 40),
        ownerId: clampString(booking.ownerId, 128),
        bookingId: bookingRefDoc.id,
        bookingRef: clampString(booking.bookingRef, 48),
        graveId: clampString(booking.graveDocId, 128),
        graveCode: clampString(booking.graveCode, 40),
        customerName: clampString(customerName || 'Registered Customer', 120),
        transactionRef: clampString(booking.transactionRef, 80),
        invoiceNumber: resolvedInvoice,
        amountPkr: Number(booking.totalPkr),
        currency: booking.currency || 'PKR',
        method: clampString(booking.paymentMethodLabel || 'Verified Gateway', 64),
        gatewayProvider: 'Grave Care Verified Checkout',
        gatewayVerified: true,
        status: 'successful',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'payments', paymentDocId), paymentPayload).catch(() => {});

      const invoiceDocId = resolvedInvoice.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
      const invoicePayload: Record<string, unknown> = {
        invoiceNumber: resolvedInvoice,
        bookingId: bookingRefDoc.id,
        bookingRef: clampString(booking.bookingRef, 48),
        ownerId: clampString(booking.ownerId, 128),
        graveCode: clampString(booking.graveCode, 40),
        deceasedName: clampString(booking.deceasedName, 120),
        cemeteryName: clampString(booking.cemeteryName, 140),
        serviceSnapshots: payload.serviceSnapshots || [],
        subtotalPkr: Number(booking.subtotalPkr ?? booking.totalPkr),
        additionalChargesPkr: Number(booking.additionalChargesPkr ?? 0),
        taxPkr: Number(booking.taxPkr ?? 0),
        discountPkr: Number(booking.discountPkr ?? 0),
        totalPkr: Number(booking.totalPkr),
        currency: booking.currency || 'PKR',
        transactionRef: clampString(booking.transactionRef, 80),
        paymentStatus: 'successful',
        createdAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'invoices', invoiceDocId), invoicePayload).catch(() => {});
    }

    return bookingRefDoc.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cancelBookingInFirestore(bookingDocId: string): Promise<void> {
  const path = `bookings/${bookingDocId}`;
  try {
    const bookingRef = doc(db, 'bookings', bookingDocId);
    await runTransaction(db, async (tx) => {
      const bSnap = await tx.get(bookingRef);
      if (!bSnap.exists()) return;
      const bData = bSnap.data();
      if (bData.status === 'cancelled') return;

      const sessId = String(bData.sessionId || '');
      const slotId = String(bData.slotId || '');
      const timeSlotLabel = String(bData.timeSlot || '');
      const sessionRef = sessId ? doc(db, 'visiting_sessions', sessId) : null;
      const sessSnap = sessionRef ? await tx.get(sessionRef) : null;

      const canonicalSlotId =
        sessId && slotId ? `${sessId}_${slotId}`.replace(/[^a-zA-Z0-9_-]/g, '_') : '';
      const slotRef = canonicalSlotId ? doc(db, 'time_slots', canonicalSlotId) : null;
      const slotSnap = slotRef ? await tx.get(slotRef) : null;

      if (sessSnap && sessSnap.exists() && sessionRef) {
        const sData = sessSnap.data();
        const totalCap = Number(sData.totalCapacity || 0);
        const curRem = Number(sData.slotsRemaining || 0);
        if (curRem < totalCap && sData.status !== 'closed' && sData.status !== 'cancelled') {
          const rawSlots = Array.isArray(sData.timeSlots) ? sData.timeSlots : [];
          const updatedSlots = rawSlots.map((sl: Record<string, unknown>) => {
            const matches =
              (slotId && String(sl.id) === slotId) || String(sl.labelEn) === timeSlotLabel;
            if (!matches) return sl;
            return {
              ...sl,
              bookedCount: Math.max(0, Number(sl.bookedCount || 0) - 1),
            };
          });
          tx.update(sessionRef, {
            slotsRemaining: Math.min(totalCap, curRem + 1),
            status: 'open',
            timeSlots: updatedSlots,
            updatedAt: serverTimestamp(),
          });
        }
      }

      if (slotSnap && slotSnap.exists() && slotRef) {
        const slData = slotSnap.data();
        const nextBooked = Math.max(0, Number(slData.bookedCount || 0) - 1);
        tx.update(slotRef, {
          bookedCount: nextBooked,
          status: 'open',
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(bookingRef, {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function rescheduleBookingInFirestore(
  bookingDocId: string,
  updates: { sessionId: string; sessionDate: string; timeSlot: string },
): Promise<void> {
  const path = `bookings/${bookingDocId}`;
  try {
    await updateDoc(doc(db, 'bookings', bookingDocId), {
      sessionId: clampString(updates.sessionId, 64),
      sessionDate: clampString(updates.sessionDate, 48),
      timeSlot: clampString(updates.timeSlot, 48),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchUserConversations(uid: string): Promise<ConversationThread[]> {
  const path = 'conversations';
  try {
    const q = query(collection(db, path), where('customerId', '==', uid), limit(25));
    const snap = await getDocs(q);
    const threads: ConversationThread[] = [];
    for (const d of snap.docs) {
      const data = d.data();
      let messages: ChatMessage[] = [];
      try {
        const msgSnap = await getDocs(
          query(collection(db, 'conversations', d.id, 'messages'), orderBy('createdAt', 'asc'), limit(50)),
        );
        messages = msgSnap.docs.map((m) => {
          const md = m.data();
          return {
            id: m.id,
            senderId: md.senderId,
            senderRole: md.senderRole,
            senderName: md.senderName,
            messageType: md.messageType || 'text',
            text: md.text,
            deliveryStatus: 'read',
            createdAt: formatTimestamp(md.createdAt),
          };
        });
      } catch {
        messages = [];
      }
      threads.push({
        id: d.id,
        customerId: data.customerId,
        caretakerId: data.caretakerId,
        caretakerName: data.caretakerName,
        bookingRef: data.bookingRef || '',
        graveLabel: data.graveLabel || '',
        lastMessagePreview: data.lastMessagePreview || '',
        updatedAt: formatTimestamp(data.updatedAt),
        unreadCount: 0,
        messages,
        isDemo: false,
      });
    }
    return threads;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createOrSendMessageInFirestore(params: {
  conversationId?: string;
  customerId: string;
  caretakerId: string;
  caretakerName: string;
  bookingRef: string;
  graveLabel: string;
  senderName: string;
  messageType?: 'text' | 'voice' | 'image';
  text: string;
  attachmentPath?: string;
}): Promise<{ conversationId: string; messageId: string }> {
  const cleanText = clampString(params.text, 1000);
  let convId = params.conversationId;

  if (!convId || convId.startsWith('demo-')) {
    const path = 'conversations';
    try {
      const convRef = await addDoc(collection(db, path), {
        customerId: clampString(params.customerId, 128),
        caretakerId: clampString(params.caretakerId, 128),
        caretakerName: clampString(params.caretakerName, 120),
        bookingRef: clampString(params.bookingRef, 32),
        graveLabel: clampString(params.graveLabel, 160),
        lastMessagePreview: clampString(cleanText, 240),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      convId = convRef.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  } else {
    const convPath = `conversations/${convId}`;
    try {
      await updateDoc(doc(db, 'conversations', convId), {
        lastMessagePreview: clampString(cleanText, 240),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, convPath);
    }
  }

  const msgPath = `conversations/${convId}/messages`;
  try {
    const payload: Record<string, unknown> = {
      senderId: clampString(params.customerId, 128),
      senderRole: 'customer',
      senderName: clampString(params.senderName, 120),
      messageType: params.messageType || 'text',
      text: cleanText,
      createdAt: serverTimestamp(),
    };
    if (params.attachmentPath) {
      payload.attachmentPath = clampString(params.attachmentPath, 300);
    }
    const msgRef = await addDoc(collection(db, 'conversations', convId, 'messages'), payload);
    return { conversationId: convId, messageId: msgRef.id };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, msgPath);
  }
}

export async function submitSupportTicketInFirestore(params: {
  ownerId: string;
  subject: string;
  category: SupportCategory;
  bookingRef?: string;
  message: string;
}): Promise<string> {
  const path = 'supportTickets';
  try {
    const payload: Record<string, unknown> = {
      ownerId: clampString(params.ownerId, 128),
      subject: clampString(params.subject, 140),
      category: params.category,
      message: clampString(params.message, 1200),
      status: 'open',
      createdAt: serverTimestamp(),
    };
    if (params.bookingRef) {
      payload.bookingRef = clampString(params.bookingRef, 32);
    }
    const ref = await addDoc(collection(db, path), payload);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitGuestSupportTicket(params: {
  userName: string;
  whatsappNumber: string;
  message: string;
  email?: string;
  sourceLabel?: string;
}): Promise<string> {
  const userName = clampString(params.userName, 80);
  const whatsappNumber = clampString(params.whatsappNumber, 32);
  const message = clampString(params.message, 600);
  const email = clampString(params.email, 120);
  const sourceLabel = clampString(params.sourceLabel || 'Create Account Support', 50);

  if (userName.length < 2) {
    throw new Error('Please enter your name (at least 2 characters).');
  }
  if (whatsappNumber.replace(/\D/g, '').length < 6) {
    throw new Error('Please enter a valid WhatsApp number.');
  }
  if (message.length < 5) {
    throw new Error('Please enter your message (at least 5 characters).');
  }

  const lines = [
    `Name: ${userName}`,
    `WhatsApp: ${whatsappNumber}`,
    ...(email ? [`Email: ${email}`] : []),
    `Message: ${message}`,
  ];
  const docId = `guest_sup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `supportTickets/${docId}`;
  try {
    await setDoc(doc(db, 'supportTickets', docId), {
      ownerId: 'guest_support',
      subject: clampString(`${sourceLabel}: ${userName}`, 140),
      category: 'general_inquiry',
      message: clampString(lines.join('\n'), 1200),
      status: 'open',
      createdAt: serverTimestamp(),
    });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function mapPublishedServiceDoc(id: string, data: Record<string, unknown>): CareService | null {
  const publishStatus = data.publishStatus === 'draft' ? 'draft' : 'published';
  if (publishStatus === 'draft') return null;
  const availability = (data.availabilityStatus as CareService['availabilityStatus']) || 'available';
  if (availability === 'unavailable') return null;
  return {
    id,
    serviceCode: String(data.serviceCode || id.toUpperCase()),
    category: normalizeServiceCategory(String(data.category || 'cleaning')),
    titleEn: String(data.titleEn || 'Care Service'),
    titleUr: String(data.titleUr || data.titleEn || 'سروس'),
    shortEn: String(data.shortEn || data.descriptionEn || ''),
    shortUr: String(data.shortUr || data.descriptionUr || ''),
    descriptionEn: String(data.descriptionEn || data.shortEn || ''),
    descriptionUr: String(data.descriptionUr || data.shortUr || ''),
    inclusionsEn: Array.isArray(data.inclusionsEn) ? data.inclusionsEn.map(String) : [],
    inclusionsUr: Array.isArray(data.inclusionsUr) ? data.inclusionsUr.map(String) : [],
    durationMinutes: Number(data.durationMinutes) || 40,
    pricePkr: Number(data.pricePkr) || 0,
    estimatedRangePkr: data.estimatedRangePkr ? String(data.estimatedRangePkr) : undefined,
    currency: 'PKR',
    availabilityStatus: availability,
    additionalChargePkr: Number(data.additionalChargePkr) || 0,
    additionalChargeLabelEn: data.additionalChargeLabelEn
      ? String(data.additionalChargeLabelEn)
      : undefined,
    additionalChargeLabelUr: data.additionalChargeLabelUr
      ? String(data.additionalChargeLabelUr)
      : undefined,
    samplePricing: Boolean(data.samplePricing),
    imageUrl: String(data.imageUrl || './src/assets/images/grave_after_care_1798215663699.jpg'),
    displayOrder: typeof data.displayOrder === 'number' ? data.displayOrder : 999,
    publishStatus: 'published',
    version: typeof data.version === 'number' ? data.version : 1,
    updatedAt: data.updatedAt ? formatTimestamp(data.updatedAt) : undefined,
  };
}

function mapPublishedSessionDoc(id: string, data: Record<string, unknown>): VisitingSession | null {
  const publishStatus = (data.publishStatus as VisitingSession['publishStatus']) || 'published';
  const status = (data.status as VisitingSession['status']) || 'open';
  if (publishStatus === 'draft' || publishStatus === 'cancelled' || status === 'cancelled') {
    return null;
  }
  const rawSlots = Array.isArray(data.timeSlots) ? data.timeSlots : [];
  const timeSlots = rawSlots.map((sl: Record<string, unknown>, idx: number) => {
    const capacity = Number(sl.capacity) || 4;
    const bookedCount = Number(sl.bookedCount) || 0;
    const spotsLeft = Math.max(0, capacity - bookedCount);
    return {
      id: String(sl.id || `slot-${idx + 1}`),
      startTime: String(sl.startTime || '08:00 AM'),
      endTime: String(sl.endTime || '10:00 AM'),
      labelEn: String(sl.labelEn || `${sl.startTime || '08:00 AM'} – ${sl.endTime || '10:00 AM'}`),
      labelUr: String(sl.labelUr || sl.labelEn || '08:00 AM – 10:00 AM'),
      capacity,
      bookedCount,
      spotsLeft,
      available: spotsLeft > 0 && status !== 'closed' && publishStatus !== 'closed',
    };
  });
  const totalCapacity =
    Number(data.totalCapacity) || timeSlots.reduce((acc, sl) => acc + sl.capacity, 0);
  const slotsRemaining =
    typeof data.slotsRemaining === 'number'
      ? data.slotsRemaining
      : timeSlots.reduce((acc, sl) => acc + sl.spotsLeft, 0);
  const dateIso = String(data.dateIso || '');
  const fallbackDateEn = String(data.displayDateEn || dateIso || '');
  const fallbackDateUr = String(data.displayDateUr || fallbackDateEn || '');
  return {
    id,
    sessionCode: data.sessionCode ? String(data.sessionCode) : undefined,
    title: data.title ? String(data.title) : undefined,
    dateIso,
    displayDateEn: formatSessionDateEn(dateIso, fallbackDateEn),
    displayDateUr: formatSessionDateUr(dateIso, fallbackDateUr),
    startTime: String(data.startTime || '07:30 AM'),
    endTime: String(data.endTime || '05:00 PM'),
    bookingOpensAt: String(data.bookingOpensAt || ''),
    bookingClosesAt: String(data.bookingClosesAt || ''),
    city: String(data.city || 'Karachi'),
    cemeteryName: String(data.cemeteryName || ''),
    cemeteryAddress: String(data.cemeteryAddress || ''),
    cemeteries: Array.isArray(data.cemeteries)
      ? data.cemeteries.map(String)
      : [String(data.cemeteryName || '')],
    totalCapacity,
    slotsRemaining,
    slotDurationMinutes:
      typeof data.slotDurationMinutes === 'number' ? data.slotDurationMinutes : undefined,
    availableServiceIds: Array.isArray(data.availableServiceIds)
      ? data.availableServiceIds.map(String)
      : undefined,
    description: data.description ? String(data.description) : undefined,
    instructions: data.instructions ? String(data.instructions) : undefined,
    imageUrl: data.imageUrl ? String(data.imageUrl) : undefined,
    publishStatus,
    caretakerTeam: String(data.caretakerTeam || 'Karachi Care Team'),
    status: publishStatus === 'closed' ? 'closed' : status,
    timeSlots,
  };
}

export async function fetchPublishedServicesFromFirestore(): Promise<CareService[]> {
  try {
    const q = query(
      collection(db, 'services'),
      where('publishStatus', '==', 'published'),
      where('availabilityStatus', 'in', ['available', 'seasonal']),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapPublishedServiceDoc(d.id, d.data() as Record<string, unknown>))
      .filter((s): s is CareService => s !== null)
      .sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999) || a.titleEn.localeCompare(b.titleEn));
  } catch {
    return [];
  }
}

export function subscribePublishedServices(
  onData: (services: CareService[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'services'),
    where('publishStatus', '==', 'published'),
    where('availabilityStatus', 'in', ['available', 'seasonal']),
    limit(100),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapPublishedServiceDoc(d.id, d.data() as Record<string, unknown>))
        .filter((s): s is CareService => s !== null)
        .sort(
          (a, b) =>
            (a.displayOrder ?? 999) - (b.displayOrder ?? 999) || a.titleEn.localeCompare(b.titleEn),
        );
      onData(list);
    },
    () => {
      // Non-blocking fallback when unauthenticated or rules deny
    },
  );
}

export async function fetchPublishedSessionsFromFirestore(): Promise<VisitingSession[]> {
  try {
    const q = query(
      collection(db, 'visiting_sessions'),
      where('publishStatus', '==', 'published'),
      where('status', 'in', ['open', 'full']),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapPublishedSessionDoc(d.id, d.data() as Record<string, unknown>))
      .filter((s): s is VisitingSession => s !== null)
      .sort((a, b) => a.dateIso.localeCompare(b.dateIso));
  } catch {
    return [];
  }
}

export function subscribePublishedSessions(
  onData: (sessions: VisitingSession[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'visiting_sessions'),
    where('publishStatus', '==', 'published'),
    where('status', 'in', ['open', 'full']),
    limit(100),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapPublishedSessionDoc(d.id, d.data() as Record<string, unknown>))
        .filter((s): s is VisitingSession => s !== null)
        .sort((a, b) => a.dateIso.localeCompare(b.dateIso));
      onData(list);
    },
    () => {
      // Non-blocking fallback
    },
  );
}

export async function fetchUserNotificationsFromFirestore(uid: string): Promise<AppNotification[]> {
  try {
    const q = query(collection(db, 'notifications'), where('ownerId', '==', uid), limit(40));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => {
      const data = d.data();
      const createdMs = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : 0;
      const dateStr = formatTimestamp(data.createdAt);
      const eventType = String(data.eventType || 'system');
      const mappedType: AppNotification['type'] = eventType.includes('payment')
        ? 'payment'
        : eventType.includes('booking')
          ? 'booking'
          : eventType.includes('session')
            ? 'session'
            : eventType.includes('chat')
              ? 'chat'
              : eventType.includes('media')
                ? 'media'
                : 'verification';
      return {
        id: d.id,
        channel: (data.channel as AppNotification['channel']) || 'in_app',
        type: mappedType,
        eventType,
        titleEn: String(data.titleEn || 'Notification'),
        titleUr: String(data.titleUr || data.titleEn || 'اطلاع'),
        bodyEn: String(data.bodyEn || ''),
        bodyUr: String(data.bodyUr || data.bodyEn || ''),
        timeLabelEn: dateStr,
        timeLabelUr: dateStr,
        read: Boolean(data.read),
        isDemo: false,
        _ms: createdMs,
      };
    });
    items.sort((a, b) => b._ms - a._ms);
    return items.map(({ _ms: _unused, ...rest }) => rest);
  } catch {
    return [];
  }
}

export async function markNotificationReadInFirestore(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch {
    // Non-blocking UI update
  }
}

export async function fetchActiveAnnouncementsFromFirestore(): Promise<AdminAnnouncement[]> {
  try {
    const q = query(collection(db, 'announcements'), where('active', '==', true), limit(10));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        titleEn: String(data.titleEn || ''),
        titleUr: String(data.titleUr || data.titleEn || ''),
        bodyEn: String(data.bodyEn || ''),
        bodyUr: String(data.bodyUr || data.bodyEn || ''),
        audience: (data.audience as AdminAnnouncement['audience']) || 'all_customers',
        active: Boolean(data.active),
        createdAt: formatTimestamp(data.createdAt),
      };
    });
  } catch {
    return [];
  }
}

// -----------------------------------------------------------------------------
// Real-Time Mobile App Firestore Subscriptions (Live Bidirectional Sync)
// -----------------------------------------------------------------------------
export function subscribeCustomerProfile(
  uid: string,
  onData: (profile: CustomerProfile) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'customers', uid),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      onData({
        uid: String(d.uid || uid),
        fullName: String(d.fullName || 'Customer'),
        email: String(d.email || ''),
        countryCode: String(d.countryCode ?? '+44'),
        mobileNumber: String(d.mobileNumber ?? ''),
        internationalMobileNumber: String(d.internationalMobileNumber ?? ''),
        whatsappNumber: String(d.whatsappNumber ?? ''),
        countryOfResidence: String(d.countryOfResidence ?? ''),
        preferredLanguage: d.preferredLanguage === 'ur' ? 'ur' : 'en',
        role: d.role ?? 'customer',
        emailVerified: Boolean(d.emailVerified),
        mobileVerified: Boolean(d.mobileVerified),
        accountStatus: (d.accountStatus as AccountStatus) || 'pending',
        accountStatusNote: String(d.accountStatusNote || ''),
        reviewedBy: String(d.reviewedBy || ''),
        reviewedAt: d.reviewedAt ? formatTimestamp(d.reviewedAt) : '',
        createdAt: formatTimestamp(d.createdAt),
        createdAtMs: d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : Date.now(),
        isDemo: false,
      });
    },
    () => {},
  );
}

export function subscribeUserGraves(
  uid: string,
  onData: (graves: GraveRecord[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'graves'), where('ownerId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list: GraveRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          graveCode: String(data.graveCode || ''),
          registrationRef: String(data.registrationRef || ''),
          ownerId: String(data.ownerId || uid),
          deceasedFullName: String(data.deceasedFullName || ''),
          fatherOrSpouseName: String(data.fatherOrSpouseName || ''),
          dateOfBirth: String(data.dateOfBirth || ''),
          dateOfDeath: String(data.dateOfDeath || ''),
          gender: (data.gender as GraveRecord['gender']) || 'unspecified',
          relationship: String(data.relationship || ''),
          additionalInfo: String(data.additionalInfo || ''),
          country: String(data.country || 'Pakistan'),
          city: String(data.city || 'Karachi'),
          cemeteryName: String(data.cemeteryName || ''),
          cemeteryAddress: String(data.cemeteryAddress || ''),
          block: String(data.block || ''),
          section: String(data.section || ''),
          graveNumber: String(data.graveNumber || ''),
          rowNumber: String(data.rowNumber || ''),
          plotNumber: String(data.plotNumber || ''),
          nearbyLandmark: String(data.nearbyLandmark || ''),
          gpsCoordinates: String(data.gpsCoordinates || ''),
          verificationStatus: data.verificationStatus || 'pending_verification',
          reviewNote: String(data.reviewNote || ''),
          declarationAccepted: Boolean(data.declarationAccepted),
          lastMaintenanceDate: String(data.lastMaintenanceDate || 'Not yet serviced'),
          nextScheduledVisit: String(data.nextScheduledVisit || 'Awaiting verification'),
          documents: [],
          verificationHistory: [
            {
              status: 'pending_verification',
              date: formatTimestamp(data.createdAt),
              note: 'Registration submitted with supporting documents.',
              noteUr: 'معاون دستاویزات کے ساتھ رجسٹریشن جمع کرائی گئی۔',
            },
            ...(data.verificationStatus && data.verificationStatus !== 'pending_verification'
              ? [
                  {
                    status: data.verificationStatus,
                    date: formatTimestamp(data.updatedAt),
                    note:
                      String(data.reviewNote || '') ||
                      `Status updated to ${String(data.verificationStatus).replace(/_/g, ' ')}.`,
                    noteUr: String(data.reviewNote || '') || 'تصدیقی کیفیت اپڈیٹ کر دی گئی ہے۔',
                  },
                ]
              : []),
          ],
          createdAt: formatTimestamp(data.createdAt),
          createdAtMs: data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now(),
          isDemo: false,
        };
      });
      onData(list);
    },
    () => {},
  );
}

export function subscribeUserBookings(
  uid: string,
  onData: (bookings: BookingRecord[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'bookings'), where('ownerId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data();
          const rawSnapshots = Array.isArray(data.serviceSnapshots)
            ? data.serviceSnapshots
            : undefined;
          const serviceSnapshots: BookingServiceSnapshot[] | undefined = rawSnapshots
            ? rawSnapshots.map((s: Record<string, unknown>) => ({
                serviceId: String(s.serviceId || ''),
                serviceCode: String(s.serviceCode || ''),
                titleEn: String(s.titleEn || ''),
                titleUr: String(s.titleUr || s.titleEn || ''),
                version: Number(s.version) || 1,
                pricePkr: Number(s.pricePkr) || 0,
                additionalChargePkr: Number(s.additionalChargePkr) || 0,
              }))
            : undefined;
          return {
            id: d.id,
            bookingRef: String(data.bookingRef || ''),
            ownerId: String(data.ownerId || uid),
            graveDocId: String(data.graveDocId || ''),
            graveCode: String(data.graveCode || ''),
            deceasedName: String(data.deceasedName || ''),
            cemeteryName: String(data.cemeteryName || ''),
            city: String(data.city || 'Karachi'),
            sessionId: String(data.sessionId || ''),
            sessionDate: String(data.sessionDate || ''),
            timeSlot: String(data.timeSlot || ''),
            slotId: data.slotId ? String(data.slotId) : undefined,
            serviceIds: Array.isArray(data.serviceIds) ? data.serviceIds.map(String) : [],
            serviceNames: Array.isArray(data.serviceNames) ? data.serviceNames.map(String) : [],
            serviceSnapshots,
            subtotalPkr: typeof data.subtotalPkr === 'number' ? data.subtotalPkr : undefined,
            additionalChargesPkr:
              typeof data.additionalChargesPkr === 'number' ? data.additionalChargesPkr : undefined,
            additionalChargesLabel: data.additionalChargesLabel
              ? String(data.additionalChargesLabel)
              : undefined,
            taxPkr: typeof data.taxPkr === 'number' ? data.taxPkr : undefined,
            discountPkr: typeof data.discountPkr === 'number' ? data.discountPkr : undefined,
            discountCode: data.discountCode ? String(data.discountCode) : undefined,
            totalPkr: Number(data.totalPkr) || 0,
            currency: (data.currency as BookingRecord['currency']) || 'PKR',
            specialInstructions: String(data.specialInstructions || ''),
            status: data.status || 'booking_confirmed',
            paymentStatus: data.paymentStatus || 'pending',
            invoiceNumber: data.invoiceNumber ? String(data.invoiceNumber) : `INV-${data.bookingRef}`,
            transactionRef: data.transactionRef ? String(data.transactionRef) : undefined,
            paymentMethodLabel: data.paymentMethodLabel ? String(data.paymentMethodLabel) : undefined,
            assignedCaretakerId: String(data.assignedCaretakerId || 'ct-tariq-khi-01'),
            assignedCaretakerName: String(data.assignedCaretakerName || 'Muhammad Tariq Siddiqui'),
            caretakerCode: 'CT-KHI-014',
            createdAt: formatTimestamp(data.createdAt),
            isDemo: false,
            _ms: data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : 0,
          };
        })
        .sort((a, b) => b._ms - a._ms)
        .map(({ _ms: _unused, ...rest }) => rest);
      onData(list);
    },
    () => {},
  );
}

export function subscribeUserNotifications(
  uid: string,
  onData: (notifications: AppNotification[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'notifications'), where('ownerId', '==', uid), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => {
        const data = d.data();
        const createdMs = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : 0;
        const dateStr = formatTimestamp(data.createdAt);
        const eventType = String(data.eventType || 'system');
        const mappedType: AppNotification['type'] = eventType.includes('payment')
          ? 'payment'
          : eventType.includes('booking')
            ? 'booking'
            : eventType.includes('session')
              ? 'session'
              : eventType.includes('chat')
                ? 'chat'
                : eventType.includes('media')
                  ? 'media'
                  : 'verification';
        return {
          id: d.id,
          channel: (data.channel as AppNotification['channel']) || 'in_app',
          type: mappedType,
          eventType,
          titleEn: String(data.titleEn || 'Notification'),
          titleUr: String(data.titleUr || data.titleEn || 'اطلاع'),
          bodyEn: String(data.bodyEn || ''),
          bodyUr: String(data.bodyUr || data.bodyEn || ''),
          timeLabelEn: dateStr,
          timeLabelUr: dateStr,
          read: Boolean(data.read),
          isDemo: false,
          _ms: createdMs,
        };
      });
      items.sort((a, b) => b._ms - a._ms);
      onData(items.map(({ _ms: _unused, ...rest }) => rest));
    },
    () => {},
  );
}

export function subscribeActiveAnnouncements(
  onData: (announcements: AdminAnnouncement[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'announcements'), where('active', '==', true), limit(10));
  return onSnapshot(
    q,
    (snap) => {
      const list: AdminAnnouncement[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          titleEn: String(data.titleEn || ''),
          titleUr: String(data.titleUr || data.titleEn || ''),
          bodyEn: String(data.bodyEn || ''),
          bodyUr: String(data.bodyUr || data.bodyEn || ''),
          audience: (data.audience as AdminAnnouncement['audience']) || 'all_customers',
          active: Boolean(data.active),
          createdAt: formatTimestamp(data.createdAt),
        };
      });
      onData(list);
    },
    () => {},
  );
}

export function subscribeActiveCemeteries(
  onData: (
    cemeteries: Array<{ id: string; name: string; city: string; address: string; active: boolean }>,
  ) => void,
): Unsubscribe {
  const q = query(collection(db, 'cemeteries'), where('active', '==', true), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || ''),
            city: String(data.city || 'Karachi'),
            address: String(data.address || ''),
            active: Boolean(data.active),
          };
        }),
      );
    },
    () => {},
  );
}

