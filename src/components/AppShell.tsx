import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  CalendarCheck2,
  Globe,
  Home,
  MessageSquare,
  Sparkles,
  User,
} from 'lucide-react';
import { BottomTab, Language, ScreenRoute } from '../types/app';
import { t } from '../data/i18n';
import { BrandEmblem } from './BrandEmblem';

interface AppShellProps {
  lang: Language;
  activeTab: BottomTab;
  route: ScreenRoute;
  title: string;
  showBack: boolean;
  unreadNotifications: number;
  unreadChat: number;
  isDemo: boolean;
  onBack: () => void;
  onTabChange: (tab: BottomTab) => void;
  onOpenNotifications: () => void;
  onToggleLanguage: () => void;
  children: React.ReactNode;
}

export function AppShell({
  lang,
  activeTab,
  title,
  showBack,
  unreadNotifications,
  unreadChat,
  isDemo,
  onBack,
  onTabChange,
  onOpenNotifications,
  onToggleLanguage,
  children,
}: AppShellProps) {
  const isRtl = lang === 'ur';
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  const tabs: {
    id: BottomTab;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'home', label: t(lang, 'tabHome'), Icon: Home },
    { id: 'services', label: t(lang, 'tabServices'), Icon: Sparkles },
    { id: 'bookings', label: t(lang, 'tabBookings'), Icon: CalendarCheck2 },
    { id: 'chat', label: t(lang, 'tabChat'), Icon: MessageSquare, badge: unreadChat },
    { id: 'profile', label: t(lang, 'tabProfile'), Icon: User },
  ];

  return (
    <div className="min-h-screen bg-[#F7F5EF] text-[#414B47] flex flex-col lg:flex-row">
      {/* Desktop dignified customer navigation rail (exact same 5 approved tabs) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-[#183F32] text-[#F7F5EF] border-e border-[#112D23] justify-between p-5">
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => onTabChange('home')}
            className="flex items-center gap-2.5 text-start focus-visible:outline-2 focus-visible:outline-[#D8C7A2] rounded-xl"
          >
            <BrandEmblem size={38} inverted />
            <div>
              <div className="text-base font-semibold tracking-tight leading-none text-[#F7F5EF]">
                {t(lang, 'brand')}
              </div>
              <div className="text-[11px] text-[#D8C7A2] mt-1">
                {t(lang, 'cityLaunch')}
              </div>
            </div>
          </button>

          <nav className="space-y-1" aria-label="Main navigation">
            {tabs.map(({ id, label, Icon, badge }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onTabChange(id)}
                  className={`w-full min-h-[46px] px-4 rounded-xl flex items-center justify-between text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#F7F5EF] text-[#183F32]'
                      : 'text-[#F7F5EF]/80 hover:bg-white/10 hover:text-[#F7F5EF]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{label}</span>
                  </span>
                  {badge && badge > 0 ? (
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        active ? 'text-[#183F32]' : 'text-[#D8C7A2]'
                      }`}
                    >
                      {badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2.5 pt-6 border-t border-white/15">
          <button
            type="button"
            onClick={onToggleLanguage}
            className="w-full min-h-[42px] px-3.5 rounded-xl border border-white/20 text-xs font-medium text-[#F7F5EF] hover:bg-white/10 transition-colors flex items-center justify-between"
          >
            <span>{lang === 'en' ? 'Language' : 'زبان'}</span>
            <span className="text-[#D8C7A2] font-semibold">
              {lang === 'en' ? 'اردو' : 'English'}
            </span>
          </button>
          <p className="text-[11px] text-[#F7F5EF]/65 leading-relaxed">
            {isDemo
              ? lang === 'ur'
                ? 'آپ اس وقت ڈیمو موڈ میں ہیں۔ لائیو کلاؤڈ محفوظ کرنے کے لیے گوگل سے سائن ان کریں۔'
                : 'Viewing sample demo records. Sign in with Google to save live records.'
              : lang === 'ur'
                ? 'آپ کا اکاؤنٹ فائربیس کلاؤڈ سے محفوظ طریقے سے منسلک ہے۔'
                : 'Your private records are synced with Cloud Firestore.'}
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact 48px Sticky Top App Bar */}
        <header className="sticky top-0 z-30 h-12 bg-[#F7F5EF]/95 backdrop-blur-md border-b border-[#E6DFD1] px-4 lg:px-7 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            {showBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label={t(lang, 'back')}
                className="min-w-[40px] min-h-[40px] -ms-2 rounded-lg flex items-center justify-center text-[#183F32] hover:bg-[#EFE8D8]/70 transition-colors"
              >
                <BackIcon className="w-4 h-4" />
              </button>
            ) : (
              <div className="lg:hidden flex items-center shrink-0">
                <BrandEmblem size={30} />
              </div>
            )}
            <h1 className="text-sm sm:text-[15px] font-semibold tracking-tight text-[#1F2623] truncate">
              {title}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleLanguage}
              aria-label={lang === 'en' ? 'Switch language to Urdu' : 'Switch language to English'}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D8C7A2] bg-white px-2.5 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8]/70 transition-colors whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-[#183F32] shrink-0" />
              <span className={lang === 'en' ? 'text-[#183F32] font-bold' : 'text-[#65716B] font-medium'}>
                EN
              </span>
              <span className="text-[#D8C7A2]" aria-hidden="true">|</span>
              <span className={lang === 'ur' ? 'text-[#183F32] font-bold' : 'text-[#65716B] font-medium'}>
                اردو
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label={t(lang, 'notifications')}
              className="relative min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#183F32] hover:bg-[#EFE8D8]/70 transition-colors"
            >
              <Bell className="w-[18px] h-[18px]" />
              {unreadNotifications > 0 && (
                <span className="absolute top-1.5 end-1.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#183F32] text-[#F7F5EF] text-[9px] font-semibold flex items-center justify-center tabular-nums">
                  {unreadNotifications}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Scrollable Screen Workspace */}
        <main className="flex-1 w-full max-w-5xl mx-auto px-4 lg:px-7 pt-4 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Fixed 5-Tab Bottom Navigation Bar (Mobile & Tablet) */}
      <nav
        aria-label="Bottom Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E6DFD1] h-16 px-1"
      >
        <div className="grid grid-cols-5 h-full max-w-lg mx-auto">
          {tabs.map(({ id, label, Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={`relative flex flex-col items-center justify-center min-h-[44px] transition-colors ${
                  active ? 'text-[#183F32]' : 'text-[#65716B]'
                }`}
              >
                <span className="relative">
                  <Icon className={`w-5 h-5 ${active ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
                  {badge && badge > 0 ? (
                    <span className="absolute -top-1.5 -end-2.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#183F32] text-[#F7F5EF] text-[9px] font-semibold flex items-center justify-center tabular-nums">
                      {badge}
                    </span>
                  ) : null}
                </span>
                <span
                  className={`text-[10px] mt-1 whitespace-nowrap ${
                    active ? 'font-bold text-[#183F32]' : 'font-medium text-[#65716B]'
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
