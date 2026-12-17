import Link from 'next/link';
import { AppIcon } from '@/components/AppIcon';

export default function PropertyNotFound() {
  return (
    <div className="max-w-lg mx-auto px-4 py-16 text-center">
      <div className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-8">
        <div className="w-14 h-14 rounded-2xl bg-brand-secondary-soft text-brand-secondary-text mx-auto flex items-center justify-center">
          <AppIcon name="search" size={26} />
        </div>
        <h1 className="mt-4 text-[24px] font-extrabold text-ink-primary">
          Unit Properti Tidak Ditemukan
        </h1>
        <p className="mt-2 text-[16px] text-ink-secondary leading-relaxed">
          Tautan properti yang Anda buka tidak valid atau unit sudah tidak tersedia di katalog kami.
        </p>
        <Link
          href="/"
          className="mt-6 min-h-[48px] px-6 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
        >
          <AppIcon name="arrow-left" size={20} />
          <span>Kembali ke Katalog</span>
        </Link>
      </div>
    </div>
  );
}
