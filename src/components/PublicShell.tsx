'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { AppIcon, type AppIconName } from '@/components/AppIcon';
import { BrandLogo } from '@/components/BrandLogo';
import { useCompare } from '@/components/CompareProvider';
import { FloatingChatbot } from '@/components/FloatingChatbot';
import { StickyCompareBar } from '@/components/StickyCompareBar';
import type { SessionUser } from '@/lib/auth';
import { buildWhatsAppUrl } from '@/lib/format';
import type { SiteSettings } from '@/lib/settings';
import { trackEvent } from '@/lib/track';

export interface PublicShellProps {
  children: ReactNode;
  settings: SiteSettings;
  user: SessionUser | null;
}

interface NavItem {
  href: string;
  label: string;
  mobileLabel: string;
  icon: AppIconName;
  match: (pathname: string) => boolean;
}

const DESKTOP_NAV_ITEMS: NavItem[] = [
  {
    href: '/',
    label: 'Katalog',
    mobileLabel: 'Katalog',
    icon: 'home',
    match: (p) => p === '/' || p.startsWith('/properti'),
  },
  {
    href: '/peta',
    label: 'Peta Lokasi',
    mobileLabel: 'Peta',
    icon: 'map',
    match: (p) => p.startsWith('/peta'),
  },
  {
    href: '/pencarian-pintar',
    label: 'Pencarian Pintar',
    mobileLabel: 'Cari Pintar',
    icon: 'sparkles',
    match: (p) => p.startsWith('/pencarian-pintar'),
  },
  {
    href: '/bandingkan',
    label: 'Bandingkan',
    mobileLabel: 'Bandingkan',
    icon: 'scale',
    match: (p) => p.startsWith('/bandingkan'),
  },
];

export function PublicShell({ children, settings, user }: PublicShellProps) {
  const pathname = usePathname() || '/';
  const {
    count: compareCount,
    notice,
    dismissNotice,
    hasCustomSlotA,
  } = useCompare();

  const isHome = pathname === '/';
  const isMapPage = pathname.startsWith('/peta');
  const isComparePage = pathname.startsWith('/bandingkan');

  const adminWaUrl = buildWhatsAppUrl(
    settings.admin_wa_number,
    `Halo Admin ${settings.brand_name}, saya ingin bertanya mengenai informasi properti PIK 1 & PIK 2.`,
  );

  const showCompareBar = compareCount > 0 && !isComparePage;
  const hasAnyMobileSlotA = hasCustomSlotA || showCompareBar;

  const accountHref = user
    ? user.role === 'admin'
      ? '/admin'
      : user.role === 'agen'
        ? '/agen'
        : '/akun'
    : '/masuk';

  const accountLabel = user
    ? user.role === 'admin'
      ? 'Panel Admin'
      : user.role === 'agen'
        ? 'Panel Agen'
        : user.name.split(' ')[0] || 'Akun'
    : 'Masuk';

  const mobileTabs: Array<{
    href: string;
    label: string;
    icon: AppIconName;
    active: boolean;
    badge?: number;
  }> = [
    {
      href: '/',
      label: 'Katalog',
      icon: 'home',
      active: pathname === '/' || pathname.startsWith('/properti'),
    },
    {
      href: '/peta',
      label: 'Peta',
      icon: 'map',
      active: isMapPage,
    },
    {
      href: '/bandingkan',
      label: 'Bandingkan',
      icon: 'scale',
      active: isComparePage,
      badge: compareCount > 0 ? compareCount : undefined,
    },
    {
      href: '/favorit',
      label: 'Favorit',
      icon: 'heart',
      active: pathname.startsWith('/favorit'),
    },
    {
      href: accountHref,
      label: 'Akun',
      icon: 'user',
      active:
        pathname.startsWith('/akun') ||
        pathname.startsWith('/masuk') ||
        pathname.startsWith('/daftar') ||
        pathname.startsWith('/survei-saya'),
    },
  ];

  // Offset dinamis tombol Tanya AI: naik otomatis saat Sticky Compare Bar (Desktop) / Slot A (Mobile) aktif
  const mobileChatbotBottom = isMapPage
    ? 'bottom-[144px]'
    : hasAnyMobileSlotA
      ? 'bottom-[148px]'
      : 'bottom-[80px]';
  const desktopChatbotBottom = showCompareBar
    ? 'lg:bottom-[92px]'
    : 'lg:bottom-6';
  const chatbotBottomClass = `${mobileChatbotBottom} ${desktopChatbotBottom}`;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-canvas text-ink-primary">
      {/* 1. DESKTOP TOP NAVBAR */}
      <header className="hidden lg:block sticky top-4 z-40 px-6 lg:px-8 pointer-events-none">
        <div
          className={`max-w-[1380px] mx-auto h-[72px] px-5 rounded-pill pointer-events-auto flex items-center justify-between gap-4 border transition-colors duration-150 ${
            isHome
              ? 'glass-nav-pill text-white border-white/15 shadow-floating'
              : 'bg-surface/95 backdrop-blur-md text-ink-primary border-line-subtle shadow-card'
          }`}
        >
          <BrandLogo
            variant={isHome ? 'light' : 'dark'}
            brandName={settings.brand_name}
            logoUrl={settings.brand_logo_url || null}
          />

          <nav aria-label="Navigasi Utama" className="flex items-center gap-1.5">
            {DESKTOP_NAV_ITEMS.map((item) => {
              const active = item.match(pathname);
              const isCompare = item.href === '/bandingkan';
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`min-h-[48px] px-4 rounded-pill text-[15px] font-semibold inline-flex items-center gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 ${
                    isHome
                      ? active
                        ? 'bg-white/16 text-white focus-visible:outline-white'
                        : 'text-white/85 hover:bg-white/10 hover:text-white focus-visible:outline-white'
                      : active
                        ? 'bg-brand-primary-soft text-brand-primary focus-visible:outline-brand-secondary'
                        : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-brand-secondary'
                  }`}
                >
                  <AppIcon name={item.icon} size={20} />
                  <span>{item.label}</span>
                  {isCompare && compareCount > 0 ? (
                    <span
                      className={`ml-0.5 min-w-[22px] h-[22px] px-1.5 rounded-full text-[12px] font-bold tabular-nums inline-flex items-center justify-center ${
                        isHome
                          ? 'bg-brand-secondary text-white'
                          : 'bg-brand-primary text-ink-inverse'
                      }`}
                    >
                      {compareCount}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/favorit"
              aria-current={pathname.startsWith('/favorit') ? 'page' : undefined}
              className={`min-h-[48px] px-4 rounded-pill text-[15px] font-semibold inline-flex items-center gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 ${
                isHome
                  ? 'text-white/90 hover:bg-white/10 focus-visible:outline-white'
                  : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-brand-secondary'
              }`}
            >
              <AppIcon name="heart" size={20} />
              <span>Favorit</span>
            </Link>

            <a
              href={adminWaUrl}
              target="_blank"
              onClick={() => trackEvent({ eventType: 'wa_admin_click', path: pathname })}
              rel="noopener noreferrer"
              className="min-h-[48px] px-4 rounded-pill bg-wa hover:bg-wa-hover text-ink-inverse text-[15px] font-semibold inline-flex items-center gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wa"
            >
              <AppIcon name="whatsapp" size={20} />
              <span>WA Admin</span>
            </a>

            <Link
              href={accountHref}
              className={`min-h-[48px] px-4 rounded-pill text-[15px] font-semibold inline-flex items-center gap-2 border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 ${
                isHome
                  ? 'border-white/25 bg-white/10 text-white hover:bg-white/18 focus-visible:outline-white'
                  : 'border-line-strong bg-surface text-ink-primary hover:border-brand-secondary focus-visible:outline-brand-secondary'
              }`}
            >
              <AppIcon name="user" size={20} />
              <span>{accountLabel}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* 2. MOBILE TOP BAR */}
      <header className="lg:hidden sticky top-0 z-30 bg-surface/95 backdrop-blur-md border-b border-line-subtle pt-[env(safe-area-inset-top)]">
        <div className="min-h-[60px] px-3.5 flex items-center justify-between gap-2">
          <BrandLogo
            compact
            variant="dark"
            brandName={settings.brand_name}
            logoUrl={settings.brand_logo_url || null}
          />

          <a
            href={adminWaUrl}
            target="_blank"
            onClick={() => trackEvent({ eventType: 'wa_admin_click', path: pathname })}
            rel="noopener noreferrer"
            className="min-h-[48px] px-3.5 rounded-pill bg-wa hover:bg-wa-hover text-ink-inverse text-[14px] font-semibold inline-flex items-center gap-1.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wa"
          >
            <AppIcon name="whatsapp" size={18} />
            <span>WA Admin</span>
          </a>
        </div>
      </header>

      {/* Notifikasi batas maksimal 3 unit bandingkan */}
      {notice ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[76px] lg:top-[100px] left-1/2 -translate-x-1/2 z-50 w-[calc(100%-28px)] max-w-md rounded-2xl bg-brand-primary text-ink-inverse px-4 py-3 shadow-floating flex items-center justify-between gap-3"
        >
          <span className="flex items-center gap-2.5 text-[14px] font-medium">
            <AppIcon name="alert-circle" size={20} />
            <span>{notice}</span>
          </span>
          <button
            type="button"
            onClick={dismissNotice}
            aria-label="Tutup pemberitahuan"
            className="min-h-[40px] min-w-[40px] rounded-full hover:bg-white/10 inline-flex items-center justify-center"
          >
            <AppIcon name="close" size={18} />
          </button>
        </div>
      ) : null}

      {/* 3. KONTEN HALAMAN UTAMA (Tanpa Sidebar Publik) */}
      <main
        className={`flex-1 ${
          isMapPage
            ? ''
            : hasAnyMobileSlotA
              ? 'pb-10 lg:pb-12'
              : 'pb-10 lg:pb-12'
        }`}
      >
        {children}
      </main>

      {/* Footer Editorial Publik (Disembunyikan di /peta agar kanvas peta tetap penuh) */}
      {!isMapPage ? (
        <footer
          className={`border-t border-line-subtle bg-surface/85 ${
            hasAnyMobileSlotA
              ? 'pb-[calc(148px+env(safe-area-inset-bottom))] lg:pb-10'
              : 'pb-[calc(86px+env(safe-area-inset-bottom))] lg:pb-10'
          }`}
        >
          <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <BrandLogo
                compact
                variant="dark"
                brandName={settings.brand_name}
                logoUrl={settings.brand_logo_url || null}
              />
              <p className="text-[14px] text-ink-muted max-w-md">
                Kurasi properti terpilih kawasan PIK 1 &amp; PIK 2 Jakarta Utara dengan informasi transparan dan pendampingan survei resmi.
              </p>
            </div>

            <nav
              aria-label="Tautan Kawasan dan Legal"
              className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px] font-semibold text-ink-secondary"
            >
              <Link
                href="/kawasan"
                className="min-h-[44px] inline-flex items-center hover:text-brand-secondary-text transition-colors duration-150"
              >
                Direktori Kawasan PIK 1 &amp; 2
              </Link>
              <Link
                href="/pencarian-pintar"
                className="min-h-[44px] inline-flex items-center hover:text-brand-secondary-text transition-colors duration-150"
              >
                Pencarian Pintar
              </Link>
              <Link
                href="/kebijakan-privasi"
                className="min-h-[44px] inline-flex items-center hover:text-brand-secondary-text transition-colors duration-150"
              >
                Kebijakan Privasi
              </Link>
              <Link
                href="/syarat-ketentuan"
                className="min-h-[44px] inline-flex items-center hover:text-brand-secondary-text transition-colors duration-150"
              >
                Syarat &amp; Ketentuan
              </Link>
            </nav>
          </div>
        </footer>
      ) : null}

      {/* 4. STICKY COMPARE BAR (Desktop Floating + Mobile Portal ke Slot A Dock) */}
      <StickyCompareBar />

      {/* 5. FLOATING CHATBOT AI (Offset Dinamis Anti-Overlap) */}
      <Suspense fallback={null}>
        <FloatingChatbot settings={settings} bottomClass={chatbotBottomClass} />
      </Suspense>

      {/* 6. MOBILE UNIFIED BOTTOM DOCK (Slot A Kontekstual + Slot B 5-Tab) */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-surface/98 backdrop-blur-md border-t border-line-subtle shadow-sticky pb-[env(safe-area-inset-bottom)]">
        {/* Slot A: Target portal StickyCompareBar atau bar kontekstual detail unit */}
        <div id="mobile-dock-slot-a" />

        {/* Slot B: Fixed 5-Tab Bottom Navigation */}
        <nav
          aria-label="Navigasi Bawah"
          className="h-[66px] grid grid-cols-5 items-stretch"
        >
          {mobileTabs.map((tab) => (
            <Link
              key={tab.label}
              href={tab.href}
              aria-current={tab.active ? 'page' : undefined}
              className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 text-[12px] font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-brand-secondary ${
                tab.active
                  ? 'text-brand-primary'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              <span
                className={`relative w-9 h-7 rounded-full flex items-center justify-center ${
                  tab.active ? 'bg-brand-primary-soft' : ''
                }`}
              >
                <AppIcon name={tab.icon} size={20} />
                {tab.badge ? (
                  <span className="absolute -top-1 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-brand-secondary text-white text-[11px] font-bold tabular-nums flex items-center justify-center">
                    {tab.badge}
                  </span>
                ) : null}
              </span>
              <span className="leading-none">{tab.label}</span>
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
