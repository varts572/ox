'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppIcon, type AppIconName } from '@/components/AppIcon';
import { useCompare } from '@/components/CompareProvider';
import {
  EditorialSelect,
  type EditorialSelectOption,
} from '@/components/EditorialSelect';
import { EmptyState } from '@/components/EmptyState';
import { InteractiveMap } from '@/components/InteractiveMap';
import { StatusBadge } from '@/components/StatusBadge';
import { formatRupiahHuman } from '@/lib/format';
import type { MapHotspotItem } from '@/lib/map-config';
import {
  filtersToSearchParams,
  type CatalogProperty,
  type PropertyArea,
  type PropertyCategory,
  type PropertyFilterParams,
} from '@/lib/properties';

type SheetSnap = 'minim' | 'half' | 'full';

const CATEGORY_OPTIONS: EditorialSelectOption[] = [
  { value: 'all', label: 'Semua Kategori', description: '6 tipe properti PIK', icon: 'layers' },
  { value: 'Rumah', label: 'Rumah', icon: 'home' },
  { value: 'Apartemen', label: 'Apartemen', icon: 'building' },
  { value: 'Ruko', label: 'Ruko', icon: 'store' },
  { value: 'Gudang', label: 'Gudang', icon: 'warehouse' },
  { value: 'Rukan', label: 'Rukan', icon: 'briefcase' },
  { value: 'Kavling', label: 'Kavling', icon: 'land' },
];

const AREA_PILLS: Array<{ value: PropertyArea | 'all'; label: string }> = [
  { value: 'all', label: 'Semua PIK' },
  { value: 'PIK 1', label: 'PIK 1' },
  { value: 'PIK 2', label: 'PIK 2' },
];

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

function getCompactSpecLine(property: CatalogProperty): string {
  const parts: string[] = [];

  if (property.category === 'Rumah' || property.category === 'Apartemen') {
    if (property.bedrooms !== null) parts.push(`${property.bedrooms} KT`);
    if (property.bathrooms !== null) parts.push(`${property.bathrooms} KM`);
  } else if (property.category === 'Ruko' || property.category === 'Rukan') {
    if (property.floors !== null) parts.push(`${property.floors} Lantai`);
    if (property.bathrooms !== null) parts.push(`${property.bathrooms} KM`);
  }

  parts.push(`LT ${property.landArea} m²`);
  if (property.category !== 'Kavling' && property.buildingArea !== null) {
    parts.push(`LB ${property.buildingArea} m²`);
  }
  return parts.join(' • ');
}

export interface MapExplorerClientProps {
  initialProperties: CatalogProperty[];
  hotspots: MapHotspotItem[];
  initialFilters: PropertyFilterParams;
}

export function MapExplorerClient({
  initialProperties,
  hotspots,
  initialFilters,
}: MapExplorerClientProps) {
  const router = useRouter();
  const { count: compareCount } = useCompare();

  const [properties, setProperties] = useState<CatalogProperty[]>(initialProperties);
  const [filters, setFilters] = useState<PropertyFilterParams>(initialFilters);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(
    initialProperties[0]?.id ?? null,
  );
  const [hoveredPropertyId, setHoveredPropertyId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>('minim');

  const cardRefs = useRef<Map<string, HTMLElement>>(new Map());
  const abortRef = useRef<AbortController | null>(null);

  const registerCardRef = useCallback(
    (id: string) => (node: HTMLElement | null) => {
      if (node) {
        cardRefs.current.set(id, node);
      } else {
        cardRefs.current.delete(id);
      }
    },
    [],
  );

  // Scroll kartu ringkas ke tampilan saat pin peta diklik
  useEffect(() => {
    if (!selectedPropertyId) return;
    const node = cardRefs.current.get(selectedPropertyId);
    node?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [selectedPropertyId]);

  const fetchMapProperties = useCallback(
    async (nextFilters: PropertyFilterParams) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setFilters(nextFilters);
      setIsLoading(true);

      const qs = filtersToSearchParams({
        ...nextFilters,
        page: 1,
        limit: 24,
      }).toString();

      router.replace(qs ? `/peta?${qs}` : '/peta', { scroll: false });

      try {
        const res = await fetch(`/api/properties?limit=24${qs ? `&${qs}` : ''}`, {
          signal: controller.signal,
        });
        const payload = await res.json();
        if (res.ok && Array.isArray(payload.data)) {
          setProperties(payload.data);
          setSelectedPropertyId(payload.data[0]?.id ?? null);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setProperties([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [router],
  );

  const resetFilters = () => {
    const cleared: PropertyFilterParams = {
      facilities: [],
      sort: 'newest',
      page: 1,
      limit: 24,
    };
    void fetchMapProperties(cleared);
  };

  const catalogHref = useMemo(() => {
    const qs = filtersToSearchParams({
      ...filters,
      page: undefined,
      limit: undefined,
    }).toString();
    return qs ? `/?${qs}` : '/';
  }, [filters]);

  const renderCompactList = (isMobileSheet: boolean) => {
    if (isLoading) {
      return (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-[132px] rounded-[18px] bg-surface-subtle animate-pulse"
            />
          ))}
        </div>
      );
    }

    if (properties.length === 0) {
      return (
        <div className="py-6">
          <EmptyState
            icon="map"
            title="Tidak Ada Unit di Peta"
            description="Ubah filter kawasan atau kategori untuk menampilkan pin properti di PIK 1 & PIK 2."
            actionLabel="Reset Semua Filter"
            onAction={resetFilters}
          />
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {properties.map((prop) => {
          const active = selectedPropertyId === prop.id;
          const cover = prop.images[0] || '';
          return (
            <article
              key={prop.id}
              ref={isMobileSheet ? undefined : registerCardRef(prop.id)}
              onMouseEnter={() => setHoveredPropertyId(prop.id)}
              onMouseLeave={() => setHoveredPropertyId(null)}
              onClick={() => {
                setSelectedPropertyId(prop.id);
                if (isMobileSheet) {
                  setSheetSnap('minim');
                }
              }}
              className={`rounded-[18px] bg-surface border-[1.5px] p-3 transition-colors duration-150 cursor-pointer flex gap-3.5 ${
                active
                  ? 'border-brand-secondary bg-brand-secondary-soft/35 shadow-card-hover'
                  : 'border-line-subtle hover:border-brand-primary-border shadow-card'
              }`}
            >
              <div className="relative w-[108px] sm:w-[120px] shrink-0 aspect-[4/3] rounded-[14px] overflow-hidden bg-surface-subtle">
                {cover ? (
                  <Image
                    src={cover}
                    alt={prop.title}
                    fill
                    sizes="120px"
                    className="object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-ink-muted">
                    <AppIcon name={getCategoryIcon(prop.category)} size={24} />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 flex flex-col">
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={prop.status} className="text-[11px] px-2 py-1" />
                  <span className="text-[12px] font-bold text-brand-secondary-text">
                    {prop.area} • {prop.category}
                  </span>
                </div>

                {/* Judul (20px bold) WAJIB lebih besar dari Harga (17px semibold) */}
                <h3 className="mt-1.5 text-[20px] font-bold text-ink-primary leading-[1.28] line-clamp-2 min-w-0">
                  {prop.title}
                </h3>

                <p className="mt-1 text-[17px] font-semibold text-brand-secondary-text tabular-nums leading-[1.3]">
                  {formatRupiahHuman(prop.price)}
                </p>

                <p className="mt-1 text-[13px] font-medium text-ink-muted tabular-nums truncate">
                  {getCompactSpecLine(prop)}
                </p>

                <div className="mt-2.5 flex items-center gap-2">
                  <Link
                    href={`/properti/${prop.slug}`}
                    onClick={(event) => event.stopPropagation()}
                    className="min-h-[44px] px-4 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[14px] font-semibold inline-flex items-center gap-1.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
                  >
                    <span>Lihat Detail</span>
                    <AppIcon name="arrow-right" size={16} />
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    );
  };

  // Offset dinamis Mobile Bottom Sheet terhadap Slot A (Compare Bar) + Slot B (5-Tab Nav)
  const hasCompareSlotA = compareCount > 0;
  const mobileSheetBottomClass = hasCompareSlotA
    ? 'bottom-[calc(132px+env(safe-area-inset-bottom))]'
    : 'bottom-[calc(66px+env(safe-area-inset-bottom))]';

  const mobileSheetHeightClass =
    sheetSnap === 'full'
      ? 'h-[calc(100dvh-140px-env(safe-area-inset-top)-env(safe-area-inset-bottom))]'
      : sheetSnap === 'half'
        ? 'h-[46dvh]'
        : 'h-[82px]';

  // Atribusi & kontrol peta diposisikan aman bebas tabrakan dengan Bottom Sheet maupun tombol Tanya AI
  const mobileAttributionClass =
    sheetSnap === 'minim' ? 'bottom-[96px] lg:bottom-4' : 'bottom-4';
  const mobileControlsClass = 'top-[132px]';

  return (
    <div className="w-full">
      {/* =========================================================
          1. DESKTOP SPLIT-SCREEN (col-span-5 Daftar + col-span-7 Peta)
         ========================================================= */}
      <div className="hidden lg:block max-w-[1440px] mx-auto px-6 lg:px-8 pt-6 pb-6">
        {/* Toolbar Filter Ringkas Desktop */}
        <div className="mb-4 rounded-[20px] bg-surface border border-line-subtle shadow-card p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center p-1 rounded-pill bg-surface-subtle border border-line-subtle">
              {AREA_PILLS.map((pill) => {
                const active =
                  pill.value === 'all'
                    ? !filters.area
                    : filters.area === pill.value;
                return (
                  <button
                    key={pill.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      void fetchMapProperties({
                        ...filters,
                        area: pill.value === 'all' ? undefined : pill.value,
                      })
                    }
                    className={`min-h-[44px] px-4 rounded-pill text-[14px] font-semibold transition-colors duration-150 ${
                      active
                        ? 'bg-brand-primary text-ink-inverse'
                        : 'text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            <div className="w-[240px]">
              <EditorialSelect
                label="Kategori"
                value={filters.category ?? 'all'}
                icon="home"
                options={CATEGORY_OPTIONS}
                onChange={(val) =>
                  void fetchMapProperties({
                    ...filters,
                    category:
                      val === 'all' ? undefined : (val as PropertyCategory),
                  })
                }
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <p className="text-[15px] text-ink-secondary tabular-nums">
              <strong className="text-ink-primary">{properties.length}</strong> unit di peta
            </p>
            <Link
              href={catalogHref}
              className="min-h-[48px] px-4 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[15px] font-semibold inline-flex items-center gap-2 transition-colors duration-150"
            >
              <AppIcon name="list" size={18} />
              <span>Lihat Daftar Penuh</span>
            </Link>
          </div>
        </div>

        {/* Grid Split-Screen 5 / 7 */}
        <div className="grid grid-cols-12 gap-5 h-[calc(100dvh-204px)] min-h-[560px]">
          <section
            aria-label="Daftar Unit di Peta"
            className="col-span-5 h-full overflow-y-auto pr-1.5"
          >
            {renderCompactList(false)}
          </section>

          <section
            aria-label="Kanvas Peta Interaktif"
            className="col-span-7 h-full rounded-[24px] overflow-hidden border border-line-subtle shadow-card"
          >
            <InteractiveMap
              properties={properties}
              hotspots={hotspots}
              selectedPropertyId={selectedPropertyId}
              hoveredPropertyId={hoveredPropertyId}
              onSelectProperty={setSelectedPropertyId}
              onHoverProperty={setHoveredPropertyId}
              mode="explorer"
              showHotspotFilters
              attributionBottomClass="bottom-4"
              controlsBottomClass="top-[68px]"
            />
          </section>
        </div>
      </div>

      {/* =========================================================
          2. MOBILE PETA PENUH + BOTTOM SHEET 3 POSISI (Minim / Setengah / Penuh)
         ========================================================= */}
      <div className="lg:hidden relative w-full h-[calc(100dvh-60px-66px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] overflow-hidden">
        <InteractiveMap
          properties={properties}
          hotspots={hotspots}
          selectedPropertyId={selectedPropertyId}
          hoveredPropertyId={hoveredPropertyId}
          onSelectProperty={(id) => {
            setSelectedPropertyId(id);
            if (id && sheetSnap === 'full') {
              setSheetSnap('minim');
            }
          }}
          onHoverProperty={setHoveredPropertyId}
          mode="explorer"
          showHotspotFilters
          attributionBottomClass={mobileAttributionClass}
          controlsBottomClass={mobileControlsClass}
        />

        {/* Bottom Sheet 3 Posisi (Minim / Setengah / Penuh) */}
        <section
          aria-label="Daftar Properti Peta"
          className={`fixed inset-x-0 z-25 bg-surface rounded-t-[24px] border-t border-line-subtle shadow-floating flex flex-col transition-[height] duration-200 ${mobileSheetBottomClass} ${mobileSheetHeightClass}`}
        >
          {/* Handle & Header Aksi Eksplisit (Buka Daftar / Lihat Peta) */}
          <div className="px-4 pt-2.5 pb-3 border-b border-line-subtle shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-line-strong mx-auto mb-2.5" />

            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[16px] font-bold text-ink-primary tabular-nums truncate">
                  {properties.length} Unit di Peta
                </p>
                <p className="text-[12px] text-ink-muted truncate">
                  {filters.area || 'PIK 1 & PIK 2'}
                  {filters.category ? ` • ${filters.category}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {sheetSnap === 'minim' ? (
                  <button
                    type="button"
                    onClick={() => setSheetSnap('half')}
                    className="min-h-[48px] px-4 rounded-pill bg-brand-primary text-ink-inverse text-[14px] font-semibold inline-flex items-center gap-1.5"
                  >
                    <AppIcon name="list" size={18} />
                    <span>Buka Daftar</span>
                  </button>
                ) : (
                  <>
                    {sheetSnap === 'half' ? (
                      <button
                        type="button"
                        onClick={() => setSheetSnap('full')}
                        className="min-h-[48px] px-3.5 rounded-pill border-[1.5px] border-line-strong bg-surface text-ink-primary text-[13px] font-semibold inline-flex items-center gap-1"
                      >
                        <AppIcon name="layers" size={16} />
                        <span>Penuh</span>
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => setSheetSnap('minim')}
                      className="min-h-[48px] px-4 rounded-pill bg-brand-primary text-ink-inverse text-[14px] font-semibold inline-flex items-center gap-1.5"
                    >
                      <AppIcon name="map" size={18} />
                      <span>Lihat Peta</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Konten Daftar & Filter Cepat di Dalam Bottom Sheet */}
          {sheetSnap !== 'minim' ? (
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {AREA_PILLS.map((pill) => {
                  const active =
                    pill.value === 'all'
                      ? !filters.area
                      : filters.area === pill.value;
                  return (
                    <button
                      key={pill.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        void fetchMapProperties({
                          ...filters,
                          area: pill.value === 'all' ? undefined : pill.value,
                        })
                      }
                      className={`min-h-[44px] px-3.5 rounded-pill border text-[13px] font-semibold ${
                        active
                          ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                          : 'bg-surface border-line-subtle text-ink-primary'
                      }`}
                    >
                      {pill.label}
                    </button>
                  );
                })}
              </div>

              <EditorialSelect
                label="Kategori Properti"
                sheetTitle="Filter Kategori di Peta"
                value={filters.category ?? 'all'}
                icon="home"
                options={CATEGORY_OPTIONS}
                onChange={(val) =>
                  void fetchMapProperties({
                    ...filters,
                    category:
                      val === 'all' ? undefined : (val as PropertyCategory),
                  })
                }
              />

              {renderCompactList(true)}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
