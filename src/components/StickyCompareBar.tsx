'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AppIcon } from '@/components/AppIcon';
import { MAX_COMPARE_ITEMS, useCompare } from '@/components/CompareProvider';

export function StickyCompareBar() {
  const pathname = usePathname() || '/';
  const { count, clearCompare, hasCustomSlotA } = useCompare();
  const [slotAElement, setSlotAElement] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setSlotAElement(document.getElementById('mobile-dock-slot-a'));
  }, [pathname]);

  const isComparePage = pathname.startsWith('/bandingkan');
  if (count === 0 || isComparePage) {
    return null;
  }

  const mobileBar = (
    <div
      role="region"
      aria-label="Bar Perbandingan Properti"
      className="px-3.5 py-2 bg-brand-primary text-ink-inverse border-b border-white/10 flex items-center justify-between gap-2"
    >
      <span className="inline-flex items-center gap-2 text-[14px] font-semibold tabular-nums">
        <AppIcon name="scale" size={18} />
        <span>
          {count}/{MAX_COMPARE_ITEMS} Unit Dipilih
        </span>
      </span>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={clearCompare}
          className="min-h-[48px] px-3.5 rounded-pill border border-white/25 text-[13px] font-semibold text-white/90 hover:bg-white/10 inline-flex items-center gap-1 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <AppIcon name="close" size={16} />
          <span>Reset</span>
        </button>

        <Link
          href="/bandingkan"
          className="min-h-[48px] px-4 rounded-pill bg-brand-secondary hover:opacity-95 text-white text-[13px] font-bold inline-flex items-center gap-1.5 transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <span>Bandingkan</span>
          <AppIcon name="arrow-right" size={16} />
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Floating Compare Bar */}
      <aside
        aria-label="Bar Perbandingan Properti"
        className="hidden lg:flex fixed bottom-5 left-1/2 -translate-x-1/2 z-40 rounded-pill bg-brand-primary text-ink-inverse border border-white/15 shadow-floating px-5 py-2.5 items-center gap-4"
      >
        <span className="inline-flex items-center gap-2 text-[15px] font-semibold tabular-nums">
          <AppIcon name="scale" size={20} />
          <span>
            {count}/{MAX_COMPARE_ITEMS} Unit Dipilih
          </span>
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={clearCompare}
            className="min-h-[44px] px-4 rounded-pill border border-white/25 text-[14px] font-semibold text-white/90 hover:bg-white/10 inline-flex items-center gap-1.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <AppIcon name="close" size={16} />
            <span>Reset</span>
          </button>

          <Link
            href="/bandingkan"
            className="min-h-[44px] px-5 rounded-pill bg-brand-secondary hover:opacity-95 text-white text-[14px] font-bold inline-flex items-center gap-2 transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <span>Bandingkan Sekarang</span>
            <AppIcon name="arrow-right" size={18} />
          </Link>
        </div>
      </aside>

      {/* Mobile Slot A: Otomatis masuk ke dalam Unified Bottom Dock saat tidak ada Slot A khusus */}
      {!hasCustomSlotA && slotAElement
        ? createPortal(mobileBar, slotAElement)
        : null}
    </>
  );
}
