'use client';

import Image from 'next/image';
import Link from 'next/link';
import { AppIcon, type AppIconName } from '@/components/AppIcon';
import { useCompare } from '@/components/CompareProvider';
import { StatusBadge } from '@/components/StatusBadge';
import { formatRupiahHuman } from '@/lib/format';
import type { CatalogProperty } from '@/lib/properties';

export interface PropertyCardProps {
  property: CatalogProperty;
  isFavorited?: boolean;
  onToggleFavorite?: (propertyId: string) => void;
}

interface SpecItem {
  label: string;
  value: string;
  icon: AppIconName;
}

function getCategoryIcon(category: string): AppIconName {
  switch (category) {
    case 'Rumah':
      return 'home';
    case 'Apartemen':
      return 'building';
    case 'Ruko':
      return 'store';
    case 'Gudang':
      return 'warehouse';
    case 'Rukan':
      return 'briefcase';
    case 'Kavling':
      return 'land';
    default:
      return 'home';
  }
}

function extractFacilityValue(
  facilities: string[],
  prefixes: string[],
  fallback: string,
): string {
  for (const item of facilities) {
    const lower = item.toLowerCase();
    for (const prefix of prefixes) {
      if (lower.includes(prefix)) {
        const cleaned = item.replace(new RegExp(`^${prefix}\s*[:\-]?\s*`, 'i'), '').trim();
        return cleaned || item;
      }
    }
  }
  return fallback;
}

function getAdaptiveSpecs(property: CatalogProperty): SpecItem[] {
  const landValue = `${property.landArea.toLocaleString('id-ID')} m²`;
  const buildingValue = property.buildingArea
    ? `${property.buildingArea.toLocaleString('id-ID')} m²`
    : '—';

  // Aturan bisnis: Gudang menyembunyikan KT & KM
  if (property.category === 'Gudang') {
    const ceiling = extractFacilityValue(property.facilities, ['plafon'], 'Standar Tinggi');
    const access = extractFacilityValue(
      property.facilities,
      ['kontainer', 'akses kontainer', 'truk'],
      'Akses Truk',
    );
    return [
      { label: 'LT', value: landValue, icon: 'ruler' },
      { label: 'LB', value: buildingValue, icon: 'layers' },
      { label: 'Plafon', value: ceiling, icon: 'warehouse' },
      { label: 'Akses', value: access, icon: 'highway' },
    ];
  }

  // Aturan bisnis: Kavling menyembunyikan KT, KM, dan LB
  if (property.category === 'Kavling') {
    const dimension = extractFacilityValue(property.facilities, ['dimensi'], 'Proporsional');
    const facing = extractFacilityValue(property.facilities, ['hadap'], 'Utara / Timur');
    const shape = extractFacilityValue(property.facilities, ['bentuk'], 'Kotak Siap Bangun');
    return [
      { label: 'LT', value: landValue, icon: 'ruler' },
      { label: 'Dimensi', value: dimension, icon: 'land' },
      { label: 'Hadap', value: facing, icon: 'compass' },
      { label: 'Bentuk', value: shape, icon: 'layers' },
    ];
  }

  // Ruko & Rukan menampilkan Lantai, KM, LT, LB (tanpa KT)
  if (property.category === 'Ruko' || property.category === 'Rukan') {
    return [
      {
        label: 'Lantai',
        value: property.floors ? `${property.floors} Lantai` : '—',
        icon: 'layers',
      },
      {
        label: 'KM',
        value: property.bathrooms !== null ? `${property.bathrooms} KM` : '—',
        icon: 'bath',
      },
      { label: 'LT', value: landValue, icon: 'ruler' },
      { label: 'LB', value: buildingValue, icon: 'building' },
    ];
  }

  // Rumah & Apartemen menampilkan KT, KM, LT, LB
  return [
    {
      label: 'KT',
      value: property.bedrooms !== null ? `${property.bedrooms} KT` : '—',
      icon: 'bed',
    },
    {
      label: 'KM',
      value: property.bathrooms !== null ? `${property.bathrooms} KM` : '—',
      icon: 'bath',
    },
    { label: 'LT', value: landValue, icon: 'ruler' },
    { label: 'LB', value: buildingValue, icon: 'layers' },
  ];
}

export function PropertyCard({
  property,
  isFavorited = false,
  onToggleFavorite,
}: PropertyCardProps) {
  const { isSelected, toggleCompare } = useCompare();
  const compared = isSelected(property.id);
  const coverImage = property.images[0] || '';
  const specs = getAdaptiveSpecs(property);

  return (
    <article className="bg-surface rounded-[22px] border border-line-subtle shadow-card hover:shadow-card-hover transition-shadow duration-150 flex flex-col overflow-hidden">
      {/* 1. Media Area */}
      <div className="aspect-[16/10] relative overflow-hidden bg-surface-subtle">
        <Link
          href={`/properti/${property.slug}`}
          aria-label={`Lihat foto dan detail ${property.title}`}
          className="relative block w-full h-full focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-brand-secondary"
        >
          {coverImage ? (
            <Image
              src={coverImage}
              alt={property.title}
              fill
              sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 33vw"
              className="object-cover transition-transform duration-300 hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-ink-muted">
              <AppIcon name={getCategoryIcon(property.category)} size={32} />
              <span className="text-[13px] font-semibold">Foto segera hadir</span>
            </div>
          )}
        </Link>

        {/* Kiri Atas: Badge Status & Pill Area */}
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2 pointer-events-none">
          <StatusBadge status={property.status} />
          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-sm bg-[#1F1C18]/85 text-white backdrop-blur-sm text-[12px] font-bold leading-none">
            <AppIcon name="map-pin" size={14} />
            <span>{property.area}</span>
          </span>
        </div>

        {/* Kanan Atas: Tombol Favorit bulat 44x44px */}
        <button
          type="button"
          onClick={() => onToggleFavorite?.(property.id)}
          aria-pressed={isFavorited}
          aria-label={
            isFavorited
              ? `Hapus ${property.title} dari favorit`
              : `Simpan ${property.title} ke favorit`
          }
          className={`absolute top-3 right-3 w-11 h-11 rounded-full flex items-center justify-center shadow-card border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
            isFavorited
              ? 'bg-brand-primary text-[#E3C19C] border-brand-primary'
              : 'bg-surface/95 text-ink-primary border-line-subtle hover:border-brand-secondary hover:text-brand-secondary-text'
          }`}
        >
          <AppIcon name="heart" size={20} />
        </button>
      </div>

      {/* 2. Body Kartu */}
      <div className="p-4 sm:p-5 flex flex-col flex-1 min-w-0">
        {/* Baris Meta: Kategori + Cluster */}
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-brand-secondary-soft text-brand-secondary-text text-[12px] font-bold shrink-0">
            <AppIcon name={getCategoryIcon(property.category)} size={15} />
            <span>{property.category}</span>
          </span>
          <span className="text-[14px] font-medium text-ink-muted truncate min-w-0">
            {property.clusterName}
          </span>
        </div>

        {/* Judul Properti (h3) WAJIB lebih besar dari Harga */}
        <h3 className="mt-2.5 text-[20px] lg:text-[21px] font-bold text-ink-primary leading-[1.32] line-clamp-2 min-w-0">
          <Link
            href={`/properti/${property.slug}`}
            className="hover:text-brand-secondary-text transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary rounded"
          >
            {property.title}
          </Link>
        </h3>

        {/* Harga Properti: 17px mobile / 18px desktop, semibold, tabular-nums */}
        <p className="mt-1.5 text-[17px] lg:text-[18px] font-semibold text-brand-secondary-text tabular-nums leading-[1.3]">
          {formatRupiahHuman(property.price)}
        </p>

        {/* Kotak Spesifikasi Adaptif (datar bg-surface-subtle tanpa border / anti-card-in-card) */}
        <dl className="mt-3.5 p-3 rounded-xl bg-surface-subtle grid grid-cols-2 gap-x-3 gap-y-2 text-[14px]">
          {specs.map((spec) => (
            <div key={spec.label} className="flex items-center gap-2 min-w-0">
              <AppIcon
                name={spec.icon}
                size={18}
                className="text-brand-secondary-text"
              />
              <div className="min-w-0 truncate">
                <dt className="sr-only">{spec.label}</dt>
                <dd className="text-[14px] font-semibold text-ink-primary tabular-nums truncate">
                  <span className="text-ink-muted font-medium mr-1">
                    {spec.label}
                  </span>
                  {spec.value}
                </dd>
              </div>
            </div>
          ))}
        </dl>

        {/* 3. Footer Kartu (Tanpa Tombol WhatsApp) */}
        <div className="mt-auto pt-4 flex items-center gap-2.5">
          <Link
            href={`/properti/${property.slug}`}
            className="flex-1 min-h-[48px] pl-4 pr-2.5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover active:bg-brand-primary-active text-ink-inverse text-[15px] font-semibold inline-flex items-center justify-between gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
          >
            <span>Lihat Detail</span>
            <span className="w-8 h-8 rounded-full bg-white/14 flex items-center justify-center shrink-0">
              <AppIcon name="arrow-right" size={16} />
            </span>
          </Link>

          <button
            type="button"
            onClick={() => toggleCompare(property.id)}
            aria-pressed={compared}
            className={`min-h-[48px] px-4 rounded-pill border-[1.5px] text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
              compared
                ? 'bg-brand-primary-soft border-brand-primary text-brand-primary'
                : 'bg-surface border-line-strong text-ink-primary hover:border-brand-secondary hover:bg-brand-secondary-soft/40'
            }`}
          >
            <AppIcon name={compared ? 'check' : 'scale'} size={18} />
            <span>{compared ? 'Dipilih' : 'Bandingkan'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
