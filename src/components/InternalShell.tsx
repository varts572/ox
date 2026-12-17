'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { AppIcon, type AppIconName } from '@/components/AppIcon';
import { BrandLogo } from '@/components/BrandLogo';
import type { SessionUser } from '@/lib/auth';
import type { SiteSettings } from '@/lib/settings';

export interface InternalShellProps {
  children: ReactNode;
  user: SessionUser;
  settings: SiteSettings;
  panel: 'admin' | 'agen';
}

interface SidebarNavItem {
  href: string;
  label: string;
  icon: AppIconName;
  exact?: boolean;
}

const ADMIN_NAV_ITEMS: SidebarNavItem[] = [
  { href: '/admin', label: 'Dashboard KPI', icon: 'dashboard', exact: true },
  { href: '/admin/analitik', label: 'Analitik & Pertumbuhan', icon: 'chart' },
  { href: '/admin/properti', label: 'Kelola Properti', icon: 'building' },
  { href: '/admin/crm', label: 'Kanban CRM', icon: 'kanban' },
  { href: '/admin/survei', label: 'Jadwal Survei', icon: 'calendar' },
  { href: '/admin/chat', label: 'Log Chatbot', icon: 'chat' },
  { href: '/admin/pengguna', label: 'Pengguna & Hotspot', icon: 'users' },
  { href: '/admin/pengaturan', label: 'Pengaturan Brand', icon: 'settings' },
];

const AGENT_NAV_ITEMS: SidebarNavItem[] = [
  { href: '/agen', label: 'Dashboard Agen', icon: 'dashboard', exact: true },
  { href: '/agen/crm', label: 'Kanban CRM Saya', icon: 'kanban' },
  { href: '/agen/survei', label: 'Jadwal Survei Saya', icon: 'calendar' },
];

export function InternalShell({
  children,
  user,
  settings,
  panel,
}: InternalShellProps) {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const navItems = panel === 'admin' ? ADMIN_NAV_ITEMS : AGENT_NAV_ITEMS;
  const panelTitle = panel === 'admin' ? 'Panel Admin' : 'Panel Agen';

  const isNavActive = (item: SidebarNavItem) => {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/masuk');
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  const renderNavLinks = (closeOnSelect: boolean) => (
    <nav aria-label={`Navigasi ${panelTitle}`} className="space-y-1.5">
      {navItems.map((item) => {
        const active = isNavActive(item);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            onClick={() => {
              if (closeOnSelect) setMobileMenuOpen(false);
            }}
            className={`min-h-[48px] px-4 rounded-xl text-[15px] font-semibold flex items-center gap-3 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
              active
                ? 'bg-brand-primary text-ink-inverse shadow-card'
                : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary'
            }`}
          >
            <AppIcon name={item.icon} size={20} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-[100dvh] bg-canvas text-ink-primary flex">
      {/* Desktop Sidebar Operasional (Desain 2 Tokens) */}
      <aside className="no-print hidden lg:flex lg:flex-col w-[276px] shrink-0 bg-surface border-r border-line-subtle sticky top-0 h-[100dvh]">
        <div className="px-5 py-5 border-b border-line-subtle">
          <BrandLogo
            variant="dark"
            brandName={settings.brand_name}
            logoUrl={settings.brand_logo_url || null}
          />
          <span className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-brand-secondary-soft text-brand-secondary-text text-[12px] font-bold uppercase tracking-[0.06em]">
            <AppIcon name="shield-check" size={14} />
            <span>{panelTitle}</span>
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-4">{renderNavLinks(false)}</div>

        <div className="p-4 border-t border-line-subtle space-y-2.5 bg-canvas/50">
          <div className="p-3 rounded-xl bg-surface border border-line-subtle">
            <p className="text-[12px] font-semibold text-ink-muted uppercase tracking-[0.06em]">
              {panel === 'admin' ? 'Administrator' : 'Agen Properti'}
            </p>
            <p className="text-[15px] font-bold text-ink-primary truncate mt-0.5">
              {user.name}
            </p>
            <p className="text-[12px] text-ink-muted truncate">{user.email}</p>
          </div>

          <Link
            href="/"
            className="w-full min-h-[44px] px-4 rounded-pill border border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
          >
            <AppIcon name="eye" size={18} />
            <span>Lihat Website Publik</span>
          </Link>

          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="w-full min-h-[44px] px-4 rounded-pill border border-line-strong bg-surface hover:border-[var(--danger-primary)] hover:text-[var(--danger-primary)] text-ink-secondary text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
          >
            <AppIcon name="logout" size={18} />
            <span>{loggingOut ? 'Keluar...' : 'Keluar Akun'}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Top Bar Internal */}
        <header className="no-print lg:hidden sticky top-0 z-30 bg-surface border-b border-line-subtle px-4 min-h-[64px] pt-[env(safe-area-inset-top)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi internal"
              className="min-w-[48px] min-h-[48px] rounded-xl border border-line-strong bg-surface text-ink-primary flex items-center justify-center shrink-0"
            >
              <AppIcon name="list" size={20} />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-brand-secondary-text leading-none">
                {panelTitle}
              </p>
              <p className="text-[16px] font-extrabold text-ink-primary truncate mt-0.5">
                {settings.brand_name}
              </p>
            </div>
          </div>

          <Link
            href="/"
            className="min-h-[44px] px-3.5 rounded-pill border border-line-strong bg-surface text-ink-primary text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0"
          >
            <AppIcon name="eye" size={16} />
            <span>Web Publik</span>
          </Link>
        </header>

        {/* Mobile Slide-Over Drawer */}
        {mobileMenuOpen ? (
          <div className="lg:hidden fixed inset-0 z-[70] flex">
            <button
              type="button"
              aria-label="Tutup menu navigasi"
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-[#171512]/55 backdrop-blur-[2px]"
            />
            <div className="relative z-10 w-[290px] max-w-[85vw] bg-surface h-full shadow-floating flex flex-col">
              <div className="px-4 py-4 border-b border-line-subtle flex items-center justify-between gap-2">
                <BrandLogo
                  compact
                  variant="dark"
                  brandName={settings.brand_name}
                  logoUrl={settings.brand_logo_url || null}
                />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Tutup menu"
                  className="min-w-[44px] min-h-[44px] rounded-full hover:bg-surface-subtle flex items-center justify-center"
                >
                  <AppIcon name="close" size={20} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4">
                {renderNavLinks(true)}
              </div>
              <div className="p-4 border-t border-line-subtle pb-[calc(16px+env(safe-area-inset-bottom))]">
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={handleLogout}
                  className="w-full min-h-[48px] px-4 rounded-pill border border-line-strong bg-surface text-ink-primary text-[15px] font-semibold inline-flex items-center justify-center gap-2"
                >
                  <AppIcon name="logout" size={18} />
                  <span>{loggingOut ? 'Keluar...' : 'Keluar Akun'}</span>
                </button>
              </div>
            </div>
          </div>
        ) : null}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 print:p-0 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
