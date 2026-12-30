import React, { useState } from 'react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  HelpCircle,
  MapPin,
  Plus,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  BookingRecord,
  CareService,
  CustomerProfile,
  GraveRecord,
  Language,
  ScreenRoute,
  UserSettings,
  VisitingSession,
} from '../types/app';
import { IMAGES } from '../data/catalog';
import {
  CanonicalServiceCategory,
  normalizeServiceCategory,
  SERVICE_CATEGORIES,
} from '../data/servicesCatalog';
import { formatCurrency, t } from '../data/i18n';
import { BookingStatusLabel, SafeImage, VerificationStatusLabel } from '../components/BrandEmblem';

interface HomeAndServicesProps {
  route: ScreenRoute;
  lang: Language;
  customer: CustomerProfile;
  graves: GraveRecord[];
  bookings: BookingRecord[];
  services: CareService[];
  sessions: VisitingSession[];
  settings: UserSettings;
  onNavigate: (route: ScreenRoute) => void;
}

export function HomeAndServicesScreens({
  route,
  lang,
  customer,
  graves,
  bookings,
  services,
  sessions,
  settings,
  onNavigate,
}: HomeAndServicesProps) {
  const [serviceFilter, setServiceFilter] = useState<'all' | CanonicalServiceCategory>('all');
  const isRtl = lang === 'ur';
  const Chevron = isRtl ? ChevronLeft : ChevronRight;

  // 9. HOME DASHBOARD
  if (route.name === 'home') {
    const verifiedCount = graves.filter((g) => g.verificationStatus === 'verified').length;
    const upcomingBookings = bookings.filter(
      (b) => b.status !== 'photos_uploaded' && b.status !== 'cancelled',
    );
    const completedBookings = bookings.filter((b) => b.status === 'photos_uploaded');
    const nextSession = sessions.find((s) => s.status === 'open') ?? sessions[0];
    const initials = customer.fullName
      .split(' ')
      .map((p) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();

    return (
      <div className="space-y-5 animate-gentle-reveal">
        {/* Compact Executive Welcome Header */}
        <section className="rounded-xl bg-[#183F32] text-[#F7F5EF] px-4 py-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {customer.photoURL ? (
                <img
                  src={customer.photoURL}
                  alt={customer.fullName}
                  className="w-9 h-9 rounded-full object-cover border border-[#D8C7A2]/40 shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-[#D8C7A2]/20 border border-[#D8C7A2]/40 flex items-center justify-center text-xs font-semibold text-[#F7F5EF] shrink-0">
                  {initials || 'GC'}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-[11px] text-[#D8C7A2] flex items-center gap-1.5">
                  <span>{t(lang, 'assalam')}</span>
                  <span aria-hidden="true">·</span>
                  <span>{customer.isDemo ? t(lang, 'demoNotice') : t(lang, 'liveCloud')}</span>
                </div>
                <h2 className="text-[15px] font-semibold tracking-tight text-[#F7F5EF] truncate">
                  {customer.fullName}
                </h2>
                <p className="text-[11px] text-[#F7F5EF]/75 truncate">
                  {lang === 'en'
                    ? `${graves.length} registered grave${graves.length === 1 ? '' : 's'} · ${verifiedCount} verified in Karachi`
                    : `${graves.length} رجسٹرڈ قبریں · ${verifiedCount} تصدیق شدہ`}
                </p>
              </div>
            </div>

            {(() => {
              const needsCustomerRegistration =
                !customer.isDemo &&
                customer.accountStatus !== 'approved' &&
                (!customer.emailVerified ||
                  !customer.mobileNumber?.trim() ||
                  !customer.whatsappNumber?.trim());
              return (
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
                  {needsCustomerRegistration && (
                    <button
                      type="button"
                      onClick={() => onNavigate({ name: 'customer_registration' })}
                      className="col-span-2 sm:col-span-1 h-9 px-3.5 rounded-lg bg-white text-[#183F32] text-xs font-semibold hover:bg-[#F7F5EF] transition-colors whitespace-nowrap flex items-center justify-center gap-1.5"
                    >
                      <UserCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>{lang === 'en' ? 'Customer Registration' : 'کسٹمر رجسٹریشن'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'visiting_sessions' })}
                    className="h-9 px-3.5 rounded-lg bg-[#D8C7A2] text-[#183F32] text-xs font-semibold hover:bg-[#E6D8B9] transition-colors whitespace-nowrap"
                  >
                    {t(lang, 'bookAService')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'grave_registration', initialStep: 1 })}
                    className="h-9 px-3.5 rounded-lg bg-white/10 border border-white/20 text-[#F7F5EF] text-xs font-semibold hover:bg-white/20 transition-colors whitespace-nowrap flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5 shrink-0" />
                    <span>{t(lang, 'addNewGrave')}</span>
                  </button>
                </div>
              );
            })()}
          </div>
        </section>

        {/* Account Approval Status Banner (live customers) */}
        {!customer.isDemo && (customer.accountStatus || 'pending') !== 'approved' ? (
          <section
            className={`rounded-xl border px-4 py-3 text-xs flex items-start gap-2.5 ${
              customer.accountStatus === 'rejected' || customer.accountStatus === 'suspended'
                ? 'border-rose-200 bg-rose-50 text-rose-900'
                : 'border-[#D8C7A2] bg-[#EFE8D8]/70 text-[#183F32]'
            }`}
          >
            <Clock className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold">
                {customer.accountStatus === 'rejected'
                  ? lang === 'en'
                    ? 'Account Registration Not Approved'
                    : 'اکاؤنٹ رجسٹریشن منظور نہیں ہوئی'
                  : customer.accountStatus === 'suspended'
                    ? lang === 'en'
                      ? 'Account Temporarily Suspended'
                      : 'اکاؤنٹ عارضی طور پر معطل ہے'
                    : customer.accountStatus === 'info_requested'
                      ? lang === 'en'
                        ? 'Additional Details Requested by Admin'
                        : 'ایڈمن نے مزید معلومات طلب کی ہیں'
                      : lang === 'en'
                        ? 'Account Pending Admin Approval'
                        : 'اکاؤنٹ ایڈمن کی منظوری کا منتظر ہے'}
              </p>
              <p className="leading-relaxed opacity-90">
                {customer.accountStatusNote
                  ? customer.accountStatusNote
                  : lang === 'en'
                    ? 'Your registration request has been submitted to Admin for review. Once approved, you will receive a message that your account is successfully approved and ready to make bookings.'
                    : 'آپ کی رجسٹریشن درخواست ایڈمن کو جائزے کے لیے بھیج دی گئی ہے۔ منظوری کے بعد آپ کو پیغام ملے گا اور آپ بکنگ کر سکیں گے۔'}
              </p>
            </div>
          </section>
        ) : !customer.isDemo && customer.accountStatus === 'approved' && bookings.length === 0 ? (
          <section className="rounded-xl border border-[#183F32]/25 bg-white px-4 py-3 text-xs flex items-start gap-2.5 text-[#183F32]">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold">
                {lang === 'en'
                  ? 'Account Successfully Approved'
                  : 'آپ کا اکاؤنٹ کامیابی سے منظور ہو گیا ہے'}
              </p>
              <p className="text-[#414B47]">
                {lang === 'en'
                  ? 'Your account has been successfully approved. Now you can make a booking.'
                  : 'آپ کا اکاؤنٹ کامیابی سے منظور ہو گیا ہے، اب آپ بکنگ کر سکتے ہیں۔'}
              </p>
            </div>
          </section>
        ) : null}

        {/* Summary Strip: Registered Graves + Next Visiting Session (2-col on mobile) */}
        <section className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'my_graves' })}
            className="text-start bg-white rounded-xl border border-[#E6DFD1] p-3.5 hover:border-[#183F32]/40 transition-colors flex items-start justify-between gap-2"
          >
            <div className="space-y-0.5 min-w-0">
              <p className="text-[11px] font-medium text-[#65716B] truncate">
                {t(lang, 'registeredGraves')}
              </p>
              <p className="text-lg font-bold text-[#183F32] tabular-nums">{graves.length}</p>
              <p className="text-[11px] text-[#414B47] truncate">
                {lang === 'en' ? `${verifiedCount} verified` : `${verifiedCount} تصدیق شدہ`}
              </p>
            </div>
            <Chevron className="w-4 h-4 text-[#183F32] shrink-0 mt-0.5" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ name: 'visiting_sessions' })}
            className="text-start bg-white rounded-xl border border-[#E6DFD1] p-3.5 hover:border-[#183F32]/40 transition-colors flex items-start justify-between gap-2"
          >
            <div className="space-y-0.5 min-w-0">
              <p className="text-[11px] font-medium text-[#65716B] truncate">
                {t(lang, 'upcomingSessions')}
              </p>
              <p className="text-[13px] font-semibold text-[#183F32] leading-snug">
                {nextSession
                  ? lang === 'en'
                    ? nextSession.displayDateEn
                    : nextSession.displayDateUr
                  : lang === 'en'
                    ? 'Awaiting Schedule'
                    : 'شیڈول کا انتظار'}
              </p>
              <p className="text-[11px] text-[#414B47] tabular-nums truncate">
                {nextSession
                  ? lang === 'en'
                    ? `${nextSession.city} · ${nextSession.slotsRemaining}/${nextSession.totalCapacity} open`
                    : `${nextSession.city} · ${nextSession.slotsRemaining} دستیاب`
                  : ''}
              </p>
            </div>
            <Calendar className="w-4 h-4 text-[#183F32] shrink-0 mt-0.5" />
          </button>
        </section>

        {/* Customer Registration Table Card (Direct Access on Main Page) */}
        <section className="bg-white rounded-xl border border-[#E6DFD1] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#EFE8D8] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <UserCheck className="w-4 h-4 text-[#183F32] shrink-0" />
              <h3 className="text-sm font-semibold tracking-tight text-[#183F32] truncate">
                {lang === 'en' ? 'Customer Registration Table' : 'کسٹمر رجسٹریشن ٹیبل'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'customer_registration' })}
              className="text-xs font-semibold text-[#183F32] hover:underline whitespace-nowrap shrink-0"
            >
              {lang === 'en' ? 'Edit / View Full Table' : 'مکمل ٹیبل دیکھیں'}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start border-collapse">
              <tbody className="divide-y divide-[#EFE8D8]">
                <tr>
                  <td className="py-2 px-4 text-[#65716B] w-2/5">
                    {lang === 'en' ? 'Full Name' : 'پورا نام'}
                  </td>
                  <td className="py-2 px-4 font-semibold text-[#1F2623]">{customer.fullName}</td>
                </tr>
                <tr>
                  <td className="py-2 px-4 text-[#65716B]">
                    {lang === 'en' ? 'Email' : 'ای میل'}
                  </td>
                  <td dir="ltr" className="py-2 px-4 font-semibold text-[#1F2623] text-start break-all">
                    {customer.email}{' '}
                    <span className={customer.emailVerified ? 'text-[#1E6B47]' : 'text-[#8A611C]'}>
                      ({customer.emailVerified ? (lang === 'en' ? 'Verified' : 'تصدیق شدہ') : (lang === 'en' ? 'Unverified' : 'غیر تصدیق شدہ')})
                    </span>
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-4 text-[#65716B]">
                    {lang === 'en' ? 'Phone Number' : 'فون نمبر'}
                  </td>
                  <td dir="ltr" className="py-2 px-4 font-semibold text-[#1F2623] tabular-nums text-start">
                    {customer.mobileNumber
                      ? `${customer.countryCode} ${customer.mobileNumber}`
                      : lang === 'en'
                        ? 'Not added yet'
                        : 'درج نہیں'}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-4 text-[#65716B]">
                    {lang === 'en' ? 'WhatsApp / Country' : 'واٹس ایپ / ملک'}
                  </td>
                  <td className="py-2 px-4 font-semibold text-[#1F2623]">
                    <span dir="ltr" className="tabular-nums">
                      {customer.whatsappNumber || '—'}
                    </span>
                    {customer.countryOfResidence ? ` · ${customer.countryOfResidence}` : ''}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Registered Graves Quick Preview */}
        {graves.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold tracking-tight text-[#183F32]">
                {t(lang, 'myGraves')}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'my_graves' })}
                className="text-xs font-semibold text-[#183F32] hover:underline"
              >
                {t(lang, 'viewAll')}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {graves.slice(0, 2).map((grave) => (
                <div
                  key={grave.id}
                  className="bg-white rounded-xl border border-[#E6DFD1] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span dir="ltr" className="text-[11px] font-mono text-[#65716B] tabular-nums">
                        {grave.graveCode}
                      </span>
                      <VerificationStatusLabel status={grave.verificationStatus} lang={lang} />
                    </div>
                    <h4 className="text-[14px] font-semibold text-[#1F2623]">
                      {grave.deceasedFullName}
                    </h4>
                    <p className="text-xs text-[#65716B] flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {grave.cemeteryName} · {grave.city}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2.5 border-t border-[#EFE8D8] text-xs">
                    <button
                      type="button"
                      onClick={() => onNavigate({ name: 'grave_details', graveId: grave.id })}
                      className="font-semibold text-[#183F32] hover:underline py-1"
                    >
                      {t(lang, 'viewDetails')}
                    </button>
                    {grave.verificationStatus === 'verified' ? (
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate({ name: 'visiting_sessions', preselectedGraveId: grave.id })
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#183F32] text-[#F7F5EF] font-semibold hover:bg-[#112D23] transition-colors"
                      >
                        {t(lang, 'bookMaintenance')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onNavigate({ name: 'verification_status', graveId: grave.id })}
                        className="font-medium text-[#8A611C] hover:underline"
                      >
                        {lang === 'en' ? 'Track Verification' : 'تصدیق کا اسٹیٹس'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Available Services Preview */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold tracking-tight text-[#183F32]">
              {t(lang, 'availableServices')}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'services' })}
              className="text-xs font-semibold text-[#183F32] hover:underline"
            >
              {t(lang, 'viewAll')}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {services.slice(0, 6).map((service) => (
              <button
                key={service.id}
                type="button"
                onClick={() => onNavigate({ name: 'service_details', serviceId: service.id })}
                className="text-start bg-white rounded-xl border border-[#E6DFD1] p-3.5 hover:border-[#183F32]/40 transition-colors flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-1">
                  <div className="text-[11px] text-[#65716B] tabular-nums flex items-center justify-between gap-2">
                    <span dir="ltr" className="font-semibold text-[#183F32]">
                      {formatCurrency(service.pricePkr, settings.currency)}
                    </span>
                    <span>{service.durationMinutes} min</span>
                  </div>
                  <h4 className="text-[14px] font-semibold text-[#1F2623]">
                    {lang === 'en' ? service.titleEn : service.titleUr}
                  </h4>
                  <p className="text-xs text-[#414B47] leading-relaxed line-clamp-2">
                    {lang === 'en' ? service.shortEn : service.shortUr}
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#183F32] inline-flex items-center gap-1">
                  <span>{t(lang, 'viewDetails')}</span>
                  <Chevron className="w-3.5 h-3.5" />
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Upcoming Bookings + Recent Before & After Photos */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Upcoming Bookings */}
          <div className="lg:col-span-6 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold tracking-tight text-[#183F32]">
                {t(lang, 'upcomingBookings')}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'my_bookings' })}
                className="text-xs font-semibold text-[#183F32] hover:underline"
              >
                {t(lang, 'viewAll')}
              </button>
            </div>
            {upcomingBookings.length === 0 ? (
              <div className="bg-white rounded-xl border border-[#E6DFD1] p-5 text-center space-y-2.5">
                <p className="text-xs text-[#414B47]">
                  {lang === 'en'
                    ? 'No upcoming maintenance visits scheduled yet.'
                    : 'ابھی کوئی آئندہ وزٹ شیڈول نہیں ہے۔'}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'visiting_sessions' })}
                  className="px-3.5 py-2 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold"
                >
                  {t(lang, 'bookAService')}
                </button>
              </div>
            ) : (
              upcomingBookings.slice(0, 2).map((b) => (
                <div
                  key={b.id}
                  className="bg-white rounded-xl border border-[#E6DFD1] p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span dir="ltr" className="text-[11px] font-mono text-[#65716B] tabular-nums">
                      {b.bookingRef}
                    </span>
                    <BookingStatusLabel status={b.status} lang={lang} />
                  </div>
                  <div>
                    <h4 className="text-[14px] font-semibold text-[#1F2623]">{b.deceasedName}</h4>
                    <p className="text-xs text-[#65716B] mt-0.5">
                      {b.cemeteryName} · {b.sessionDate} ({b.timeSlot})
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2.5 border-t border-[#EFE8D8]">
                    <span className="text-xs text-[#414B47] truncate">
                      {lang === 'en' ? 'Caretaker:' : 'نگہبان:'}{' '}
                      <strong className="font-semibold text-[#1F2623]">{b.assignedCaretakerName}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate({ name: 'booking_tracking', bookingId: b.id })}
                      className="text-xs font-semibold text-[#183F32] hover:underline shrink-0"
                    >
                      {t(lang, 'trackVisit')}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Recent Maintenance Updates & Before/After Photos */}
          <div className="lg:col-span-6 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold tracking-tight text-[#183F32]">
                {t(lang, 'recentPhotos')}
              </h3>
              {completedBookings[0] && (
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({ name: 'before_after_gallery', bookingId: completedBookings[0].id })
                  }
                  className="text-xs font-semibold text-[#183F32] hover:underline"
                >
                  {t(lang, 'viewGallery')}
                </button>
              )}
            </div>
            <div className="bg-white rounded-xl border border-[#E6DFD1] p-3.5 space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#EFE8D8]">
                    <SafeImage
                      src={IMAGES.beforeCare}
                      alt="Grave before maintenance"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <p className="text-[11px] font-medium text-[#65716B]">
                    {lang === 'en' ? 'Before Visit' : 'صفائی سے پہلے'}
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#EFE8D8]">
                    <SafeImage
                      src={IMAGES.afterCare}
                      alt="Grave after cleaning and flower placement"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <p className="text-[11px] font-semibold text-[#183F32]">
                    {lang === 'en' ? 'After Care & Flowers' : 'صفائی اور پھولوں کے بعد'}
                  </p>
                </div>
              </div>
              {completedBookings[0] && (
                <div className="flex items-center justify-between pt-2 border-t border-[#EFE8D8] text-xs gap-2">
                  <span className="text-[#414B47] truncate">
                    {completedBookings[0].deceasedName} · {completedBookings[0].sessionDate}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({ name: 'video_updates', bookingId: completedBookings[0].id })
                    }
                    className="font-semibold text-[#183F32] hover:underline shrink-0"
                  >
                    {t(lang, 'videoUpdates')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Support Shortcut */}
        <section className="bg-[#EFE8D8]/70 rounded-xl border border-[#D8C7A2]/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <HelpCircle className="w-4 h-4 text-[#183F32] shrink-0 mt-0.5" />
            <div>
              <h4 className="text-[13px] font-semibold text-[#183F32]">{t(lang, 'needHelp')}</h4>
              <p className="text-xs text-[#414B47] mt-0.5 leading-relaxed">
                {lang === 'en'
                  ? 'Our Karachi family support desk helps overseas relatives locate blocks, upload certificates, and arrange special visits.'
                  : 'ہماری کراچی سپورٹ ٹیم قبر کا بلاک تلاش کرنے، سرٹیفکیٹ اپ لوڈ کرنے اور خصوصی وزٹ میں آپ کی رہنمائی کرتی ہے۔'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'help_support' })}
            className="h-9 px-3.5 rounded-lg bg-white border border-[#D8C7A2] text-[#183F32] text-xs font-semibold hover:bg-[#F7F5EF] transition-colors whitespace-nowrap shrink-0"
          >
            {t(lang, 'contactSupport')}
          </button>
        </section>
      </div>
    );
  }

  // 10. SERVICES SCREEN
  if (route.name === 'services') {
    const filters: { id: 'all' | CanonicalServiceCategory; en: string; ur: string }[] = [
      { id: 'all', en: `All (${services.length})`, ur: `تمام (${services.length})` },
      ...SERVICE_CATEGORIES.map((cat) => ({
        id: cat.id,
        en: `${cat.code}. ${cat.shortEn}`,
        ur: cat.shortUr,
      })),
    ];

    const filtered =
      serviceFilter === 'all'
        ? services
        : services.filter((s) => normalizeServiceCategory(s.category) === serviceFilter);

    return (
      <div className="space-y-4 animate-gentle-reveal">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="space-y-1">
            <h2 className="text-[15px] font-semibold tracking-tight text-[#183F32]">
              {lang === 'en' ? 'Dignified Maintenance Services' : 'باوقار دیکھ بھال کی خدمات'}
            </h2>
            <p className="text-xs text-[#414B47] max-w-2xl leading-relaxed">
              {lang === 'en'
                ? 'Combine multiple services in one booking. Pricing is loaded dynamically and configurable from the future Admin Dashboard.'
                : 'ایک بکنگ میں متعدد خدمات شامل کریں۔ نرخ سرور سے لوڈ ہوتے ہیں اور مستقبل کے ایڈمن ڈیش بورڈ سے قابلِ تبدیلی ہیں۔'}
            </p>
          </div>
          <span className="text-[11px] font-medium text-[#65716B] shrink-0">
            {t(lang, 'samplePricingLabel')}
          </span>
        </div>

        {/* Interactive Filter Controls (scrollable single-row on mobile) */}
        <div className="overflow-x-auto pb-0.5">
          <div className="inline-flex items-center gap-1 p-1 bg-[#EFE8D8] rounded-xl">
            {filters.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setServiceFilter(f.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  serviceFilter === f.id
                    ? 'bg-white text-[#183F32] shadow-sm'
                    : 'text-[#414B47] hover:text-[#183F32]'
                }`}
              >
                {lang === 'en' ? f.en : f.ur}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((service) => {
            const isUnavailable = service.availabilityStatus === 'unavailable';
            const inclusions = lang === 'en' ? service.inclusionsEn : service.inclusionsUr;
            return (
              <div
                key={service.id}
                className={`bg-white rounded-xl border border-[#E6DFD1] overflow-hidden flex flex-col justify-between ${
                  isUnavailable ? 'opacity-75' : ''
                }`}
              >
                <div className="aspect-[16/9] bg-[#EFE8D8] relative">
                  <SafeImage
                    src={service.imageUrl || IMAGES.heroGarden}
                    alt={service.titleEn}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#65716B] tabular-nums">
                      <span dir="ltr" className="font-mono">
                        {service.serviceCode}
                      </span>
                      <span
                        className={`font-semibold ${
                          isUnavailable ? 'text-[#9E2A2B]' : 'text-[#183F32]'
                        }`}
                      >
                        {isUnavailable
                          ? t(lang, 'unavailableService')
                          : lang === 'en'
                            ? 'Available'
                            : 'دستیاب'}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-[14px] font-semibold text-[#1F2623]">
                        {lang === 'en' ? service.titleEn : service.titleUr}
                      </h3>
                      <span
                        dir="ltr"
                        className="text-xs font-semibold text-[#183F32] tabular-nums shrink-0"
                      >
                        {service.estimatedRangePkr || formatCurrency(service.pricePkr, settings.currency)}
                      </span>
                    </div>
                    <p className="text-xs text-[#414B47] leading-relaxed">
                      {lang === 'en' ? service.shortEn : service.shortUr}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#65716B] pt-1">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3" />
                        {service.durationMinutes} {lang === 'en' ? 'min' : 'منٹ'}
                      </span>
                      {service.additionalChargePkr > 0 && (
                        <span className="tabular-nums">
                          {lang === 'en' ? 'Service' : 'سروس'}:{' '}
                          {formatCurrency(service.pricePkr, settings.currency)} +{' '}
                          {formatCurrency(service.additionalChargePkr, settings.currency)}{' '}
                          {lang === 'en'
                            ? service.additionalChargeLabelEn || 'materials'
                            : service.additionalChargeLabelUr || 'سامان'}
                        </span>
                      )}
                    </div>
                    <ul className="space-y-1 pt-1.5 border-t border-[#F3EEE4]">
                      {inclusions.slice(0, 2).map((inc, idx) => (
                        <li key={idx} className="flex items-start gap-1.5 text-[11px] text-[#414B47]">
                          <Check className="w-3 h-3 text-[#183F32] shrink-0 mt-0.5" />
                          <span>{inc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex items-center gap-2 pt-2.5 border-t border-[#EFE8D8]">
                    <button
                      type="button"
                      onClick={() => onNavigate({ name: 'service_details', serviceId: service.id })}
                      className="flex-1 h-9 rounded-lg border border-[#D8C7A2] text-[#183F32] text-xs font-semibold hover:bg-[#EFE8D8]/60 transition-colors"
                    >
                      {t(lang, 'viewDetails')}
                    </button>
                    <button
                      type="button"
                      disabled={isUnavailable}
                      onClick={() =>
                        service.pricePkr === 0
                          ? onNavigate({ name: 'help_support' })
                          : onNavigate({ name: 'visiting_sessions', preselectedServiceId: service.id })
                      }
                      className="flex-1 h-9 rounded-lg bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {isUnavailable
                        ? t(lang, 'unavailableService')
                        : service.pricePkr === 0
                          ? lang === 'en'
                            ? 'Request Quote'
                            : 'کوٹیشن حاصل کریں'
                          : t(lang, 'bookAService')}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // 11. SERVICE DETAILS SCREEN
  if (route.name === 'service_details') {
    const service = services.find((s) => s.id === route.serviceId) ?? services[0];
    if (!service) return null;
    const inclusions = lang === 'en' ? service.inclusionsEn : service.inclusionsUr;
    const isUnavailable = service.availabilityStatus === 'unavailable';

    return (
      <div className="space-y-4 animate-gentle-reveal max-w-3xl">
        <div className="rounded-xl overflow-hidden aspect-[16/9] bg-[#EFE8D8] border border-[#E6DFD1]">
          <SafeImage
            src={service.imageUrl || IMAGES.heroGarden}
            alt={service.titleEn}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="bg-white rounded-xl border border-[#E6DFD1] p-4 sm:p-5 space-y-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#65716B] tabular-nums">
              <span dir="ltr" className="font-mono">
                {service.serviceCode}
              </span>
              <span aria-hidden="true">·</span>
              <span dir="ltr" className="font-semibold text-[#183F32]">
                {service.estimatedRangePkr || formatCurrency(service.pricePkr, settings.currency)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{service.durationMinutes} min</span>
              <span aria-hidden="true">·</span>
              <span>{t(lang, 'samplePricingLabel')}</span>
            </div>
            <h2 className="text-[15px] font-semibold tracking-tight text-[#183F32]">
              {lang === 'en' ? service.titleEn : service.titleUr}
            </h2>
            <p className="text-[13px] text-[#414B47] leading-relaxed">
              {lang === 'en' ? service.descriptionEn : service.descriptionUr}
            </p>
            {service.additionalChargePkr > 0 && (
              <p className="text-xs text-[#414B47] bg-[#F7F5EF] rounded-lg px-3 py-2">
                {lang === 'en' ? 'Additional logistics charge: ' : 'اضافی اخراجات: '}
                <strong className="text-[#183F32]">
                  {formatCurrency(service.additionalChargePkr, settings.currency)}
                </strong>{' '}
                (
                {lang === 'en'
                  ? service.additionalChargeLabelEn
                  : service.additionalChargeLabelUr}
                )
              </p>
            )}
          </div>

          <div className="pt-3 border-t border-[#EFE8D8] space-y-2.5">
            <h3 className="text-xs font-semibold text-[#1F2623]">
              {lang === 'en' ? 'Included Features' : 'اس سروس میں شامل خصوصیات'}
            </h3>
            <ul className="space-y-2">
              {inclusions.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs text-[#414B47]">
                  <Check className="w-3.5 h-3.5 text-[#183F32] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg bg-[#F7F5EF] p-3.5 flex items-start gap-2.5 text-xs text-[#414B47]">
            <ShieldCheck className="w-4 h-4 text-[#183F32] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              {lang === 'en'
                ? 'Performed exclusively on verified graves by vetted Karachi caretakers. Photographs and videos are stored privately for your family account.'
                : 'یہ خدمات صرف تصدیق شدہ قبروں پر کراچی کے مستند نگہبان انجام دیتے ہیں۔ تصاویر اور ویڈیوز صرف آپ کے اکاؤنٹ میں محفوظ رہتی ہیں۔'}
            </p>
          </div>

          <button
            type="button"
            disabled={isUnavailable}
            onClick={() =>
              service.pricePkr === 0
                ? onNavigate({ name: 'help_support' })
                : onNavigate({ name: 'visiting_sessions', preselectedServiceId: service.id })
            }
            className="w-full h-11 rounded-xl bg-[#183F32] text-[#F7F5EF] text-xs font-semibold hover:bg-[#112D23] transition-colors disabled:opacity-40"
          >
            {isUnavailable
              ? t(lang, 'unavailableService')
              : service.pricePkr === 0
                ? lang === 'en'
                  ? 'Request Custom Quotation'
                  : 'کسٹم کوٹیشن حاصل کریں'
                : lang === 'en'
                  ? 'Book This Service'
                  : 'یہ سروس بک کریں'}
          </button>
        </div>
      </div>
    );
  }

  return null;
}
