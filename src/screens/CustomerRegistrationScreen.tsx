import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Mail,
  Plus,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import { CustomerProfile, GraveRecord, Language, ScreenRoute } from '../types/app';
import { COUNTRY_CODES } from '../data/catalog';
import { t } from '../data/i18n';
import { FIELD_CLASS, FIELD_READONLY_CLASS, LABEL_CLASS } from '../lib/formStyles';

interface CustomerRegistrationScreenProps {
  lang: Language;
  customer: CustomerProfile;
  graves: GraveRecord[];
  onNavigate: (route: ScreenRoute) => void;
  onSaveRegistration: (updates: {
    fullName: string;
    countryCode: string;
    mobileNumber: string;
    internationalMobileNumber?: string;
    whatsappNumber: string;
    countryOfResidence: string;
    preferredLanguage: Language;
  }) => Promise<void>;
  onResendVerificationEmail: () => Promise<string>;
  onCheckEmailVerification: () => Promise<boolean>;
  onSendMobileOtp: (e164Phone: string) => Promise<{ sent: boolean; message: string }>;
  onVerifyMobileOtp: (code: string) => Promise<{ verified: boolean; message: string }>;
}

export function CustomerRegistrationScreen({
  lang,
  customer,
  graves,
  onNavigate,
  onSaveRegistration,
  onResendVerificationEmail,
  onCheckEmailVerification,
  onSendMobileOtp,
  onVerifyMobileOtp,
}: CustomerRegistrationScreenProps) {
  const [fullName, setFullName] = useState(customer.fullName);
  const [countryCode, setCountryCode] = useState(customer.countryCode || '+44');
  const [mobileNumber, setMobileNumber] = useState(customer.mobileNumber || '');
  const [internationalMobileNumber, setInternationalMobileNumber] = useState(
    customer.internationalMobileNumber || '',
  );
  const [whatsappNumber, setWhatsappNumber] = useState(customer.whatsappNumber || '');
  const [countryOfResidence, setCountryOfResidence] = useState(
    customer.countryOfResidence || '',
  );
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(
    customer.preferredLanguage || lang,
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');
  const [saveError, setSaveError] = useState('');

  // Email & Mobile OTP live verification feedback
  const [emailNotice, setEmailNotice] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpNotice, setOtpNotice] = useState('');

  useEffect(() => {
    setFullName(customer.fullName);
    setCountryCode(customer.countryCode || '+44');
    setMobileNumber(customer.mobileNumber || '');
    setInternationalMobileNumber(customer.internationalMobileNumber || '');
    setWhatsappNumber(customer.whatsappNumber || '');
    setCountryOfResidence(customer.countryOfResidence || '');
    setPreferredLanguage(customer.preferredLanguage || lang);
  }, [customer, lang]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveNotice('');
    setSaveError('');
    const nextErrors: Record<string, string> = {};
    if (fullName.trim().length < 2) {
      nextErrors.fullName =
        lang === 'en' ? 'Please enter your full name.' : 'براہِ کرم اپنا پورا نام درج کریں۔';
    }
    if (!countryCode.trim()) {
      nextErrors.countryCode =
        lang === 'en' ? 'Select a country code.' : 'ملک کا کوڈ منتخب کریں۔';
    }
    if (mobileNumber.replace(/\D/g, '').length < 7) {
      nextErrors.mobileNumber =
        lang === 'en'
          ? 'Please enter a valid phone number.'
          : 'براہِ کرم درست فون نمبر درج کریں۔';
    }
    if (whatsappNumber.replace(/\D/g, '').length < 7) {
      nextErrors.whatsappNumber =
        lang === 'en'
          ? 'Please enter a valid WhatsApp number.'
          : 'براہِ کرم درست واٹس ایپ نمبر درج کریں۔';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      await onSaveRegistration({
        fullName: fullName.trim(),
        countryCode: countryCode.trim(),
        mobileNumber: mobileNumber.trim(),
        internationalMobileNumber: internationalMobileNumber.trim(),
        whatsappNumber: whatsappNumber.trim(),
        countryOfResidence: countryOfResidence.trim(),
        preferredLanguage,
      });
      setSaveNotice(
        lang === 'en'
          ? 'Customer registration details saved and sent to Admin for account approval.'
          : 'کسٹمر رجسٹریشن کی تفصیلات محفوظ ہو گئیں اور منظوری کے لیے ایڈمن کو بھیج دی گئیں۔',
      );
    } catch (err) {
      let readable =
        lang === 'en'
          ? 'Could not save to cloud database. Please check your connection and try again.'
          : 'ڈیٹا بیس میں محفوظ نہ ہو سکا۔ براہِ کرم انٹرنیٹ چیک کریں اور دوبارہ کوشش کریں۔';
      if (err instanceof Error && err.message) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          if (parsed?.error) readable = parsed.error;
        } catch {
          readable = err.message;
        }
      }
      setSaveError(readable);
    } finally {
      setSaving(false);
    }
  };

  const cleanDigits = mobileNumber.replace(/\D/g, '');
  const e164Phone = cleanDigits ? `${countryCode}${cleanDigits}` : '';

  const handleRequestOtp = async () => {
    if (!e164Phone || cleanDigits.length < 7) {
      setOtpNotice(
        lang === 'en'
          ? 'Save a valid international mobile number above before requesting an SMS OTP.'
          : 'ایس ایم ایس او ٹی پی منگوانے سے پہلے درست موبائل نمبر محفوظ کریں۔',
      );
      return;
    }
    setOtpBusy(true);
    setOtpNotice('');
    try {
      const res = await onSendMobileOtp(e164Phone);
      setOtpSent(res.sent);
      setOtpNotice(res.message);
    } finally {
      setOtpBusy(false);
    }
  };

  const handleConfirmOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.replace(/\D/g, '').length !== 6) {
      setOtpNotice(
        lang === 'en'
          ? 'Enter the 6-digit SMS OTP code.'
          : '6 ہندسوں کا ایس ایم ایس او ٹی پی کوڈ درج کریں۔',
      );
      return;
    }
    setOtpBusy(true);
    setOtpNotice('');
    try {
      const res = await onVerifyMobileOtp(otpCode.replace(/\D/g, ''));
      setOtpNotice(res.message);
    } finally {
      setOtpBusy(false);
    }
  };

  const tableRows: Array<{ labelEn: string; labelUr: string; value: string; ltr?: boolean }> = [
    {
      labelEn: 'Customer ID',
      labelUr: 'کسٹمر آئی ڈی',
      value: customer.uid,
      ltr: true,
    },
    {
      labelEn: 'Full Name',
      labelUr: 'پورا نام',
      value: customer.fullName || '—',
    },
    {
      labelEn: 'Email Address',
      labelUr: 'ای میل ایڈریس',
      value: customer.email || '—',
      ltr: true,
    },
    {
      labelEn: 'Email Verification',
      labelUr: 'ای میل تصدیق',
      value: customer.emailVerified
        ? lang === 'en'
          ? 'Verified'
          : 'تصدیق شدہ'
        : lang === 'en'
          ? 'Unverified'
          : 'غیر تصدیق شدہ',
    },
    {
      labelEn: 'Country Code & Phone',
      labelUr: 'ملک کا کوڈ اور فون',
      value: customer.mobileNumber
        ? `${customer.countryCode} ${customer.mobileNumber}`
        : lang === 'en'
          ? 'Not set'
          : 'درج نہیں',
      ltr: true,
    },
    {
      labelEn: 'International Mobile (Optional)',
      labelUr: 'بین الاقوامی موبائل نمبر (اختیاری)',
      value: customer.internationalMobileNumber || (lang === 'en' ? 'Not set' : 'درج نہیں'),
      ltr: true,
    },
    {
      labelEn: 'Mobile OTP Status',
      labelUr: 'موبائل او ٹی پی اسٹیٹس',
      value: customer.mobileVerified
        ? lang === 'en'
          ? 'Verified via SMS OTP'
          : 'او ٹی پی سے تصدیق شدہ'
        : lang === 'en'
          ? 'Unverified'
          : 'غیر تصدیق شدہ',
    },
    {
      labelEn: 'WhatsApp Number',
      labelUr: 'واٹس ایپ نمبر',
      value: customer.whatsappNumber || (lang === 'en' ? 'Not set' : 'درج نہیں'),
      ltr: true,
    },
    {
      labelEn: 'Country of Residence (Optional)',
      labelUr: 'رہائش کا ملک (اختیاری)',
      value: customer.countryOfResidence || (lang === 'en' ? 'Not set' : 'درج نہیں'),
    },
    {
      labelEn: 'Preferred Language',
      labelUr: 'پسندیدہ زبان',
      value: customer.preferredLanguage === 'ur' ? 'اردو (Urdu)' : 'English',
    },
    {
      labelEn: 'Account Role',
      labelUr: 'اکاؤنٹ رول',
      value: customer.role,
    },
    {
      labelEn: 'Registered Graves',
      labelUr: 'رجسٹرڈ قبریں',
      value: String(graves.length),
      ltr: true,
    },
    {
      labelEn: 'Database Record',
      labelUr: 'ڈیٹا بیس ریکارڈ',
      value: customer.isDemo
        ? lang === 'en'
          ? 'Demo Mode (Not in Cloud)'
          : 'ڈیمو موڈ'
        : lang === 'en'
          ? 'Cloud Firestore (/customers)'
          : 'کلاؤڈ فائراسٹور (/customers)',
    },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-5 animate-gentle-reveal">
      {/* Header Summary Card */}
      <section className="rounded-xl bg-[#183F32] text-[#F7F5EF] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#D8C7A2]/20 border border-[#D8C7A2]/40 flex items-center justify-center shrink-0">
            <UserCheck className="w-4 h-4 text-[#D8C7A2]" />
          </div>
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-[#F7F5EF]">
              {lang === 'en' ? 'Customer Registration Table' : 'کسٹمر رجسٹریشن ٹیبل'}
            </h2>
            <p className="text-xs text-[#F7F5EF]/80 mt-0.5 leading-relaxed">
              {lang === 'en'
                ? 'Manage your registered customer profile, contact numbers, and verification statuses stored in Firestore.'
                : 'اپنے رجسٹرڈ کسٹمر پروفائل، رابطہ نمبرز اور تصدیقی اسٹیٹس کا جائزہ لیں اور اپ ڈیٹ کریں۔'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate({ name: 'grave_registration', initialStep: 1 })}
          className="h-9 px-3.5 rounded-lg bg-[#D8C7A2] text-[#183F32] text-xs font-semibold hover:bg-[#E6D8B9] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t(lang, 'addNewGrave')}</span>
        </button>
      </section>

      {/* Customer Registration Table (Structured Record View) */}
      <section className="bg-white rounded-xl border border-[#E6DFD1] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#EFE8D8] flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#183F32]">
            {lang === 'en' ? 'Registered Customer Record' : 'رجسٹرڈ کسٹمر ریکارڈ'}
          </h3>
          <span className="text-[11px] font-medium text-[#65716B]">
            {customer.isDemo ? t(lang, 'demoNotice') : t(lang, 'liveCloud')}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start border-collapse">
            <thead>
              <tr className="bg-[#F7F5EF] text-[#65716B] border-b border-[#EFE8D8]">
                <th className="py-2.5 px-4 text-start font-semibold w-2/5">
                  {lang === 'en' ? 'Field' : 'فیلڈ'}
                </th>
                <th className="py-2.5 px-4 text-start font-semibold">
                  {lang === 'en' ? 'Registered Value' : 'درج کردہ تفصیل'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8D8]">
              {tableRows.map((row) => (
                <tr key={row.labelEn} className="hover:bg-[#F7F5EF]/50">
                  <td className="py-2.5 px-4 font-medium text-[#65716B]">
                    {lang === 'en' ? row.labelEn : row.labelUr}
                  </td>
                  <td
                    dir={row.ltr ? 'ltr' : undefined}
                    className={`py-2.5 px-4 font-semibold text-[#1F2623] break-all ${
                      row.ltr ? 'tabular-nums text-start' : ''
                    }`}
                  >
                    {row.value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Editable Customer Registration Form */}
      <section className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#183F32]">
            {lang === 'en' ? 'Update Customer Registration Details' : 'کسٹمر رجسٹریشن کی تفصیلات اپ ڈیٹ کریں'}
          </h3>
          <p className="text-xs text-[#65716B] mt-0.5">
            {lang === 'en'
              ? 'Keep your international mobile, WhatsApp, residence, and preferred language up to date for grave verification and visit updates.'
              : 'قبر کی تصدیق اور وزٹ اپ ڈیٹس کے لیے اپنا موبائل، واٹس ایپ، ملک اور زبان درست رکھیں۔'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLASS}>{t(lang, 'fullNameLabel')} *</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={FIELD_CLASS}
              />
              {errors.fullName && <p className="text-[11px] text-[#9E2A2B] mt-1">{errors.fullName}</p>}
            </div>

            <div>
              <label className={LABEL_CLASS}>{t(lang, 'emailLabel')}</label>
              <input
                type="email"
                dir="ltr"
                value={customer.email}
                readOnly
                className={FIELD_READONLY_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={LABEL_CLASS}>
                {lang === 'en' ? 'Country Code' : 'ملک کا کوڈ'} *
              </label>
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                required
                className={FIELD_CLASS}
              >
                <option value="">{lang === 'en' ? 'Select code' : 'کوڈ منتخب کریں'}</option>
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              {errors.countryCode && (
                <p className="text-[11px] text-[#9E2A2B] mt-1">{errors.countryCode}</p>
              )}
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>{t(lang, 'phoneLabel')} *</label>
              <input
                type="tel"
                dir="ltr"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="7700 900123"
                required
                className={`${FIELD_CLASS} tabular-nums`}
              />
              {errors.mobileNumber && (
                <p className="text-[11px] text-[#9E2A2B] mt-1">{errors.mobileNumber}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLASS}>{t(lang, 'whatsappLabel')} *</label>
              <input
                type="tel"
                dir="ltr"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder={`${countryCode || '+44'} 7700 900123`}
                required
                className={`${FIELD_CLASS} tabular-nums`}
              />
              {errors.whatsappNumber && (
                <p className="text-[11px] text-[#9E2A2B] mt-1">{errors.whatsappNumber}</p>
              )}
            </div>

            <div>
              <label className={LABEL_CLASS}>
                {t(lang, 'mobileLabel')}{' '}
                <span className="font-normal text-[#65716B]">
                  ({lang === 'en' ? 'Optional' : 'اختیاری'})
                </span>
              </label>
              <input
                type="tel"
                dir="ltr"
                value={internationalMobileNumber}
                onChange={(e) => setInternationalMobileNumber(e.target.value)}
                placeholder={lang === 'en' ? 'Optional alternative number' : 'اختیاری متبادل نمبر'}
                className={`${FIELD_CLASS} tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>
              {t(lang, 'countryResidenceLabel')}{' '}
              <span className="font-normal text-[#65716B]">
                ({lang === 'en' ? 'Optional' : 'اختیاری'})
              </span>
            </label>
            <select
              value={countryOfResidence}
              onChange={(e) => setCountryOfResidence(e.target.value)}
              className={FIELD_CLASS}
            >
              <option value="">
                {lang === 'en' ? 'Select country (Optional)' : 'ملک منتخب کریں (اختیاری)'}
              </option>
              {COUNTRY_CODES.map((c) => (
                <option key={c.country} value={c.country}>
                  {c.country}
                </option>
              ))}
              <option value="Canada">Canada</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label className={LABEL_CLASS}>{t(lang, 'preferredLanguageLabel')}</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPreferredLanguage('en')}
                className={`h-9 rounded-lg border text-xs font-semibold transition-colors ${
                  preferredLanguage === 'en'
                    ? 'bg-[#183F32] text-[#F7F5EF] border-[#183F32]'
                    : 'bg-[#F7F5EF]/80 text-[#414B47] border-[#D8C7A2]/85'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setPreferredLanguage('ur')}
                className={`h-9 rounded-lg border text-xs font-semibold transition-colors ${
                  preferredLanguage === 'ur'
                    ? 'bg-[#183F32] text-[#F7F5EF] border-[#183F32]'
                    : 'bg-[#F7F5EF]/80 text-[#414B47] border-[#D8C7A2]/85'
                }`}
              >
                اردو (Urdu)
              </button>
            </div>
          </div>

          {saveError && (
            <p className="text-xs text-[#9E2A2B] bg-[#9E2A2B]/5 border border-[#9E2A2B]/20 rounded-lg p-2.5">
              {saveError}
            </p>
          )}

          {saveNotice && (
            <p className="text-xs text-[#183F32] bg-[#EFE8D8]/70 rounded-lg p-2.5 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{saveNotice}</span>
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto h-10 px-5 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23] transition-colors disabled:opacity-60"
          >
            {saving
              ? lang === 'en'
                ? 'Saving…'
                : 'محفوظ ہو رہا ہے…'
              : lang === 'en'
                ? 'Save Customer Registration'
                : 'کسٹمر رجسٹریشن محفوظ کریں'}
          </button>
        </form>
      </section>

      {/* Email & Live SMS OTP Verification Controls */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#183F32]">
              <Mail className="w-4 h-4" />
              <h3 className="text-xs font-semibold">
                {lang === 'en' ? 'Email Verification' : 'ای میل تصدیق'}
              </h3>
            </div>
            <span
              className={`text-[11px] font-semibold ${
                customer.emailVerified ? 'text-[#1E6B47]' : 'text-[#8A611C]'
              }`}
            >
              {customer.emailVerified
                ? lang === 'en'
                  ? 'Verified'
                  : 'تصدیق شدہ'
                : lang === 'en'
                  ? 'Unverified'
                  : 'غیر تصدیق شدہ'}
            </span>
          </div>
          {!customer.emailVerified ? (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={emailBusy}
                  onClick={async () => {
                    setEmailBusy(true);
                    try {
                      setEmailNotice(await onResendVerificationEmail());
                    } finally {
                      setEmailBusy(false);
                    }
                  }}
                  className="h-9 rounded-lg bg-[#EFE8D8] text-[#183F32] text-xs font-semibold hover:bg-[#E6DFD1] disabled:opacity-60"
                >
                  {emailBusy
                    ? lang === 'en'
                      ? 'Sending…'
                      : 'بھیجا جا رہا ہے…'
                    : lang === 'en'
                      ? 'Resend Link'
                      : 'دوبارہ بھیجیں'}
                </button>
                <button
                  type="button"
                  disabled={emailBusy}
                  onClick={async () => {
                    setEmailBusy(true);
                    try {
                      const ok = await onCheckEmailVerification();
                      setEmailNotice(
                        ok
                          ? lang === 'en'
                            ? 'Email verified successfully!'
                            : 'ای میل کی تصدیق ہو گئی!'
                          : lang === 'en'
                            ? 'Not verified yet. Open the link in your Inbox or Spam/Junk folder, then tap Check Status again.'
                            : 'ابھی تصدیق نہیں ہوئی۔ اپنے ان باکس یا اسپام فولڈر میں لنک کھول کر دوبارہ چیک کریں۔',
                      );
                    } finally {
                      setEmailBusy(false);
                    }
                  }}
                  className="h-9 rounded-lg border border-[#D8C7A2] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8]/60 disabled:opacity-60"
                >
                  {lang === 'en' ? 'Check Status' : 'اسٹیٹس چیک'}
                </button>
              </div>
              {emailNotice && (
                <p className="text-[11px] text-[#414B47] leading-relaxed">{emailNotice}</p>
              )}
              <p className="text-[10px] text-[#65716B] leading-relaxed">
                {lang === 'en'
                  ? 'Note: Firebase emails come from noreply@organic-surface-k4flp.firebaseapp.com and may arrive in Spam or Junk.'
                  : 'نوٹ: فائربیس کی ای میل اسپام / جنک فولڈر میں جا سکتی ہے، وہاں ضرور چیک کریں۔'}
              </p>
            </div>
          ) : (
            <p className="text-xs text-[#414B47]">
              {lang === 'en'
                ? 'Your email address is verified through Firebase Authentication.'
                : 'آپ کا ای میل ایڈریس فائربیس کے ذریعے تصدیق شدہ ہے۔'}
            </p>
          )}
        </div>

        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#183F32]">
              <Smartphone className="w-4 h-4" />
              <h3 className="text-xs font-semibold">
                {lang === 'en' ? 'Mobile SMS OTP' : 'موبائل ایس ایم ایس او ٹی پی'}
              </h3>
            </div>
            <span
              className={`text-[11px] font-semibold ${
                customer.mobileVerified ? 'text-[#1E6B47]' : 'text-[#8A611C]'
              }`}
            >
              {customer.mobileVerified
                ? lang === 'en'
                  ? 'Verified'
                  : 'تصدیق شدہ'
                : lang === 'en'
                  ? 'Unverified'
                  : 'غیر تصدیق شدہ'}
            </span>
          </div>
          <div id="recaptcha-container" />
          {!customer.mobileVerified ? (
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={otpBusy || !e164Phone}
                onClick={handleRequestOtp}
                className="w-full h-9 rounded-lg border border-[#183F32] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8]/60 disabled:opacity-50"
              >
                {otpBusy
                  ? lang === 'en'
                    ? 'Sending…'
                    : 'بھیجا جا رہا ہے…'
                  : lang === 'en'
                    ? 'Send Live SMS OTP'
                    : 'لائیو ایس ایم ایس او ٹی پی بھیجیں'}
              </button>
              {otpSent && (
                <form onSubmit={handleConfirmOtp} className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    dir="ltr"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    className={`${FIELD_CLASS} flex-1 font-mono text-center tracking-widest`}
                  />
                  <button
                    type="submit"
                    disabled={otpBusy}
                    className="h-9 px-3 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold"
                  >
                    {lang === 'en' ? 'Verify' : 'تصدیق'}
                  </button>
                </form>
              )}
              {otpNotice && <p className="text-[11px] text-[#414B47] leading-relaxed">{otpNotice}</p>}
              <p className="text-[11px] text-[#65716B] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#183F32] shrink-0" />
                <span>
                  {lang === 'en'
                    ? 'No fake OTPs used; verified only via Firebase Phone Auth.'
                    : 'صرف حقیقی فائربیس ایس ایم ایس او ٹی پی استعمال ہوتا ہے۔'}
                </span>
              </p>
            </div>
          ) : (
            <p className="text-xs text-[#414B47]">
              {lang === 'en'
                ? 'Your international mobile number is verified via SMS OTP.'
                : 'آپ کا بین الاقوامی موبائل نمبر ایس ایم ایس او ٹی پی کے ذریعے تصدیق شدہ ہے۔'}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
