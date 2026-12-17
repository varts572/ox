import Link from 'next/link';

export interface BrandLogoProps {
  compact?: boolean;
  variant?: 'light' | 'dark';
  brandName?: string;
  logoUrl?: string | null;
}

export function BrandLogo({
  compact = false,
  variant = 'dark',
  brandName = 'OXA NOBLE',
  logoUrl = null,
}: BrandLogoProps) {
  const isLight = variant === 'light';

  return (
    <Link
      href="/"
      aria-label={`${brandName} — Beranda`}
      className={`inline-flex items-center gap-2.5 min-h-[48px] px-1 rounded-full transition-opacity duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 ${
        isLight ? 'focus-visible:outline-white' : 'focus-visible:outline-brand-secondary'
      }`}
    >
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={brandName}
          className={`${compact ? 'h-8' : 'h-10'} w-auto max-w-[168px] object-contain`}
        />
      ) : (
        <span className="flex flex-col leading-none">
          <span
            className={`${
              compact ? 'text-[15px]' : 'text-[17px]'
            } font-extrabold tracking-[0.14em] uppercase ${
              isLight ? 'text-white' : 'text-brand-primary'
            }`}
          >
            {brandName}
          </span>
          <span
            className={`mt-1 text-[10px] font-semibold tracking-[0.22em] uppercase ${
              isLight ? 'text-[#E3C19C]' : 'text-brand-secondary-text'
            }`}
          >
            PIK 1 &amp; 2
          </span>
        </span>
      )}
    </Link>
  );
}
