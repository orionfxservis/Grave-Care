import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import { db } from './firebase';
import { CARE_SERVICES } from '../data/catalog';
import {
  type AdditionalChargeConfig,
  type AdditionalChargePricingMode,
  normalizeServiceCategory,
  RECOMMENDED_ADDITIONAL_CHARGES,
} from '../data/servicesCatalog';
import { fetchServerServices, fetchServerSessions } from './apiClient';
import { formatSessionDateEn, formatSessionDateUr, getTodayIsoKarachi } from './sessionDates';
import {
  CareService,
  PublicContactInquiry,
  PublicCustomerReview,
  PublicSiteConfig,
  PublicWorkProgressItem,
  VisitingSession,
} from '../types/app';

export const LANDING_HERO_IMAGE = './src/assets/images/landing_hero_sanctuary_1798373123345.jpg';
export const LANDING_ABOUT_IMAGE = './src/assets/images/landing_about_heritage_1798373123540.jpg';
export const LANDING_PROGRESS_IMAGE = './src/assets/images/landing_care_progress_1798373124109.jpg';

export const DEFAULT_PUBLIC_SITE_CONFIG: PublicSiteConfig = {
  heroHeadline: 'Care, Respect & Remembrance – Wherever You Are.',
  heroDescription:
    'Arrange professional grave care for your loved ones in Pakistan, even when you are living abroad. Book cleaning, maintenance, flower placement and scheduled visits, and receive photo and video updates.',
  heroImageUrl: LANDING_HERO_IMAGE,
  heroPrimaryCtaText: 'Book a Service',
  heroPrimaryCtaLink: '?view=customer',
  heroSecondaryCtaText: 'Explore Our Services',
  heroSecondaryCtaLink: '#services',
  aboutHeading: 'Dignified grave care in Pakistan for families living near and far',
  aboutDescription:
    'Living overseas often makes it difficult to visit and tend the resting places of parents, elders, and loved ones in Pakistan. Grave Care was created to bridge that distance with reverence, clarity, and accountability. Every assignment follows announced cemetery visiting sessions, transparent published pricing, verified grave documentation, and private visual confirmation upon completion.',
  aboutImageUrl: LANDING_ABOUT_IMAGE,
  contactEmail: 'gravecaresupport@gmail.com',
  contactWhatsapp: '+92 300 0000000',
  contactAddress: 'Karachi, Pakistan',
  footerDescription:
    'Respectful, scheduled grave cleaning, floral placement, and documented maintenance visits across Karachi for families living abroad and in Pakistan.',
  socialFacebook: '',
  socialInstagram: '',
  socialYoutube: '',
  socialLinkedin: '',
  privacyPolicyUrl: './pages/policy.html',
  termsUrl: './pages/terms.html',
  providerAgreementUrl: './pages/provider-agreement.html',
  cancellationPolicyUrl: './pages/cancellation.html',
  seoPageTitle: 'Grave Care Pakistan – Care, Respect & Remembrance',
  seoMetaDescription:
    'Arrange verified grave cleaning, washing, flower placement, and scheduled cemetery visits in Pakistan with private photo and video updates.',
  seoCanonicalUrl: 'https://orionfxservis.github.io/Grave-Care/',
  seoOgTitle: 'Grave Care Pakistan – Care, Respect & Remembrance',
  seoOgDescription:
    'Arrange professional grave care for your loved ones in Pakistan, even when you are living abroad. Book cleaning, maintenance, flower placement, and scheduled visits.',
  seoOgImageUrl: 'https://orionfxservis.github.io/Grave-Care/og-image.png',
  seoFaviconUrl: '',
};

export function sanitizeSafeHref(raw: string | undefined | null): string {
  const val = (raw || '').trim();
  if (!val) return '';
  if (val.startsWith('#') || val.startsWith('?') || val.startsWith('./')) {
    return val;
  }
  if (val.startsWith('/pages/')) {
    return `.${val}`;
  }
  if (val.startsWith('/')) {
    return val;
  }
  try {
    const parsed = new URL(val);
    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:' ||
      parsed.protocol === 'tel:'
    ) {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function sanitizeSafeMediaUrl(raw: string | undefined | null, fallback = ''): string {
  const val = (raw || '').trim();
  if (!val) return fallback;
  if (val.startsWith('./src/assets/') || val.startsWith('./assets/')) return val;
  if (val.startsWith('/src/assets/') || val.startsWith('/assets/')) return `.${val}`;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(val)) return val;
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

function clamp(val: string | undefined, max: number): string {
  return (val || '').trim().slice(0, max);
}

function formatTs(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  if (typeof ts === 'string' && ts.trim()) return ts;
  return '';
}

async function writeLandingAudit(
  actorUid: string,
  actorEmail: string,
  action: string,
  resourcePath: string,
  details: string,
): Promise<void> {
  try {
    await addDoc(collection(db, 'audit_logs'), {
      actorId: clamp(actorUid, 128),
      actorEmail: clamp(actorEmail, 180),
      action: clamp(action, 120),
      resourcePath: clamp(resourcePath, 240),
      details: clamp(details, 400),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit logging
  }
}

// -----------------------------------------------------------------------------
// PUBLIC READ FUNCTIONS (Unauthenticated-Safe, Zero PII Exposed)
// -----------------------------------------------------------------------------

export async function fetchPublicSiteConfig(): Promise<PublicSiteConfig> {
  try {
    const snap = await getDoc(doc(db, 'public_site_config', 'main'));
    if (!snap.exists()) {
      return DEFAULT_PUBLIC_SITE_CONFIG;
    }
    const d = snap.data() as Record<string, unknown>;
    return {
      heroHeadline: clamp(String(d.heroHeadline || ''), 180) || DEFAULT_PUBLIC_SITE_CONFIG.heroHeadline,
      heroDescription:
        clamp(String(d.heroDescription || ''), 600) || DEFAULT_PUBLIC_SITE_CONFIG.heroDescription,
      heroImageUrl: sanitizeSafeMediaUrl(String(d.heroImageUrl || ''), LANDING_HERO_IMAGE),
      heroPrimaryCtaText:
        clamp(String(d.heroPrimaryCtaText || ''), 60) || DEFAULT_PUBLIC_SITE_CONFIG.heroPrimaryCtaText,
      heroPrimaryCtaLink:
        sanitizeSafeHref(String(d.heroPrimaryCtaLink || '')) || DEFAULT_PUBLIC_SITE_CONFIG.heroPrimaryCtaLink,
      heroSecondaryCtaText:
        clamp(String(d.heroSecondaryCtaText || ''), 60) || DEFAULT_PUBLIC_SITE_CONFIG.heroSecondaryCtaText,
      heroSecondaryCtaLink:
        sanitizeSafeHref(String(d.heroSecondaryCtaLink || '')) || DEFAULT_PUBLIC_SITE_CONFIG.heroSecondaryCtaLink,
      aboutHeading: clamp(String(d.aboutHeading || ''), 160) || DEFAULT_PUBLIC_SITE_CONFIG.aboutHeading,
      aboutDescription:
        clamp(String(d.aboutDescription || ''), 1600) || DEFAULT_PUBLIC_SITE_CONFIG.aboutDescription,
      aboutImageUrl: sanitizeSafeMediaUrl(String(d.aboutImageUrl || ''), LANDING_ABOUT_IMAGE),
      contactEmail: (() => {
        const rawEmail = clamp(String(d.contactEmail || ''), 180);
        if (!rawEmail || rawEmail.toLowerCase() === 'support@gravecare.pk') {
          return DEFAULT_PUBLIC_SITE_CONFIG.contactEmail;
        }
        return rawEmail;
      })(),
      contactWhatsapp:
        clamp(String(d.contactWhatsapp || ''), 36) || DEFAULT_PUBLIC_SITE_CONFIG.contactWhatsapp,
      contactAddress:
        clamp(String(d.contactAddress || ''), 240) || DEFAULT_PUBLIC_SITE_CONFIG.contactAddress,
      footerDescription:
        clamp(String(d.footerDescription || ''), 400) || DEFAULT_PUBLIC_SITE_CONFIG.footerDescription,
      socialFacebook: sanitizeSafeHref(String(d.socialFacebook || '')),
      socialInstagram: sanitizeSafeHref(String(d.socialInstagram || '')),
      socialYoutube: sanitizeSafeHref(String(d.socialYoutube || '')),
      socialLinkedin: sanitizeSafeHref(String(d.socialLinkedin || '')),
      privacyPolicyUrl: sanitizeSafeHref(String(d.privacyPolicyUrl || '')),
      termsUrl: sanitizeSafeHref(String(d.termsUrl || '')),
      providerAgreementUrl: sanitizeSafeHref(String(d.providerAgreementUrl || '')),
      cancellationPolicyUrl: sanitizeSafeHref(String(d.cancellationPolicyUrl || '')),
      seoPageTitle: clamp(String(d.seoPageTitle || ''), 120) || DEFAULT_PUBLIC_SITE_CONFIG.seoPageTitle,
      seoMetaDescription:
        clamp(String(d.seoMetaDescription || ''), 240) || DEFAULT_PUBLIC_SITE_CONFIG.seoMetaDescription,
      seoCanonicalUrl: sanitizeSafeHref(String(d.seoCanonicalUrl || '')),
      seoOgTitle: clamp(String(d.seoOgTitle || ''), 120) || DEFAULT_PUBLIC_SITE_CONFIG.seoOgTitle,
      seoOgDescription:
        clamp(String(d.seoOgDescription || ''), 240) || DEFAULT_PUBLIC_SITE_CONFIG.seoOgDescription,
      seoOgImageUrl: sanitizeSafeMediaUrl(String(d.seoOgImageUrl || ''), DEFAULT_PUBLIC_SITE_CONFIG.seoOgImageUrl),
      seoFaviconUrl: sanitizeSafeMediaUrl(String(d.seoFaviconUrl || ''), ''),
      updatedAt: formatTs(d.updatedAt),
    };
  } catch {
    return DEFAULT_PUBLIC_SITE_CONFIG;
  }
}

export async function fetchPublicPublishedServices(): Promise<CareService[]> {
  const bundledImages = new Map(CARE_SERVICES.map((s) => [s.id, s.imageUrl]));
  try {
    const q = query(
      collection(db, 'services'),
      where('publishStatus', '==', 'published'),
      where('availabilityStatus', 'in', ['available', 'seasonal']),
      limit(100),
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const items: CareService[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const rawImg = String(data.imageUrl || '');
        const safeImg = sanitizeSafeMediaUrl(
          rawImg,
          bundledImages.get(d.id) || LANDING_ABOUT_IMAGE,
        );
        return {
          id: d.id,
          serviceCode: String(data.serviceCode || d.id.toUpperCase()),
          category: normalizeServiceCategory(String(data.category || 'cleaning')),
          titleEn: String(data.titleEn || 'Care Service'),
          titleUr: String(data.titleUr || data.titleEn || ''),
          shortEn: String(data.shortEn || ''),
          shortUr: String(data.shortUr || ''),
          descriptionEn: String(data.descriptionEn || data.shortEn || ''),
          descriptionUr: String(data.descriptionUr || ''),
          inclusionsEn: Array.isArray(data.inclusionsEn)
            ? data.inclusionsEn.map(String).slice(0, 8)
            : [],
          inclusionsUr: Array.isArray(data.inclusionsUr)
            ? data.inclusionsUr.map(String).slice(0, 8)
            : [],
          durationMinutes: Number(data.durationMinutes) || 40,
          pricePkr: Number(data.pricePkr) || 0,
          estimatedRangePkr: data.estimatedRangePkr ? String(data.estimatedRangePkr) : undefined,
          currency: 'PKR',
          availabilityStatus:
            (data.availabilityStatus as CareService['availabilityStatus']) || 'available',
          publishStatus: 'published',
          displayOrder: typeof data.displayOrder === 'number' ? data.displayOrder : 99,
          version: typeof data.version === 'number' ? data.version : 1,
          additionalChargePkr: Number(data.additionalChargePkr) || 0,
          additionalChargeLabelEn: data.additionalChargeLabelEn
            ? String(data.additionalChargeLabelEn)
            : undefined,
          samplePricing: Boolean(data.samplePricing),
          imageUrl: safeImg,
        };
      });
      return items.sort((a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99));
    }
  } catch {
    // Fallback to dynamic server catalog if Firestore services collection is empty or unavailable
  }

  try {
    const serverRes = await fetchServerServices();
    const serverItems = (serverRes.services || [])
      .filter((s) => s.availabilityStatus !== 'unavailable')
      .map((s) => ({
        ...s,
        category: normalizeServiceCategory(s.category),
        imageUrl: sanitizeSafeMediaUrl(s.imageUrl, bundledImages.get(s.id) || LANDING_ABOUT_IMAGE),
      }));
    if (serverItems.length > 0) {
      return serverItems;
    }
  } catch {
    // Static hosts (e.g. GitHub Pages) have no /api backend; fall back to bundled catalog.
  }

  return CARE_SERVICES.filter((s) => s.availabilityStatus !== 'unavailable').map((s) => ({
    ...s,
    category: normalizeServiceCategory(s.category),
    imageUrl: sanitizeSafeMediaUrl(s.imageUrl, bundledImages.get(s.id) || LANDING_ABOUT_IMAGE),
  }));
}

export async function fetchPublicAdditionalCharges(): Promise<AdditionalChargeConfig[]> {
  try {
    const q = query(
      collection(db, 'additional_charges'),
      where('active', '==', true),
      limit(50),
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            code: String(data.code || d.id.toUpperCase()),
            nameEn: String(data.nameEn || 'Additional Charge'),
            nameUr: String(data.nameUr || ''),
            suggestedChargeLabel: String(data.suggestedChargeLabel || 'Quotation before work'),
            pricingMode: (data.pricingMode as AdditionalChargePricingMode) || 'range_pkr',
            amountPkr: Number(data.amountPkr) || 0,
            unitLabel: String(data.unitLabel || ''),
            notesEn: String(data.notesEn || ''),
            active: true,
            displayOrder: Number(data.displayOrder) || 99,
            updatedAt: formatTs(data.updatedAt),
          };
        })
        .sort((a, b) => a.displayOrder - b.displayOrder);
    }
  } catch {
    // Fallback to recommended additional charges list if Firestore collection is empty
  }
  return RECOMMENDED_ADDITIONAL_CHARGES.filter((item) => item.active);
}

function isFutureOrTodayIso(dateIso: string): boolean {
  if (!dateIso || !/^\d{4}-\d{2}-\d{2}/.test(dateIso)) return true;
  return dateIso.slice(0, 10) >= getTodayIsoKarachi();
}

export async function fetchPublicUpcomingSessions(): Promise<VisitingSession[]> {
  try {
    const q = query(
      collection(db, 'visiting_sessions'),
      where('publishStatus', '==', 'published'),
      where('status', 'in', ['open', 'full']),
      limit(20),
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const items: VisitingSession[] = [];
      for (const d of snap.docs) {
        const data = d.data() as Record<string, unknown>;
        const dateIso = String(data.dateIso || '');
        if (!isFutureOrTodayIso(dateIso)) continue;
        const rawSlots = Array.isArray(data.timeSlots) ? data.timeSlots : [];
        const timeSlots = rawSlots.map((sl: Record<string, unknown>, idx: number) => {
          const cap = Math.max(1, Number(sl.capacity) || 1);
          const booked = Math.max(0, Number(sl.bookedCount) || 0);
          const spotsLeft = Math.max(0, cap - booked);
          return {
            id: String(sl.id || `slot-${idx + 1}`),
            startTime: String(sl.startTime || '09:00 AM'),
            endTime: String(sl.endTime || '10:00 AM'),
            labelEn: String(sl.labelEn || `${sl.startTime || '09:00 AM'} – ${sl.endTime || '10:00 AM'}`),
            labelUr: String(sl.labelUr || sl.labelEn || ''),
            capacity: cap,
            bookedCount: booked,
            spotsLeft,
            available: spotsLeft > 0,
          };
        });
        const totalCapacity =
          Number(data.totalCapacity) || timeSlots.reduce((sum, s) => sum + s.capacity, 0);
        const slotsRemaining =
          typeof data.slotsRemaining === 'number'
            ? Math.max(0, data.slotsRemaining)
            : timeSlots.reduce((sum, s) => sum + s.spotsLeft, 0);

        // Strictly omit private fields (e.g., notifiedUserIds, notificationSummary)
        items.push({
          id: d.id,
          sessionCode: data.sessionCode ? String(data.sessionCode) : undefined,
          title: data.title ? String(data.title) : undefined,
          dateIso,
          displayDateEn: formatSessionDateEn(dateIso, String(data.displayDateEn || dateIso)),
          displayDateUr: formatSessionDateUr(
            dateIso,
            String(data.displayDateUr || data.displayDateEn || dateIso),
          ),
          startTime: String(data.startTime || '08:00 AM'),
          endTime: String(data.endTime || '05:00 PM'),
          bookingOpensAt: String(data.bookingOpensAt || ''),
          bookingClosesAt: String(data.bookingClosesAt || ''),
          city: String(data.city || 'Karachi'),
          cemeteryName: String(data.cemeteryName || 'Karachi Cemetery'),
          cemeteryAddress: String(data.cemeteryAddress || ''),
          cemeteries: Array.isArray(data.cemeteries)
            ? data.cemeteries.map(String)
            : [String(data.cemeteryName || 'Karachi Cemetery')],
          totalCapacity,
          slotsRemaining,
          slotDurationMinutes:
            typeof data.slotDurationMinutes === 'number' ? data.slotDurationMinutes : 30,
          availableServiceIds: Array.isArray(data.availableServiceIds)
            ? data.availableServiceIds.map(String)
            : [],
          description: data.description ? String(data.description) : undefined,
          instructions: data.instructions ? String(data.instructions) : undefined,
          imageUrl: sanitizeSafeMediaUrl(String(data.imageUrl || ''), ''),
          caretakerTeam: String(data.caretakerTeam || 'Verified Care Team'),
          publishStatus: 'published',
          status: slotsRemaining === 0 ? 'full' : 'open',
          timeSlots,
        });
      }
      return items.sort((a, b) => a.dateIso.localeCompare(b.dateIso));
    }
  } catch {
    // Fallback to dynamic server sessions if Firestore collection is not yet populated
  }

  try {
    const serverRes = await fetchServerSessions();
    return (serverRes.sessions || []).filter(
      (s) => (s.status === 'open' || s.status === 'full') && isFutureOrTodayIso(s.dateIso),
    );
  } catch {
    // Static hosts (e.g. GitHub Pages) have no /api backend.
    return [];
  }
}

export async function fetchPublicWorkProgress(): Promise<PublicWorkProgressItem[]> {
  const q = query(
    collection(db, 'public_work_progress'),
    where('approvedForPublic', '==', true),
    where('published', '==', true),
    limit(24),
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        title: String(data.title || 'Completed Care Visit'),
        stage: (data.stage as PublicWorkProgressItem['stage']) || 'after',
        mediaType: data.mediaType === 'video' ? 'video' : 'image',
        mediaUrl: sanitizeSafeMediaUrl(String(data.mediaUrl || ''), LANDING_PROGRESS_IMAGE),
        thumbnailUrl: sanitizeSafeMediaUrl(String(data.thumbnailUrl || ''), ''),
        caption: String(data.caption || ''),
        serviceId: data.serviceId ? String(data.serviceId) : undefined,
        serviceName: String(data.serviceName || 'Grave Care'),
        city: String(data.city || 'Karachi'),
        cemeteryName: String(data.cemeteryName || ''),
        completionDate: String(data.completionDate || ''),
        approvedForPublic: true,
        published: true,
        createdAt: formatTs(data.createdAt),
        updatedAt: formatTs(data.updatedAt),
      } as PublicWorkProgressItem;
    })
    .sort((a, b) => b.completionDate.localeCompare(a.completionDate));
}

export async function fetchPublicReviews(): Promise<PublicCustomerReview[]> {
  const q = query(
    collection(db, 'public_reviews'),
    where('approvedForPublic', '==', true),
    where('published', '==', true),
    limit(20),
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        displayName: String(data.displayName || 'Verified Family Member'),
        rating: Math.min(5, Math.max(1, Number(data.rating) || 5)),
        reviewText: String(data.reviewText || ''),
        serviceCategory: String(data.serviceCategory || 'Grave Care'),
        reviewDate: String(data.reviewDate || ''),
        approvedForPublic: true,
        published: true,
        createdAt: formatTs(data.createdAt),
        updatedAt: formatTs(data.updatedAt),
      };
    })
    .sort((a, b) => b.reviewDate.localeCompare(a.reviewDate));
}

export async function submitPublicContactForm(payload: {
  fullName: string;
  email: string;
  phone: string;
  topic: string;
  message: string;
  website: string;
  startedAt: number;
}): Promise<{ ok: boolean; inquiryRef: string; receivedAt: string }> {
  const res = await fetch('/api/public/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error || 'Unable to submit your inquiry right now.');
  }
  return body;
}

// -----------------------------------------------------------------------------
// ADMIN CMS CRUD FUNCTIONS (Strictly Authenticated Admin Role)
// -----------------------------------------------------------------------------

export async function savePublicSiteConfig(
  config: PublicSiteConfig,
  adminUid: string,
  adminEmail: string,
): Promise<void> {
  const payload: Record<string, unknown> = {
    heroHeadline: clamp(config.heroHeadline, 180),
    heroDescription: clamp(config.heroDescription, 600),
    heroImageUrl: clamp(config.heroImageUrl, 420000),
    heroPrimaryCtaText: clamp(config.heroPrimaryCtaText, 60),
    heroPrimaryCtaLink: clamp(config.heroPrimaryCtaLink, 240),
    heroSecondaryCtaText: clamp(config.heroSecondaryCtaText, 60),
    heroSecondaryCtaLink: clamp(config.heroSecondaryCtaLink, 240),
    aboutHeading: clamp(config.aboutHeading, 160),
    aboutDescription: clamp(config.aboutDescription, 1600),
    aboutImageUrl: clamp(config.aboutImageUrl, 420000),
    contactEmail: clamp(config.contactEmail, 180),
    contactWhatsapp: clamp(config.contactWhatsapp, 36),
    contactAddress: clamp(config.contactAddress, 240),
    footerDescription: clamp(config.footerDescription, 400),
    socialFacebook: clamp(config.socialFacebook, 240),
    socialInstagram: clamp(config.socialInstagram, 240),
    socialYoutube: clamp(config.socialYoutube, 240),
    socialLinkedin: clamp(config.socialLinkedin, 240),
    privacyPolicyUrl: clamp(config.privacyPolicyUrl, 240),
    termsUrl: clamp(config.termsUrl, 240),
    providerAgreementUrl: clamp(config.providerAgreementUrl, 240),
    cancellationPolicyUrl: clamp(config.cancellationPolicyUrl, 240),
    seoPageTitle: clamp(config.seoPageTitle, 120),
    seoMetaDescription: clamp(config.seoMetaDescription, 240),
    seoCanonicalUrl: clamp(config.seoCanonicalUrl, 240),
    seoOgTitle: clamp(config.seoOgTitle, 120),
    seoOgDescription: clamp(config.seoOgDescription, 240),
    seoOgImageUrl: clamp(config.seoOgImageUrl, 420000),
    seoFaviconUrl: clamp(config.seoFaviconUrl, 240),
    updatedAt: serverTimestamp(),
  };

  await setDoc(doc(db, 'public_site_config', 'main'), payload);
  await writeLandingAudit(
    adminUid,
    adminEmail,
    'update_public_site_config',
    'public_site_config/main',
    'Updated public landing page content, contact/footer, or SEO settings.',
  );
}

export async function fetchAdminWorkProgress(): Promise<PublicWorkProgressItem[]> {
  const snap = await getDocs(query(collection(db, 'public_work_progress'), limit(100)));
  return snap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    return {
      id: d.id,
      title: String(data.title || ''),
      stage: (data.stage as PublicWorkProgressItem['stage']) || 'after',
      mediaType: data.mediaType === 'video' ? 'video' : 'image',
      mediaUrl: String(data.mediaUrl || ''),
      thumbnailUrl: data.thumbnailUrl ? String(data.thumbnailUrl) : '',
      caption: String(data.caption || ''),
      serviceId: data.serviceId ? String(data.serviceId) : '',
      serviceName: String(data.serviceName || ''),
      city: String(data.city || 'Karachi'),
      cemeteryName: String(data.cemeteryName || ''),
      completionDate: String(data.completionDate || ''),
      approvedForPublic: Boolean(data.approvedForPublic),
      published: Boolean(data.published),
      createdAt: formatTs(data.createdAt),
      updatedAt: formatTs(data.updatedAt),
    };
  });
}

export async function saveAdminWorkProgress(
  item: Omit<PublicWorkProgressItem, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
  adminUid: string,
  adminEmail: string,
): Promise<string> {
  const docId = item.id || `wp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const ref = doc(db, 'public_work_progress', docId);
  const existingSnap = item.id ? await getDoc(ref) : null;
  const createdAtVal = existingSnap?.exists() ? existingSnap.data().createdAt : serverTimestamp();

  const payload: Record<string, unknown> = {
    title: clamp(item.title, 140),
    stage: item.stage,
    mediaType: item.mediaType,
    mediaUrl: clamp(item.mediaUrl, 420000),
    caption: clamp(item.caption, 400),
    serviceName: clamp(item.serviceName, 120),
    city: clamp(item.city, 64),
    cemeteryName: clamp(item.cemeteryName, 140),
    completionDate: clamp(item.completionDate, 32),
    approvedForPublic: Boolean(item.approvedForPublic),
    published: Boolean(item.published),
    createdAt: createdAtVal,
    updatedAt: serverTimestamp(),
  };
  if (item.thumbnailUrl) payload.thumbnailUrl = clamp(item.thumbnailUrl, 420000);
  if (item.serviceId) payload.serviceId = clamp(item.serviceId, 64);

  await setDoc(ref, payload);
  await writeLandingAudit(
    adminUid,
    adminEmail,
    item.id ? 'update_work_progress' : 'create_work_progress',
    `public_work_progress/${docId}`,
    `${item.title} (${item.stage}) — approved: ${item.approvedForPublic}, published: ${item.published}`,
  );
  return docId;
}

export async function deleteAdminWorkProgress(
  id: string,
  adminUid: string,
  adminEmail: string,
): Promise<void> {
  await deleteDoc(doc(db, 'public_work_progress', id));
  await writeLandingAudit(
    adminUid,
    adminEmail,
    'delete_work_progress',
    `public_work_progress/${id}`,
    'Removed work progress gallery entry.',
  );
}

export async function fetchAdminPublicReviews(): Promise<PublicCustomerReview[]> {
  const snap = await getDocs(query(collection(db, 'public_reviews'), limit(100)));
  return snap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    return {
      id: d.id,
      displayName: String(data.displayName || ''),
      rating: Math.min(5, Math.max(1, Number(data.rating) || 5)),
      reviewText: String(data.reviewText || ''),
      serviceCategory: String(data.serviceCategory || ''),
      reviewDate: String(data.reviewDate || ''),
      approvedForPublic: Boolean(data.approvedForPublic),
      published: Boolean(data.published),
      createdAt: formatTs(data.createdAt),
      updatedAt: formatTs(data.updatedAt),
    };
  });
}

export async function saveAdminPublicReview(
  review: Omit<PublicCustomerReview, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
  adminUid: string,
  adminEmail: string,
): Promise<string> {
  const docId = review.id || `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const ref = doc(db, 'public_reviews', docId);
  const existingSnap = review.id ? await getDoc(ref) : null;
  const createdAtVal = existingSnap?.exists() ? existingSnap.data().createdAt : serverTimestamp();

  await setDoc(ref, {
    displayName: clamp(review.displayName, 80),
    rating: Math.min(5, Math.max(1, Math.round(Number(review.rating) || 5))),
    reviewText: clamp(review.reviewText, 800),
    serviceCategory: clamp(review.serviceCategory, 100),
    reviewDate: clamp(review.reviewDate, 32),
    approvedForPublic: Boolean(review.approvedForPublic),
    published: Boolean(review.published),
    createdAt: createdAtVal,
    updatedAt: serverTimestamp(),
  });
  await writeLandingAudit(
    adminUid,
    adminEmail,
    review.id ? 'update_public_review' : 'create_public_review',
    `public_reviews/${docId}`,
    `Review by ${review.displayName} — approved: ${review.approvedForPublic}, published: ${review.published}`,
  );
  return docId;
}

/**
 * Allows a customer on the public Landing Page to submit a review into Firestore
 * strictly as pending/unapproved (`approvedForPublic: false`, `published: false`).
 * Also writes an in-app notification record alerting the Admin team that a new
 * review is pending approval before going live.
 */
export async function submitPublicCustomerReview(params: {
  displayName: string;
  rating: number;
  reviewText: string;
  serviceCategory: string;
  reviewDate: string;
}): Promise<string> {
  const displayName = clamp(params.displayName, 80);
  const reviewText = clamp(params.reviewText, 800);
  const serviceCategory = clamp(params.serviceCategory || 'Basic Grave Cleaning', 100);
  const reviewDate = clamp(params.reviewDate || new Date().toISOString().slice(0, 10), 32);
  const rating = Math.min(5, Math.max(1, Math.round(Number(params.rating) || 5)));

  if (displayName.length < 2) {
    throw new Error('Please enter your display name (at least 2 characters).');
  }
  if (reviewText.length < 10) {
    throw new Error('Please write at least 10 characters in your review.');
  }

  const docId = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await setDoc(doc(db, 'public_reviews', docId), {
    displayName,
    rating,
    reviewText,
    serviceCategory,
    reviewDate,
    approvedForPublic: false,
    published: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Notify Admin that a new customer review is pending approval (best-effort so review save always succeeds).
  await setDoc(doc(db, 'notifications', `review_req_${docId}`), {
    ownerId: 'admin_reviews',
    channel: 'in_app',
    eventType: 'new_review_approval_request',
    titleEn: 'New Customer Review Pending Approval',
    titleUr: 'نئی صارف رائے منظوری کے لیے زیر التواء ہے',
    bodyEn: clamp(
      `${displayName} submitted a ${rating}-star review for "${serviceCategory}". Approve it in Landing Page CMS → Customer Reviews to publish live.`,
      500,
    ),
    bodyUr: clamp(
      `${displayName} نے "${serviceCategory}" کے لیے ${rating} اسٹار رائے بھیجی ہے۔ شائع کرنے کے لیے لینڈنگ پیج CMS میں منظور کریں۔`,
      500,
    ),
    deliveryStatus: 'delivered',
    read: false,
    createdAt: serverTimestamp(),
  }).catch(() => {});

  return docId;
}

export async function deleteAdminPublicReview(
  id: string,
  adminUid: string,
  adminEmail: string,
): Promise<void> {
  await deleteDoc(doc(db, 'public_reviews', id));
  await writeLandingAudit(
    adminUid,
    adminEmail,
    'delete_public_review',
    `public_reviews/${id}`,
    'Removed moderated customer review.',
  );
}

export async function fetchAdminContactInquiries(actorUid: string): Promise<PublicContactInquiry[]> {
  try {
    const res = await fetch('/api/admin/contact-inquiries', {
      headers: { 'x-gravecare-actor': actorUid },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.inquiries) ? data.inquiries : [];
  } catch {
    return [];
  }
}
