import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  Lock,
  MapPin,
  Plus,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CustomerProfile,
  DocumentType,
  GraveDocumentMeta,
  GraveRecord,
  Language,
  ScreenRoute,
} from '../types/app';
import { PAKISTAN_CITIES } from '../data/catalog';
import { getVerificationStatusLabel, t } from '../data/i18n';
import { VerificationStatusLabel } from '../components/BrandEmblem';
import { FIELD_CLASS, FIELD_READONLY_CLASS, LABEL_CLASS, TEXTAREA_CLASS } from '../lib/formStyles';

interface GraveScreensProps {
  route: ScreenRoute;
  lang: Language;
  customer: CustomerProfile;
  graves: GraveRecord[];
  dynamicCemeteries?: Array<{ id: string; name: string; city: string; address: string; active: boolean }>;
  onNavigate: (route: ScreenRoute) => void;
  onCreateGrave: (
    grave: Omit<GraveRecord, 'id' | 'createdAt' | 'verificationHistory'>,
  ) => Promise<GraveRecord>;
  onAddGraveDocument: (
    graveId: string,
    fileMeta: Omit<GraveDocumentMeta, 'id' | 'uploadedAt'>,
  ) => Promise<void>;
}

const ALLOWED_MIMES = ['application/pdf', 'image/jpeg', 'image/png'] as const;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

function generateGraveCode(city: string): string {
  const codeMap: Record<string, string> = {
    Karachi: 'KHI',
    Lahore: 'LHR',
    Islamabad: 'ISB',
    Rawalpindi: 'RWP',
    Hyderabad: 'HYD',
    Faisalabad: 'FSD',
  };
  const prefix = codeMap[city] || 'KHI';
  const year = new Date().getFullYear();
  const num = Math.floor(1000 + Math.random() * 9000);
  return `GC-${prefix}-${year}-${num}`;
}

function generateRegistrationRef(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `REG-${new Date().getFullYear()}-${suffix}`;
}

export function GraveManagementScreens({
  route,
  lang,
  customer,
  graves,
  dynamicCemeteries = [],
  onNavigate,
  onCreateGrave,
  onAddGraveDocument,
}: GraveScreensProps) {
  // Merge dynamic Firestore cemeteries with initial Karachi launch catalog so future cities activate seamlessly
  const mergedCities = React.useMemo(() => {
    const cityMap = new Map(
      PAKISTAN_CITIES.map((c) => [
        c.name,
        {
          ...c,
          cemeteries: [...c.cemeteries],
        },
      ]),
    );
    for (const dyn of dynamicCemeteries) {
      if (!dyn.active || !dyn.name || !dyn.city) continue;
      const existingCity = cityMap.get(dyn.city);
      if (existingCity) {
        existingCity.active = true;
        if (!existingCity.cemeteries.some((cm) => cm.name.toLowerCase() === dyn.name.toLowerCase())) {
          existingCity.cemeteries.unshift({ name: dyn.name, address: dyn.address });
        }
      } else {
        cityMap.set(dyn.city, {
          name: dyn.city,
          nameUr: dyn.city,
          active: true,
          cemeteries: [{ name: dyn.name, address: dyn.address }],
        });
      }
    }
    return Array.from(cityMap.values());
  }, [dynamicCemeteries]);

  // 5-Step Wizard State
  const [step, setStep] = useState(
    route.name === 'grave_registration' ? route.initialStep ?? 1 : 1,
  );
  const [deceasedFullName, setDeceasedFullName] = useState('');
  const [fatherOrSpouseName, setFatherOrSpouseName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [dateOfDeath, setDateOfDeath] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'unspecified'>('male');
  const [relationship, setRelationship] = useState('Father');
  const [additionalInfo, setAdditionalInfo] = useState('');

  const [city, setCity] = useState('Karachi');
  const [cemeteryName, setCemeteryName] = useState(PAKISTAN_CITIES[0].cemeteries[0].name);
  const [cemeteryAddress, setCemeteryAddress] = useState(PAKISTAN_CITIES[0].cemeteries[0].address);
  const [block, setBlock] = useState('');
  const [section, setSection] = useState('');
  const [graveNumber, setGraveNumber] = useState('');
  const [rowNumber, setRowNumber] = useState('');
  const [plotNumber, setPlotNumber] = useState('');
  const [nearbyLandmark, setNearbyLandmark] = useState('');
  const [gpsCoordinates, setGpsCoordinates] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);

  const [documents, setDocuments] = useState<GraveDocumentMeta[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState('');
  const [declarationAccepted, setDeclarationAccepted] = useState(false);
  const [wizardError, setWizardError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedGrave, setSubmittedGrave] = useState<GraveRecord | null>(null);

  // Standalone document upload state
  const [standaloneDocType, setStandaloneDocType] = useState<DocumentType>('grave_certificate');
  const [standaloneProgress, setStandaloneProgress] = useState<number | null>(null);
  const [standaloneNotice, setStandaloneNotice] = useState('');

  const resetWizard = useCallback(() => {
    setStep(1);
    setDeceasedFullName('');
    setFatherOrSpouseName('');
    setDateOfBirth('');
    setDateOfDeath('');
    setGender('male');
    setRelationship('Father');
    setAdditionalInfo('');
    setCity('Karachi');
    setCemeteryName(mergedCities[0]?.cemeteries[0]?.name || PAKISTAN_CITIES[0].cemeteries[0].name);
    setCemeteryAddress(
      mergedCities[0]?.cemeteries[0]?.address || PAKISTAN_CITIES[0].cemeteries[0].address,
    );
    setBlock('');
    setSection('');
    setGraveNumber('');
    setRowNumber('');
    setPlotNumber('');
    setNearbyLandmark('');
    setGpsCoordinates('');
    setDocuments([]);
    setUploadProgress(null);
    setUploadError('');
    setDeclarationAccepted(false);
    setWizardError('');
    setSubmittedGrave(null);
  }, [mergedCities]);

  // Reset wizard cleanly whenever entering grave_registration after a previous submission
  useEffect(() => {
    if (route.name === 'grave_registration' && submittedGrave) {
      resetWizard();
    }
  }, [route.name, submittedGrave, resetWizard]);

  const handleCityChange = (newCity: string) => {
    setCity(newCity);
    const cityObj = mergedCities.find((c) => c.name === newCity);
    if (cityObj && cityObj.cemeteries[0]) {
      setCemeteryName(cityObj.cemeteries[0].name);
      setCemeteryAddress(cityObj.cemeteries[0].address);
    }
  };

  const handleCemeteryChange = (newCem: string) => {
    setCemeteryName(newCem);
    const cityObj = mergedCities.find((c) => c.name === city);
    const cemObj = cityObj?.cemeteries.find((c) => c.name === newCem);
    if (cemObj && !newCem.startsWith('Other')) {
      setCemeteryAddress(cemObj.address);
    } else {
      setCemeteryAddress('');
    }
  };

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      setWizardError(
        lang === 'en'
          ? 'GPS location is unavailable on this browser. You may enter coordinates manually.'
          : 'اس براؤزر پر جی پی ایس دستیاب نہیں ہے۔ آپ کوآرڈینیٹس دستی طور پر درج کر سکتے ہیں۔',
      );
      return;
    }
    setGpsLoading(true);
    setWizardError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(5);
        const lng = pos.coords.longitude.toFixed(5);
        setGpsCoordinates(`${lat}, ${lng}`);
        setGpsLoading(false);
      },
      () => {
        setGpsLoading(false);
        setWizardError(
          lang === 'en'
            ? 'Location permission was declined. GPS coordinates are optional.'
            : 'لوکیشن کی اجازت نہیں ملی۔ جی پی ایس کوآرڈینیٹس اختیاری ہیں۔',
        );
      },
      { timeout: 8000 },
    );
  };

  const handleFileSelect = (docType: DocumentType, fileList: FileList | null) => {
    setUploadError('');
    if (!fileList || fileList.length === 0) return;
    const file = fileList[0];

    if (!ALLOWED_MIMES.includes(file.type as (typeof ALLOWED_MIMES)[number])) {
      setUploadError(
        lang === 'en'
          ? 'Only PDF, JPG, or PNG documents are permitted.'
          : 'صرف PDF، JPG یا PNG فائلیں قابلِ قبول ہیں۔',
      );
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setUploadError(
        lang === 'en'
          ? 'File exceeds the 5 MB limit. Please upload a smaller scan.'
          : 'فائل 5 ایم بی سے بڑی ہے۔ براہِ کرم چھوٹی فائل اپ لوڈ کریں۔',
      );
      return;
    }

    setUploadProgress(25);
    const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined;
    window.setTimeout(() => setUploadProgress(70), 180);
    window.setTimeout(() => {
      setUploadProgress(100);
      const newDoc: GraveDocumentMeta = {
        id: `doc-${Date.now()}`,
        ownerId: customer.uid,
        docType,
        fileName: file.name,
        mimeType: file.type as 'application/pdf' | 'image/jpeg' | 'image/png',
        fileSizeBytes: file.size,
        storagePath: `private/graves/pending/${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
        uploadedAt: new Date().toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }),
        localPreviewUrl: previewUrl,
      };
      setDocuments((prev) => [...prev, newDoc]);
      window.setTimeout(() => setUploadProgress(null), 250);
    }, 360);
  };

  // 12. 5-STEP GRAVE REGISTRATION WIZARD
  if (route.name === 'grave_registration') {
    const stepLabels = [
      { n: 1, en: 'Deceased', ur: 'مرحوم کی تفصیل' },
      { n: 2, en: 'Cemetery', ur: 'قبرستان' },
      { n: 3, en: 'Documents', ur: 'دستاویزات' },
      { n: 4, en: 'Customer', ur: 'درخواست گزار' },
      { n: 5, en: 'Review', ur: 'جائزہ اور جمع' },
    ];

    const validateAndNext = () => {
      setWizardError('');
      if (step === 1) {
        if (deceasedFullName.trim().length < 2) {
          setWizardError(lang === 'en' ? 'Please enter the deceased person’s full name.' : 'مرحوم کا پورا نام درج کریں۔');
          return;
        }
        if (fatherOrSpouseName.trim().length < 2) {
          setWizardError(
            lang === 'en' ? 'Please enter father’s or spouse’s name.' : 'والد یا شریکِ حیات کا نام درج کریں۔',
          );
          return;
        }
        if (!dateOfDeath) {
          setWizardError(lang === 'en' ? 'Please enter the date of death.' : 'وفات کی تاریخ منتخب کریں۔');
          return;
        }
        const todayIso = new Date().toISOString().slice(0, 10);
        if (dateOfDeath > todayIso) {
          setWizardError(
            lang === 'en'
              ? 'Date of death cannot be in the future.'
              : 'وفات کی تاریخ مستقبل کی نہیں ہو سکتی۔',
          );
          return;
        }
        if (dateOfBirth && dateOfBirth > dateOfDeath) {
          setWizardError(
            lang === 'en'
              ? 'Date of birth cannot be later than date of death.'
              : 'تاریخِ پیدائش تاریخِ وفات کے بعد کی نہیں ہو سکتی۔',
          );
          return;
        }
      }
      if (step === 2) {
        const selectedCityObj = mergedCities.find((c) => c.name === city);
        if (!selectedCityObj?.active) {
          setWizardError(
            lang === 'en'
              ? 'Service launches first in Karachi. Select an active city (Karachi) to complete registration now.'
              : 'فی الحال یہ سروس فعال شہروں (کراچی) میں دستیاب ہے۔ براہِ کرم کراچی منتخب کریں۔',
          );
          return;
        }
        if (cemeteryAddress.trim().length < 4) {
          setWizardError(lang === 'en' ? 'Please provide the full cemetery address.' : 'قبرستان کا مکمل پتہ درج کریں۔');
          return;
        }
        if (!graveNumber.trim()) {
          setWizardError(lang === 'en' ? 'Please enter the grave number.' : 'قبر نمبر درج کریں۔');
          return;
        }
      }
      if (step === 3) {
        const hasCert = documents.some((d) => d.docType === 'grave_certificate');
        if (!hasCert) {
          setWizardError(
            lang === 'en'
              ? 'Please upload the Grave Certificate (PDF/JPG/PNG) before continuing.'
              : 'آگے بڑھنے سے پہلے قبر کا سرٹیفکیٹ اپ لوڈ کرنا ضروری ہے۔',
          );
          return;
        }
      }
      if (step === 4) {
        if (!declarationAccepted) {
          setWizardError(
            lang === 'en'
              ? 'Please confirm the family verification declaration to continue.'
              : 'آگے بڑھنے کے لیے تصدیقی حلف نامہ قبول کریں۔',
          );
          return;
        }
      }
      setStep((s) => Math.min(5, s + 1));
    };

    const handleFinalSubmit = async () => {
      setSubmitting(true);
      setWizardError('');
      try {
        const created = await onCreateGrave({
          graveCode: generateGraveCode(city),
          registrationRef: generateRegistrationRef(),
          ownerId: customer.uid,
          deceasedFullName: deceasedFullName.trim(),
          fatherOrSpouseName: fatherOrSpouseName.trim(),
          dateOfBirth: dateOfBirth || '',
          dateOfDeath,
          gender,
          relationship,
          additionalInfo: additionalInfo.trim(),
          country: 'Pakistan',
          city,
          cemeteryName,
          cemeteryAddress: cemeteryAddress.trim(),
          block: block.trim(),
          section: section.trim(),
          graveNumber: graveNumber.trim(),
          rowNumber: rowNumber.trim(),
          plotNumber: plotNumber.trim(),
          nearbyLandmark: nearbyLandmark.trim(),
          gpsCoordinates: gpsCoordinates.trim(),
          verificationStatus: 'pending_verification',
          declarationAccepted: true,
          lastMaintenanceDate: 'Not yet serviced',
          nextScheduledVisit: 'Awaiting verification',
          documents,
          isDemo: customer.isDemo,
        });
        setSubmittedGrave(created);
      } catch (err) {
        setWizardError(
          err instanceof Error
            ? err.message
            : lang === 'en'
              ? 'Could not save grave registration.'
              : 'رجسٹریشن محفوظ نہیں ہو سکی۔',
        );
      } finally {
        setSubmitting(false);
      }
    };

    if (submittedGrave) {
      return (
        <div className="max-w-xl mx-auto bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-6 space-y-5 animate-gentle-reveal">
          <div className="w-11 h-11 rounded-xl bg-[#183F32] text-[#F7F5EF] flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-[15px] font-semibold tracking-tight text-[#183F32]">
              {lang === 'en' ? 'Registration Submitted' : 'رجسٹریشن جمع ہوگئی'}
            </h2>
            <p className="text-sm text-[#414B47] leading-relaxed">
              {lang === 'en'
                ? 'Your grave record has been saved with private document access. Verification status is now Pending Verification.'
                : 'آپ کی قبر کا ریکارڈ محفوظ کر لیا گیا ہے۔ اس وقت تصدیق کا اسٹیٹس زیرِ التواء ہے۔'}
            </p>
          </div>

          <div className="rounded-xl bg-[#F7F5EF] p-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[#65716B]">{lang === 'en' ? 'Unique Grave ID' : 'قبر آئی ڈی'}</span>
              <span className="font-mono font-semibold text-[#183F32] tabular-nums">
                {submittedGrave.graveCode}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#65716B]">{lang === 'en' ? 'Registration Ref' : 'حوالہ نمبر'}</span>
              <span className="font-mono font-semibold text-[#1F2623] tabular-nums">
                {submittedGrave.registrationRef}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#65716B]">{lang === 'en' ? 'Deceased' : 'مرحوم'}</span>
              <span className="font-semibold text-[#1F2623]">{submittedGrave.deceasedFullName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#65716B]">{lang === 'en' ? 'Status' : 'اسٹیٹس'}</span>
              <VerificationStatusLabel status={submittedGrave.verificationStatus} lang={lang} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onNavigate({ name: 'verification_status', graveId: submittedGrave.id })}
              className="h-11 rounded-xl bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23] transition-colors"
            >
              {lang === 'en' ? 'View Verification Status' : 'تصدیق کا اسٹیٹس دیکھیں'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'my_graves' })}
              className="h-11 rounded-xl border border-[#D8C7A2] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8]/60 transition-colors"
            >
              {t(lang, 'myGraves')}
            </button>
            <button
              type="button"
              onClick={resetWizard}
              className="h-11 rounded-xl bg-[#EFE8D8] text-[#183F32] text-xs font-semibold hover:bg-[#E6DFD1] transition-colors"
            >
              {lang === 'en' ? 'Register Another Grave' : 'ایک اور قبر رجسٹر کریں'}
            </button>
          </div>
        </div>
      );
    }

    const activeCityObj = mergedCities.find((c) => c.name === city) ?? mergedCities[0];

    return (
      <div className="max-w-2xl mx-auto space-y-6 animate-gentle-reveal">
        {/* Step Progress Indicator */}
        <div className="bg-white rounded-2xl border border-[#E6DFD1] p-4">
          <div className="grid grid-cols-5 gap-2">
            {stepLabels.map((s) => {
              const active = step === s.n;
              const done = step > s.n;
              return (
                <button
                  key={s.n}
                  type="button"
                  onClick={() => (s.n < step ? setStep(s.n) : undefined)}
                  className="text-center space-y-1.5"
                >
                  <div
                    className={`h-1.5 rounded-full transition-colors ${
                      active || done ? 'bg-[#183F32]' : 'bg-[#E6DFD1]'
                    }`}
                  />
                  <p
                    className={`text-[11px] truncate ${
                      active ? 'font-bold text-[#183F32]' : 'text-[#65716B]'
                    }`}
                  >
                    {s.n}. {lang === 'en' ? s.en : s.ur}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Wizard Body */}
        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-5">
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-semibold tracking-tight text-[#183F32]">
                  {lang === 'en' ? 'Step 1: Deceased Person Details' : 'مرحلہ 1: مرحوم کی تفصیلات'}
                </h2>
                <p className="text-xs text-[#65716B] mt-1">
                  {lang === 'en'
                    ? 'Enter accurate details as inscribed on the headstone or burial certificate.'
                    : 'کتبے یا تدفین کے سرٹیفکیٹ کے مطابق درست تفصیلات درج کریں۔'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'Full Name of Deceased *' : 'مرحوم کا پورا نام *'}
                  </label>
                  <input
                    type="text"
                    value={deceasedFullName}
                    onChange={(e) => setDeceasedFullName(e.target.value)}
                    placeholder={lang === 'en' ? 'e.g. Haji Muhammad Yusuf' : 'مثلاً حاجی محمد یوسف'}
                    className={FIELD_CLASS}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? "Father's or Spouse's Name *" : 'والد یا شریکِ حیات کا نام *'}
                  </label>
                  <input
                    type="text"
                    value={fatherOrSpouseName}
                    onChange={(e) => setFatherOrSpouseName(e.target.value)}
                    placeholder={lang === 'en' ? 'e.g. S/o Abdul Kareem' : 'مثلاً ولد عبدالکریم'}
                    className={FIELD_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'Date of Birth (optional)' : 'تاریخِ پیدائش (اختیاری)'}
                  </label>
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className={FIELD_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'Date of Death *' : 'تاریخِ وفات *'}
                  </label>
                  <input
                    type="date"
                    value={dateOfDeath}
                    onChange={(e) => setDateOfDeath(e.target.value)}
                    className={FIELD_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'Gender (optional)' : 'جنس (اختیاری)'}
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as 'male' | 'female' | 'unspecified')}
                    className={FIELD_CLASS}
                  >
                    <option value="male">{lang === 'en' ? 'Male' : 'مرد'}</option>
                    <option value="female">{lang === 'en' ? 'Female' : 'خاتون'}</option>
                    <option value="unspecified">{lang === 'en' ? 'Prefer not to specify' : 'ظاہر نہ کریں'}</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'Relationship with Customer *' : 'مرحوم سے رشتہ *'}
                  </label>
                  <select
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value)}
                    className={FIELD_CLASS}
                  >
                    <option value="Father">Father / والد</option>
                    <option value="Mother">Mother / والدہ</option>
                    <option value="Spouse">Spouse / شریکِ حیات</option>
                    <option value="Grandfather">Grandfather / دادا یا نانا</option>
                    <option value="Grandmother">Grandmother / دادی یا نانی</option>
                    <option value="Sibling">Brother or Sister / بہن یا بھائی</option>
                    <option value="Other Family">Other Family Member / دیگر</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'Additional Information' : 'اضافی معلومات'}
                  </label>
                  <textarea
                    rows={3}
                    value={additionalInfo}
                    onChange={(e) => setAdditionalInfo(e.target.value)}
                    placeholder={
                      lang === 'en'
                        ? 'Headstone color, marble inscription, or special floral preferences...'
                        : 'سنگِ مرمر کا رنگ، کتبے کی پہچان یا پھولوں کی پسند...'
                    }
                    className={TEXTAREA_CLASS}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-semibold tracking-tight text-[#183F32]">
                  {lang === 'en' ? 'Step 2: Cemetery Details' : 'مرحلہ 2: قبرستان کی تفصیلات'}
                </h2>
                <p className="text-xs text-[#65716B] mt-1">
                  {lang === 'en'
                    ? 'Launching in Karachi first; additional Pakistani cities are structured for upcoming expansion.'
                    : 'ابتدائی آغاز کراچی سے ہے؛ دیگر پاکستانی شہروں کی فہرست مستقبل کی توسیع کے لیے شامل ہے۔'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'Country' : 'ملک'}
                  </label>
                  <input
                    type="text"
                    value="Pakistan"
                    readOnly
                    className={FIELD_READONLY_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'City *' : 'شہر *'}
                  </label>
                  <select
                    value={city}
                    onChange={(e) => handleCityChange(e.target.value)}
                    className={FIELD_CLASS}
                  >
                    {mergedCities.map((c) => (
                      <option key={c.name} value={c.name}>
                        {lang === 'en' ? c.name : c.nameUr}
                        {!c.active ? (lang === 'en' ? ' (Expanding Soon)' : ' (جلد آرہا ہے)') : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'Cemetery Name *' : 'قبرستان کا نام *'}
                  </label>
                  <select
                    value={cemeteryName}
                    onChange={(e) => handleCemeteryChange(e.target.value)}
                    className={FIELD_CLASS}
                  >
                    {activeCityObj.cemeteries.map((cem) => (
                      <option key={cem.name} value={cem.name}>
                        {cem.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'Full Cemetery Address *' : 'قبرستان کا مکمل پتہ *'}
                  </label>
                  <input
                    type="text"
                    value={cemeteryAddress}
                    onChange={(e) => setCemeteryAddress(e.target.value)}
                    className={FIELD_CLASS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'Cemetery Block' : 'بلاک'}
                  </label>
                  <input
                    type="text"
                    value={block}
                    onChange={(e) => setBlock(e.target.value)}
                    placeholder="e.g. Block B"
                    className={FIELD_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'Section' : 'سیکشن'}
                  </label>
                  <input
                    type="text"
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    placeholder="e.g. Sector 4"
                    className={FIELD_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'Grave Number *' : 'قبر نمبر *'}
                  </label>
                  <input
                    type="text"
                    value={graveNumber}
                    onChange={(e) => setGraveNumber(e.target.value)}
                    placeholder="e.g. 418"
                    className={`${FIELD_CLASS} tabular-nums`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'Row Number' : 'قطار نمبر'}
                  </label>
                  <input
                    type="text"
                    value={rowNumber}
                    onChange={(e) => setRowNumber(e.target.value)}
                    placeholder="e.g. Row 12"
                    className={FIELD_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'Plot Number' : 'پلاٹ نمبر'}
                  </label>
                  <input
                    type="text"
                    value={plotNumber}
                    onChange={(e) => setPlotNumber(e.target.value)}
                    placeholder="e.g. P-418"
                    className={FIELD_CLASS}
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-[#414B47]">
                      {lang === 'en' ? 'GPS Location (optional)' : 'جی پی ایس کوآرڈینیٹس (اختیاری)'}
                    </label>
                    <button
                      type="button"
                      onClick={handleDetectGps}
                      disabled={gpsLoading}
                      className="text-[11px] font-semibold text-[#183F32] hover:underline disabled:opacity-50"
                    >
                      {gpsLoading
                        ? lang === 'en'
                          ? 'Locating…'
                          : 'تلاش…'
                        : lang === 'en'
                          ? 'Use current GPS'
                          : 'موجودہ لوکیشن'}
                    </button>
                  </div>
                  <input
                    type="text"
                    dir="ltr"
                    value={gpsCoordinates}
                    onChange={(e) => setGpsCoordinates(e.target.value)}
                    placeholder="25.0241, 67.1432"
                    className={`${FIELD_CLASS} tabular-nums`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>
                    {lang === 'en' ? 'Nearby Landmark' : 'قریبی نشانی'}
                  </label>
                  <input
                    type="text"
                    value={nearbyLandmark}
                    onChange={(e) => setNearbyLandmark(e.target.value)}
                    placeholder={lang === 'en' ? 'e.g. Near Main Mosque Gate 2' : 'مثلاً مرکزی مسجد گیٹ 2 کے قریب'}
                    className={FIELD_CLASS}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-semibold tracking-tight text-[#183F32]">
                  {lang === 'en' ? 'Step 3: Document Verification' : 'مرحلہ 3: دستاویزات کی تصدیق'}
                </h2>
                <p className="text-xs text-[#65716B] mt-1">
                  {lang === 'en'
                    ? 'Accepted formats: PDF, JPG, PNG up to 5 MB. Certificates are strictly private and never placed on public URLs.'
                    : 'قابلِ قبول فارمیٹس: PDF، JPG یا PNG (زیادہ سے زیادہ 5 ایم بی)۔ آپ کی دستاویزات مکمل طور پر نجی رکھی جاتی ہیں۔'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    { type: 'grave_certificate', en: 'Grave Certificate *', ur: 'قبر کا سرٹیفکیٹ *', required: true },
                    { type: 'burial_record', en: 'Burial Record (Optional)', ur: 'تدفین کا ریکارڈ (اختیاری)', required: false },
                    { type: 'cemetery_receipt', en: 'Cemetery Receipt (Optional)', ur: 'قبرستان کی رسید (اختیاری)', required: false },
                    { type: 'supporting_document', en: 'Additional Supporting Doc', ur: 'اضافی معاون دستاویز', required: false },
                  ] as const
                ).map((slot) => (
                  <label
                    key={slot.type}
                    className="cursor-pointer rounded-xl border border-dashed border-[#D8C7A2] bg-[#F7F5EF] hover:border-[#183F32] transition-colors p-4 flex flex-col items-start gap-2"
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#183F32]">
                      <Upload className="w-4 h-4" />
                      <span>{lang === 'en' ? slot.en : slot.ur}</span>
                    </div>
                    <span className="text-[11px] text-[#65716B]">
                      {lang === 'en' ? 'Select PDF, JPG, or PNG (max 5 MB)' : 'فائل منتخب کریں (زیادہ سے زیادہ 5 MB)'}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,image/jpeg,image/png"
                      className="sr-only"
                      onChange={(e) => handleFileSelect(slot.type, e.target.files)}
                    />
                  </label>
                ))}
              </div>

              {uploadProgress !== null && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-[#183F32] tabular-nums">
                    <span>{lang === 'en' ? 'Validating & securing document…' : 'دستاویز محفوظ کی جا رہی ہے…'}</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#EFE8D8] overflow-hidden">
                    <div
                      className="h-full bg-[#183F32] transition-all duration-200"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {uploadError && (
                <p className="text-xs text-[#9E2A2B] bg-[#9E2A2B]/5 border border-[#9E2A2B]/20 rounded-xl p-3">
                  {uploadError}
                </p>
              )}

              {documents.length > 0 && (
                <div className="space-y-2.5 pt-2">
                  <h3 className="text-xs font-semibold text-[#1F2623]">
                    {lang === 'en' ? 'Attached Private Documents' : 'منسلک نجی دستاویزات'}
                  </h3>
                  {documents.map((d) => (
                    <div
                      key={d.id}
                      className="rounded-xl border border-[#E6DFD1] p-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {d.localPreviewUrl ? (
                          <img
                            src={d.localPreviewUrl}
                            alt={d.fileName}
                            className="w-11 h-11 rounded-lg object-cover border border-[#E6DFD1] shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-lg bg-[#EFE8D8] flex items-center justify-center text-[#183F32] shrink-0">
                            <FileText className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#1F2623] truncate">{d.fileName}</p>
                          <p className="text-[11px] text-[#65716B] tabular-nums">
                            {d.docType.replace(/_/g, ' ')} · {(d.fileSizeBytes / 1024).toFixed(0)} KB
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDocuments((prev) => prev.filter((item) => item.id !== d.id))}
                        aria-label="Remove document"
                        className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#9E2A2B] hover:bg-[#9E2A2B]/10"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-xl bg-[#F7F5EF] p-3.5 flex items-start gap-2.5 text-xs text-[#414B47]">
                <Lock className="w-4 h-4 text-[#183F32] shrink-0 mt-0.5" />
                <span>
                  {lang === 'en'
                    ? 'Protected by authenticated customer-only access. Never shared publicly.'
                    : 'صرف تصدیق شدہ اکاؤنٹ مالک کی رسائی کے لیے محفوظ۔'}
                </span>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-semibold tracking-tight text-[#183F32]">
                  {lang === 'en' ? 'Step 4: Customer Information' : 'مرحلہ 4: درخواست گزار کی معلومات'}
                </h2>
                <p className="text-xs text-[#65716B] mt-1">
                  {lang === 'en'
                    ? 'Confirm your contact details and family authorization declaration.'
                    : 'اپنی رابطہ معلومات اور خاندانی تصدیقی حلف نامے کی توثیق کریں۔'}
                </p>
              </div>

              <div className="rounded-xl bg-[#F7F5EF] p-4 space-y-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-[#65716B]">{t(lang, 'fullNameLabel')}</span>
                  <span className="font-semibold text-[#1F2623]">{customer.fullName}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#65716B]">{lang === 'en' ? 'Relationship' : 'رشتہ'}</span>
                  <span className="font-semibold text-[#1F2623]">{relationship}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#65716B]">{lang === 'en' ? 'Contact Number' : 'فون نمبر'}</span>
                  <span dir="ltr" className="font-semibold text-[#1F2623] tabular-nums">
                    {customer.countryCode} {customer.mobileNumber || 'Not set'}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#65716B]">{t(lang, 'whatsappLabel')}</span>
                  <span dir="ltr" className="font-semibold text-[#1F2623] tabular-nums">
                    {customer.whatsappNumber || 'Not set'}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#65716B]">{t(lang, 'emailLabel')}</span>
                  <span dir="ltr" className="font-semibold text-[#1F2623]">{customer.email}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#65716B]">{t(lang, 'countryResidenceLabel')}</span>
                  <span className="font-semibold text-[#1F2623]">{customer.countryOfResidence}</span>
                </div>
              </div>

              <label className="flex items-start gap-3 p-4 rounded-xl border border-[#D8C7A2] bg-[#F7F5EF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={declarationAccepted}
                  onChange={(e) => setDeclarationAccepted(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[#183F32]"
                />
                <span className="text-xs text-[#1F2623] leading-relaxed">
                  {lang === 'en'
                    ? 'Verification Declaration: I confirm that I am an authorized family member or representative of the deceased, that the cemetery details and uploaded certificates are genuine, and I authorize Grave Care caretakers to verify and maintain this grave upon approval.'
                    : 'تصدیقی اقرار نامہ: میں تصدیق کرتا/کرتی ہوں کہ میں مرحوم کا مجاز خاندانی رکن ہوں، فراہم کردہ دستاویزات درست ہیں اور تصدیق کے بعد گریو کیئر کے نگہبانوں کو دیکھ بھال کی اجازت دیتا/دیتی ہوں۔'}
                </span>
              </label>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-semibold tracking-tight text-[#183F32]">
                  {lang === 'en' ? 'Step 5: Review & Submit' : 'مرحلہ 5: جائزہ اور جمع کروائیں'}
                </h2>
                <p className="text-xs text-[#65716B] mt-1">
                  {lang === 'en'
                    ? 'Review all information carefully. A unique Grave ID will be generated and set to Pending Verification.'
                    : 'جمع کرانے سے قبل تمام تفصیلات کا جائزہ لیں۔ ایک منفرد قبر آئی ڈی جاری کی جائے گی۔'}
                </p>
              </div>

              <div className="rounded-xl bg-[#F7F5EF] p-4 space-y-3 text-xs">
                <div className="pb-2.5 border-b border-[#E6DFD1] space-y-1">
                  <p className="font-semibold text-[#183F32]">
                    {lang === 'en' ? 'Deceased Person' : 'مرحوم کی تفصیل'}
                  </p>
                  <p className="text-sm font-semibold text-[#1F2623]">{deceasedFullName}</p>
                  <p className="text-[#414B47]">
                    {fatherOrSpouseName} · {relationship} · {lang === 'en' ? 'Passed:' : 'وفات:'} {dateOfDeath}
                  </p>
                </div>
                <div className="pb-2.5 border-b border-[#E6DFD1] space-y-1">
                  <p className="font-semibold text-[#183F32]">
                    {lang === 'en' ? 'Cemetery Location' : 'قبرستان کا پتہ'}
                  </p>
                  <p className="text-sm font-semibold text-[#1F2623]">
                    {cemeteryName}, {city}
                  </p>
                  <p className="text-[#414B47]">{cemeteryAddress}</p>
                  <p className="text-[#414B47] tabular-nums">
                    Grave #{graveNumber} {block ? `· ${block}` : ''} {section ? `· ${section}` : ''}{' '}
                    {rowNumber ? `· ${rowNumber}` : ''} {plotNumber ? `· Plot ${plotNumber}` : ''}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="font-semibold text-[#183F32]">
                    {lang === 'en' ? 'Private Documents Attached' : 'منسلک دستاویزات'} ({documents.length})
                  </p>
                  {documents.map((d) => (
                    <p key={d.id} className="text-[#414B47]">
                      • {d.fileName} ({d.docType.replace(/_/g, ' ')})
                    </p>
                  ))}
                </div>
              </div>
            </div>
          )}

          {wizardError && (
            <p className="text-xs text-[#9E2A2B] bg-[#9E2A2B]/5 border border-[#9E2A2B]/20 rounded-xl p-3">
              {wizardError}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#EFE8D8]">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => {
                  setWizardError('');
                  setStep((s) => s - 1);
                }}
                className="h-11 px-5 rounded-xl border border-[#D8C7A2] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8]/60"
              >
                {t(lang, 'back')}
              </button>
            ) : (
              <div />
            )}

            {step < 5 ? (
              <button
                type="button"
                onClick={validateAndNext}
                className="h-11 px-6 rounded-xl bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23] transition-colors"
              >
                {t(lang, 'next')}
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleFinalSubmit}
                className="h-11 px-6 rounded-xl bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23] transition-colors disabled:opacity-60"
              >
                {submitting
                  ? lang === 'en'
                    ? 'Submitting…'
                    : 'جمع ہو رہا ہے…'
                  : lang === 'en'
                    ? 'Submit Grave Registration'
                    : 'رجسٹریشن جمع کرائیں'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 13. STANDALONE GRAVE CERTIFICATE UPLOAD SCREEN
  if (route.name === 'certificate_upload') {
    const grave = graves.find((g) => g.id === route.graveId) ?? graves[0];
    if (!grave) return null;

    const handleStandaloneUpload = async (files: FileList | null) => {
      setUploadError('');
      setStandaloneNotice('');
      if (!files || files.length === 0) return;
      const file = files[0];
      if (!ALLOWED_MIMES.includes(file.type as (typeof ALLOWED_MIMES)[number])) {
        setUploadError(lang === 'en' ? 'Only PDF, JPG, or PNG allowed.' : 'صرف PDF، JPG یا PNG فائلیں قابلِ قبول ہیں۔');
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setUploadError(lang === 'en' ? 'File must be 5 MB or smaller.' : 'فائل 5 ایم بی سے کم ہونی چاہیے۔');
        return;
      }
      setStandaloneProgress(35);
      await onAddGraveDocument(grave.id, {
        ownerId: customer.uid,
        docType: standaloneDocType,
        fileName: file.name,
        mimeType: file.type as 'application/pdf' | 'image/jpeg' | 'image/png',
        fileSizeBytes: file.size,
        storagePath: `private/graves/${grave.id}/${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
        localPreviewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
      });
      setStandaloneProgress(100);
      window.setTimeout(() => setStandaloneProgress(null), 350);
      setStandaloneNotice(
        lang === 'en'
          ? 'Document added securely to private grave records.'
          : 'دستاویز نجی ریکارڈ میں محفوظ طریقے سے شامل کر دی گئی ہے۔',
      );
    };

    return (
      <div className="max-w-2xl space-y-6 animate-gentle-reveal">
        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-mono text-[#65716B] tabular-nums">{grave.graveCode}</p>
              <h2 className="text-sm font-semibold tracking-tight text-[#183F32]">
                {grave.deceasedFullName}
              </h2>
            </div>
            <VerificationStatusLabel status={grave.verificationStatus} lang={lang} />
          </div>

          <div className="space-y-3 pt-2 border-t border-[#EFE8D8]">
            <h3 className="text-sm font-semibold text-[#1F2623]">
              {lang === 'en' ? 'Private Uploaded Documents' : 'اپ لوڈ شدہ نجی دستاویزات'}
            </h3>
            {grave.documents.map((d) => (
              <div
                key={d.id}
                className="rounded-xl bg-[#F7F5EF] p-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {d.localPreviewUrl ? (
                    <img
                      src={d.localPreviewUrl}
                      alt={d.fileName}
                      className="w-10 h-10 rounded-lg object-cover border border-[#E6DFD1] shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-[#EFE8D8] flex items-center justify-center text-[#183F32] shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#1F2623] truncate">{d.fileName}</p>
                    <p className="text-[11px] text-[#65716B] tabular-nums">
                      {d.docType.replace(/_/g, ' ')} · {(d.fileSizeBytes / 1024).toFixed(0)} KB · {d.uploadedAt}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#183F32] shrink-0">
                  <Lock className="w-3.5 h-3.5" />
                  {lang === 'en' ? 'Private' : 'نجی'}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#EFE8D8] space-y-3">
            <h3 className="text-sm font-semibold text-[#1F2623]">
              {lang === 'en' ? 'Upload Additional Certificate or Receipt' : 'مزید سرٹیفکیٹ یا رسید اپ لوڈ کریں'}
            </h3>
            <select
              value={standaloneDocType}
              onChange={(e) => setStandaloneDocType(e.target.value as DocumentType)}
              className={FIELD_CLASS}
            >
              <option value="grave_certificate">Grave Certificate / قبر کا سرٹیفکیٹ</option>
              <option value="burial_record">Burial Record / تدفین کا ریکارڈ</option>
              <option value="cemetery_receipt">Cemetery Receipt / قبرستان کی رسید</option>
              <option value="supporting_document">Supporting Document / اضافی دستاویز</option>
            </select>

            <label className="cursor-pointer rounded-xl border border-dashed border-[#D8C7A2] bg-[#F7F5EF] hover:border-[#183F32] p-5 flex flex-col items-center justify-center gap-2 text-center">
              <Upload className="w-5 h-5 text-[#183F32]" />
              <span className="text-xs font-semibold text-[#183F32]">
                {lang === 'en' ? 'Choose PDF, JPG, or PNG (Max 5 MB)' : 'فائل منتخب کریں (زیادہ سے زیادہ 5 MB)'}
              </span>
              <input
                type="file"
                accept=".pdf,image/jpeg,image/png"
                className="sr-only"
                onChange={(e) => handleStandaloneUpload(e.target.files)}
              />
            </label>

            {standaloneProgress !== null && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-[#183F32] tabular-nums">
                  <span>{lang === 'en' ? 'Securing private document…' : 'دستاویز محفوظ کی جا رہی ہے…'}</span>
                  <span>{standaloneProgress}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#EFE8D8] overflow-hidden">
                  <div
                    className="h-full bg-[#183F32] transition-all duration-200"
                    style={{ width: `${standaloneProgress}%` }}
                  />
                </div>
              </div>
            )}

            {uploadError && <p className="text-xs text-[#9E2A2B]">{uploadError}</p>}
            {standaloneNotice && <p className="text-xs text-[#183F32] font-medium">{standaloneNotice}</p>}
          </div>
        </div>
      </div>
    );
  }

  // 14. GRAVE VERIFICATION STATUS SCREEN
  if (route.name === 'verification_status') {
    const grave = graves.find((g) => g.id === route.graveId) ?? graves[0];
    if (!grave) return null;

    const allStatuses: ('pending_verification' | 'under_review' | 'verified')[] = [
      'pending_verification',
      'under_review',
      'verified',
    ];
    const currentIdx =
      grave.verificationStatus === 'verified'
        ? 2
        : grave.verificationStatus === 'under_review'
          ? 1
          : 0;

    return (
      <div className="max-w-2xl space-y-6 animate-gentle-reveal">
        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-mono text-[#65716B] tabular-nums">
                {grave.graveCode} · {grave.registrationRef}
              </p>
              <h2 className="text-sm font-semibold tracking-tight text-[#183F32] mt-1">
                {grave.deceasedFullName}
              </h2>
              <p className="text-xs text-[#65716B]">
                {grave.cemeteryName}, {grave.city}
              </p>
            </div>
            <VerificationStatusLabel status={grave.verificationStatus} lang={lang} />
          </div>

          {/* 3-stage verification stepper */}
          <div className="grid grid-cols-3 gap-3 pt-2">
            {allStatuses.map((st, idx) => {
              const reached = idx <= currentIdx && grave.verificationStatus !== 'rejected';
              return (
                <div key={st} className="space-y-1.5">
                  <div
                    className={`h-2 rounded-full ${reached ? 'bg-[#183F32]' : 'bg-[#E6DFD1]'}`}
                  />
                  <p className={`text-[11px] ${reached ? 'font-semibold text-[#183F32]' : 'text-[#65716B]'}`}>
                    {getVerificationStatusLabel(st, lang)}
                  </p>
                </div>
              );
            })}
          </div>

          {grave.verificationStatus !== 'verified' && (
            <div className="rounded-xl bg-[#F7F5EF] p-4 flex items-start gap-3 text-xs text-[#414B47]">
              <ShieldAlert className="w-4 h-4 text-[#8A611C] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                {lang === 'en'
                  ? 'Only verified graves can proceed to standard paid bookings. Our Karachi desk verifies grave numbers and allotment slips within 24–48 hours.'
                  : 'صرف تصدیق شدہ قبروں کے لیے باقاعدہ سروس بک کی جا سکتی ہے۔ ہماری کراچی ٹیم 24 سے 48 گھنٹوں میں تصدیق مکمل کرتی ہے۔'}
              </p>
            </div>
          )}

          <div className="space-y-3 pt-3 border-t border-[#EFE8D8]">
            <h3 className="text-sm font-semibold text-[#1F2623]">
              {lang === 'en' ? 'Verification History' : 'تصدیق کی تاریخ'}
            </h3>
            {grave.verificationHistory.map((h, i) => (
              <div key={i} className="flex items-start gap-3 text-xs">
                <div className="w-2 h-2 rounded-full bg-[#183F32] mt-1.5 shrink-0" />
                <div>
                  <p className="font-semibold text-[#1F2623]">
                    {getVerificationStatusLabel(h.status, lang)} · {h.date}
                  </p>
                  <p className="text-[#414B47] mt-0.5">{lang === 'en' ? h.note : h.noteUr}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate({ name: 'certificate_upload', graveId: grave.id })}
              className="h-11 px-4 rounded-xl border border-[#D8C7A2] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8]/60"
            >
              {t(lang, 'viewDocuments')}
            </button>
            {grave.verificationStatus === 'verified' && (
              <button
                type="button"
                onClick={() =>
                  onNavigate({ name: 'visiting_sessions', preselectedGraveId: grave.id })
                }
                className="h-11 px-5 rounded-xl bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23]"
              >
                {t(lang, 'bookMaintenance')}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 15. MY GRAVES SCREEN
  if (route.name === 'my_graves') {
    return (
      <div className="space-y-6 animate-gentle-reveal">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-[#183F32]">
              {t(lang, 'myGraves')}
            </h2>
            <p className="text-xs text-[#414B47] mt-0.5">
              {lang === 'en'
                ? 'Each grave carries a unique Grave ID, private certificate archive, and separate maintenance history.'
                : 'ہر قبر کی الگ آئی ڈی، نجی دستاویزات اور علیحدہ دیکھ بھال کی تاریخ محفوظ رہتی ہے۔'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'grave_registration', initialStep: 1 })}
            className="h-11 px-5 rounded-xl bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t(lang, 'addNewGrave')}</span>
          </button>
        </div>

        {graves.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E6DFD1] p-10 text-center space-y-4">
            <h3 className="text-sm font-semibold tracking-tight text-[#183F32]">
              {lang === 'en' ? 'No Graves Registered Yet' : 'ابھی کوئی قبر رجسٹرڈ نہیں ہے'}
            </h3>
            <p className="text-sm text-[#414B47] max-w-md mx-auto">
              {lang === 'en'
                ? 'Register your loved one’s grave in Karachi to verify the plot and schedule dignified care visits.'
                : 'کراچی میں اپنے پیاروں کی قبر رجسٹر کریں اور باقاعدہ دیکھ بھال کی خدمات حاصل کریں۔'}
            </p>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'grave_registration', initialStep: 1 })}
              className="h-11 px-6 rounded-xl bg-[#183F32] text-[#F7F5EF] text-sm font-semibold"
            >
              {t(lang, 'addNewGrave')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {graves.map((grave) => {
              const isVerified = grave.verificationStatus === 'verified';
              return (
                <div
                  key={grave.id}
                  className="bg-white rounded-xl border border-[#E6DFD1] p-4 flex flex-col justify-between gap-3.5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono text-[#65716B] tabular-nums">
                        {grave.graveCode}
                      </span>
                      <VerificationStatusLabel status={grave.verificationStatus} lang={lang} />
                    </div>

                    <div>
                      <h3 className="text-[14px] font-semibold text-[#1F2623]">
                        {grave.deceasedFullName}
                      </h3>
                      <p className="text-xs text-[#65716B] flex items-center gap-1.5 mt-1">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {grave.cemeteryName} · {grave.city}
                        </span>
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#EFE8D8] text-xs">
                      <div>
                        <p className="text-[#65716B]">
                          {lang === 'en' ? 'Last Maintenance' : 'آخری دیکھ بھال'}
                        </p>
                        <p className="font-semibold text-[#1F2623] mt-0.5 tabular-nums">
                          {grave.lastMaintenanceDate || '—'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#65716B]">
                          {lang === 'en' ? 'Next Scheduled Visit' : 'اگلا وزٹ'}
                        </p>
                        <p className="font-semibold text-[#183F32] mt-0.5 tabular-nums">
                          {grave.nextScheduledVisit || '—'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 4 Required Card Actions */}
                  <div className="pt-3 border-t border-[#EFE8D8] space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onNavigate({ name: 'grave_details', graveId: grave.id })}
                        className="h-10 rounded-xl border border-[#D8C7A2] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8]/60 transition-colors"
                      >
                        {t(lang, 'viewDetails')}
                      </button>
                      <button
                        type="button"
                        disabled={!isVerified}
                        title={!isVerified ? t(lang, 'onlyVerifiedCanBook') : undefined}
                        onClick={() =>
                          onNavigate({ name: 'visiting_sessions', preselectedGraveId: grave.id })
                        }
                        className="h-10 rounded-xl bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23] transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        {t(lang, 'bookMaintenance')}
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-xs px-1">
                      <button
                        type="button"
                        onClick={() => onNavigate({ name: 'certificate_upload', graveId: grave.id })}
                        className="font-medium text-[#414B47] hover:text-[#183F32] underline underline-offset-4"
                      >
                        {t(lang, 'viewDocuments')} ({grave.documents.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate({ name: 'service_history', graveId: grave.id })}
                        className="font-medium text-[#414B47] hover:text-[#183F32] underline underline-offset-4"
                      >
                        {t(lang, 'viewServiceHistory')}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // 16. GRAVE DETAILS SCREEN
  if (route.name === 'grave_details') {
    const grave = graves.find((g) => g.id === route.graveId) ?? graves[0];
    if (!grave) return null;
    const isVerified = grave.verificationStatus === 'verified';

    return (
      <div className="max-w-3xl space-y-6 animate-gentle-reveal">
        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-mono text-[#65716B] tabular-nums">
                {grave.graveCode} · {grave.registrationRef}
              </p>
              <h2 className="text-[15px] font-semibold tracking-tight text-[#183F32] mt-1">
                {grave.deceasedFullName}
              </h2>
              <p className="text-sm text-[#414B47] mt-0.5">
                {grave.fatherOrSpouseName} · {grave.relationship}
              </p>
            </div>
            <VerificationStatusLabel status={grave.verificationStatus} lang={lang} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#EFE8D8] text-xs">
            <div className="space-y-1.5">
              <p className="font-semibold text-[#183F32]">
                {lang === 'en' ? 'Cemetery & Plot Details' : 'قبرستان اور پلاٹ کی تفصیل'}
              </p>
              <p className="text-sm font-semibold text-[#1F2623]">
                {grave.cemeteryName}, {grave.city}
              </p>
              <p className="text-[#414B47]">{grave.cemeteryAddress}</p>
              <p className="text-[#414B47] tabular-nums">
                Grave #{grave.graveNumber}
                {grave.block ? ` · ${grave.block}` : ''}
                {grave.section ? ` · ${grave.section}` : ''}
                {grave.rowNumber ? ` · ${grave.rowNumber}` : ''}
                {grave.plotNumber ? ` · Plot ${grave.plotNumber}` : ''}
              </p>
              {grave.nearbyLandmark && (
                <p className="text-[#65716B]">Landmark: {grave.nearbyLandmark}</p>
              )}
              {grave.gpsCoordinates && (
                <p className="text-[#65716B] font-mono tabular-nums">GPS: {grave.gpsCoordinates}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <p className="font-semibold text-[#183F32]">
                {lang === 'en' ? 'Personal & Care Summary' : 'ذاتی اور دیکھ بھال کی تفصیل'}
              </p>
              {grave.dateOfBirth && (
                <p className="text-[#414B47] tabular-nums">
                  {lang === 'en' ? 'Date of Birth:' : 'تاریخِ پیدائش:'} {grave.dateOfBirth}
                </p>
              )}
              <p className="text-[#414B47] tabular-nums">
                {lang === 'en' ? 'Date of Death:' : 'تاریخِ وفات:'} {grave.dateOfDeath}
              </p>
              <p className="text-[#414B47]">
                {lang === 'en' ? 'Last Maintenance:' : 'آخری دیکھ بھال:'} {grave.lastMaintenanceDate}
              </p>
              <p className="text-[#414B47]">
                {lang === 'en' ? 'Next Visit:' : 'اگلا وزٹ:'} {grave.nextScheduledVisit}
              </p>
              {grave.additionalInfo && (
                <p className="text-[#65716B] pt-1 leading-relaxed">{grave.additionalInfo}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-4 border-t border-[#EFE8D8]">
            <button
              type="button"
              disabled={!isVerified}
              onClick={() => onNavigate({ name: 'visiting_sessions', preselectedGraveId: grave.id })}
              className="h-11 rounded-xl bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23] disabled:opacity-45"
            >
              {t(lang, 'bookMaintenance')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'verification_status', graveId: grave.id })}
              className="h-11 rounded-xl border border-[#D8C7A2] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8]/60"
            >
              {lang === 'en' ? 'Verification Status' : 'تصدیق کا اسٹیٹس'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'certificate_upload', graveId: grave.id })}
              className="h-11 rounded-xl border border-[#D8C7A2] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8]/60"
            >
              {t(lang, 'viewDocuments')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'service_history', graveId: grave.id })}
              className="h-11 rounded-xl border border-[#D8C7A2] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8]/60"
            >
              {t(lang, 'viewServiceHistory')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
