'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppIcon, type AppIconName } from '@/components/AppIcon';
import {
  EditorialSelect,
  type EditorialSelectOption,
} from '@/components/EditorialSelect';
import { EmptyState } from '@/components/EmptyState';
import { PropertyCard } from '@/components/PropertyCard';
import { PropertyCardSkeleton } from '@/components/PropertyCardSkeleton';
import { trackEvent } from '@/lib/track';
import {
  FACILITY_FILTER_OPTIONS,
  filtersToSearchParams,
  type CatalogProperty,
  type PropertyArea,
  type PropertyCategory,
  type PropertyFilterParams,
  type PropertyQueryResult,
  type PropertySort,
} from '@/lib/properties';

const HERO_IMAGE_URL =
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1800&q=85';

const FAVORITES_STORAGE_KEY = 'oxnb_favorite_ids';
const SAVED_FILTERS_STORAGE_KEY = 'oxnb_saved_filters';

const AREA_OPTIONS: EditorialSelectOption[] = [
  {
    value: 'all',
    label: 'Semua Kawasan PIK',
    description: 'Mencakup koridor PIK 1 & PIK 2',
    icon: 'compass',
  },
  {
    value: 'PIK 1',
    label: 'PIK 1',
    description: 'Bukit Golf, Gold Coast, Cordoba, Long Beach',
    icon: 'map-pin',
  },
  {
    value: 'PIK 2',
    label: 'PIK 2',
    description: 'Pasir Putih, La Riviera, CBD The Bund, Bizpark',
    icon: 'map-pin',
  },
];

const CATEGORY_OPTIONS: EditorialSelectOption[] = [
  {
    value: 'all',
    label: 'Semua Kategori',
    description: '6 tipe properti pilihan',
    icon: 'layers',
  },
  { value: 'Rumah', label: 'Rumah', description: 'Hunian tapak keluarga', icon: 'home' },
  {
    value: 'Apartemen',
    label: 'Apartemen',
    description: 'Hunian vertikal & fasilitas lengkap',
    icon: 'building',
  },
  { value: 'Ruko', label: 'Ruko', description: 'Komersial boulevard & kanal', icon: 'store' },
  {
    value: 'Gudang',
    label: 'Gudang',
    description: 'Logistik & akses kontainer',
    icon: 'warehouse',
  },
  {
    value: 'Rukan',
    label: 'Rukan',
    description: 'Rumah kantor representatif',
    icon: 'briefcase',
  },
  { value: 'Kavling', label: 'Kavling', description: 'Tanah siap bangun', icon: 'land' },
];

const PRICE_RANGE_OPTIONS: EditorialSelectOption[] = [
  { value: 'all', label: 'Semua Rentang Harga', description: 'Tanpa batas harga', icon: 'sliders' },
  {
    value: '0-3000000000',
    label: 'Di bawah Rp 3 Miliar',
    description: 'Apartemen & unit kompak',
    icon: 'sliders',
  },
  {
    value: '3000000000-7000000000',
    label: 'Rp 3 – 7 Miliar',
    description: 'Rumah cluster, ruko & rukan',
    icon: 'sliders',
  },
  {
    value: '7000000000-12000000000',
    label: 'Rp 7 – 12 Miliar',
    description: 'Unit boulevard, gudang & rumah besar',
    icon: 'sliders',
  },
  {
    value: '12000000000-0',
    label: 'Di atas Rp 12 Miliar',
    description: 'Hunian premium & kavling hook',
    icon: 'award',
  },
];

const SORT_OPTIONS: EditorialSelectOption[] = [
  { value: 'newest', label: 'Terbaru', description: 'Listing paling baru masuk', icon: 'clock' },
  {
    value: 'price_asc',
    label: 'Harga Terendah',
    description: 'Urutkan dari nominal termurah',
    icon: 'sort',
  },
  {
    value: 'price_desc',
    label: 'Harga Tertinggi',
    description: 'Urutkan dari properti flagship',
    icon: 'sort',
  },
];

const CONDITION_OPTIONS: EditorialSelectOption[] = [
  { value: 'all', label: 'Semua Kondisi', description: 'Baru maupun siap huni', icon: 'check-circle' },
  { value: 'Baru', label: 'Unit Baru', description: 'Serah terima baru / gress', icon: 'sparkles' },
  { value: 'Siap Huni', label: 'Siap Huni', description: 'Terawat dan langsung pakai', icon: 'home' },
  {
    value: 'Full Furnished',
    label: 'Full Furnished',
    description: 'Lengkap dengan perabot interior',
    icon: 'award',
  },
  {
    value: 'Semi Furnished',
    label: 'Semi Furnished',
    description: 'Dilengkapi perabot esensial',
    icon: 'layers',
  },
  {
    value: 'Tanah Matang',
    label: 'Tanah Matang',
    description: 'Kavling siap bangun',
    icon: 'land',
  },
];

const QUICK_CATEGORIES: Array<{
  value: PropertyCategory | 'all';
  label: string;
  icon: AppIconName;
}> = [
  { value: 'all', label: 'Semua Unit', icon: 'layers' },
  { value: 'Rumah', label: 'Rumah', icon: 'home' },
  { value: 'Apartemen', label: 'Apartemen', icon: 'building' },
  { value: 'Ruko', label: 'Ruko', icon: 'store' },
  { value: 'Gudang', label: 'Gudang', icon: 'warehouse' },
  { value: 'Rukan', label: 'Rukan', icon: 'briefcase' },
  { value: 'Kavling', label: 'Kavling', icon: 'land' },
];

function pricePresetFromFilters(minPrice?: number, maxPrice?: number): string {
  if (!minPrice && !maxPrice) return 'all';
  if (!minPrice && maxPrice === 3_000_000_000) return '0-3000000000';
  if (minPrice === 3_000_000_000 && maxPrice === 7_000_000_000) {
    return '3000000000-7000000000';
  }
  if (minPrice === 7_000_000_000 && maxPrice === 12_000_000_000) {
    return '7000000000-12000000000';
  }
  if (minPrice === 12_000_000_000 && !maxPrice) return '12000000000-0';
  return 'all';
}

function parsePricePreset(preset: string): {
  minPrice?: number;
  maxPrice?: number;
} {
  if (preset === 'all') return {};
  const [minStr, maxStr] = preset.split('-');
  const minVal = Number(minStr);
  const maxVal = Number(maxStr);
  return {
    minPrice: minVal > 0 ? minVal : undefined,
    maxPrice: maxVal > 0 ? maxVal : undefined,
  };
}

function parseOptionalIntInput(raw: string): number | undefined {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return undefined;
  const num = Number(digits);
  return Number.isFinite(num) && num > 0 ? num : undefined;
}

export interface CatalogClientProps {
  initialResult: PropertyQueryResult;
}

export function CatalogClient({ initialResult }: CatalogClientProps) {
  const router = useRouter();
  const catalogSectionRef = useRef<HTMLElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [items, setItems] = useState<CatalogProperty[]>(initialResult.items);
  const [meta, setMeta] = useState({
    total: initialResult.total,
    page: initialResult.page,
    limit: initialResult.limit,
    totalPages: initialResult.totalPages,
  });
  const [filters, setFilters] = useState<PropertyFilterParams>(
    initialResult.filters,
  );
  const [searchInput, setSearchInput] = useState(initialResult.filters.q ?? '');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Drawer Filter Lengkap
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draft, setDraft] = useState<PropertyFilterParams>(initialResult.filters);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  // Favorit lokal instan (disinkronkan dengan halaman Favorit)
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);

  useEffect(() => {
    trackEvent({ eventType: 'page_view', path: '/' });
  }, []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setFavoriteIds(
            parsed.filter((item): item is string => typeof item === 'string'),
          );
        }
      }
    } catch {
      // Abaikan jika storage tidak tersedia
    }
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen]);

  const toggleFavorite = useCallback((propertyId: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(propertyId)
        ? prev.filter((id) => id !== propertyId)
        : [...prev, propertyId];
      try {
        window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Abaikan jika storage penuh
      }
      return next;
    });
  }, []);

  const fetchProperties = useCallback(
    async (nextFilters: PropertyFilterParams, scrollToResults = false) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setFilters(nextFilters);
      setIsLoading(true);
      setErrorMessage(null);

      const params = filtersToSearchParams(nextFilters);
      const queryString = params.toString();
      router.replace(queryString ? `/?${queryString}` : '/', { scroll: false });

      if (scrollToResults && catalogSectionRef.current) {
        catalogSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }

      try {
        const response = await fetch(
          `/api/properties${queryString ? `?${queryString}` : ''}`,
          { signal: controller.signal },
        );
        const payload = await response.json();

        if (!response.ok) {
          throw new Error(
            payload?.error || 'Gagal memuat daftar properti dari server.',
          );
        }

        const nextItems = Array.isArray(payload.data) ? payload.data : [];
        const totalResults = payload.meta?.total ?? nextItems.length;
        setItems(nextItems);
        setMeta({
          total: totalResults,
          page: payload.meta?.page ?? 1,
          limit: payload.meta?.limit ?? nextFilters.limit,
          totalPages: payload.meta?.totalPages ?? 1,
        });

        if (
          nextFilters.q ||
          nextFilters.area ||
          nextFilters.category ||
          nextFilters.minPrice !== undefined ||
          nextFilters.maxPrice !== undefined
        ) {
          trackEvent({
            eventType: 'search_query',
            path: '/',
            metadata: {
              q: nextFilters.q ?? null,
              area: nextFilters.area ?? null,
              category: nextFilters.category ?? null,
              minPrice: nextFilters.minPrice ?? null,
              maxPrice: nextFilters.maxPrice ?? null,
              resultsCount: totalResults,
            },
          });
        }
      } catch (error) {
        if ((error as Error).name === 'AbortError') return;
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Terjadi gangguan koneksi saat memuat properti.',
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [router],
  );

  const applyFilterPatch = useCallback(
    (patch: Partial<PropertyFilterParams>, scrollToResults = false) => {
      const nextCategory =
        'category' in patch ? patch.category : filters.category;

      // Bersihkan filter KT/KM/LB yang tidak relevan saat berpindah ke Gudang / Kavling
      const cleanedPatch: Partial<PropertyFilterParams> = { ...patch };
      if (nextCategory === 'Gudang' || nextCategory === 'Kavling') {
        cleanedPatch.bedrooms = undefined;
        cleanedPatch.bathrooms = undefined;
      }
      if (nextCategory === 'Kavling') {
        cleanedPatch.minBuilding = undefined;
        cleanedPatch.floors = undefined;
      }
      if (nextCategory === 'Ruko' || nextCategory === 'Rukan') {
        cleanedPatch.bedrooms = undefined;
      }

      const next: PropertyFilterParams = {
        ...filters,
        ...cleanedPatch,
        page: patch.page ?? 1,
      };
      void fetchProperties(next, scrollToResults);
    },
    [fetchProperties, filters],
  );

  const resetAllFilters = useCallback(() => {
    setSearchInput('');
    const cleared: PropertyFilterParams = {
      facilities: [],
      sort: 'newest',
      page: 1,
      limit: 9,
    };
    setDraft(cleared);
    setDrawerOpen(false);
    void fetchProperties(cleared, false);
  }, [fetchProperties]);

  const handleHeroSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    applyFilterPatch({ q: searchInput.trim() || undefined }, true);
  };

  const openFilterDrawer = () => {
    setDraft(filters);
    setSaveNotice(null);
    setDrawerOpen(true);
  };

  const handleSaveCurrentFilter = () => {
    const labelParts = [
      draft.category || 'Semua Properti',
      draft.area || 'PIK 1 & 2',
      draft.maxPrice
        ? `<= Rp ${Math.round(draft.maxPrice / 1_000_000_000)}M`
        : null,
    ].filter(Boolean);

    const entry = {
      id: `flt-${Date.now()}`,
      name: labelParts.join(' • '),
      criteria: draft,
      createdAt: new Date().toISOString(),
    };

    try {
      const raw = window.localStorage.getItem(SAVED_FILTERS_STORAGE_KEY);
      const existing = raw ? JSON.parse(raw) : [];
      const nextList = Array.isArray(existing) ? [entry, ...existing].slice(0, 12) : [entry];
      window.localStorage.setItem(
        SAVED_FILTERS_STORAGE_KEY,
        JSON.stringify(nextList),
      );
      setSaveNotice(`Filter "${entry.name}" tersimpan di halaman Favorit.`);
    } catch {
      setSaveNotice('Filter tidak dapat disimpan pada mode browser ini.');
    }
  };

  const activeAdvancedFilterCount = useMemo(() => {
    let count = 0;
    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) count++;
    if (filters.minLand !== undefined) count++;
    if (filters.minBuilding !== undefined) count++;
    if (filters.floors !== undefined) count++;
    if (filters.bedrooms !== undefined) count++;
    if (filters.bathrooms !== undefined) count++;
    if (filters.condition) count++;
    count += filters.facilities.length;
    return count;
  }, [filters]);

  const mapHref = useMemo(() => {
    const qs = filtersToSearchParams({ ...filters, page: undefined }).toString();
    return qs ? `/peta?${qs}` : '/peta';
  }, [filters]);

  const hideBedroomsInDrawer =
    draft.category === 'Gudang' ||
    draft.category === 'Kavling' ||
    draft.category === 'Ruko' ||
    draft.category === 'Rukan';
  const hideBathroomsInDrawer =
    draft.category === 'Gudang' || draft.category === 'Kavling';
  const hideBuildingInDrawer = draft.category === 'Kavling';

  const currentPricePreset = pricePresetFromFilters(
    filters.minPrice,
    filters.maxPrice,
  );

  return (
    <div className="max-w-[1380px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 lg:pt-6">
      {/* =========================================================
          1A. DESKTOP SUNLIT ARCHITECTURAL HERO + FLOATING CAPSULE SEARCH
         ========================================================= */}
      <section className="hidden lg:block">
        <div className="relative rounded-[28px] overflow-hidden min-h-[460px] flex flex-col justify-between p-10 xl:p-12 shadow-floating bg-[#1F1C18]">
          <Image
            src={HERO_IMAGE_URL}
            alt="Arsitektur hunian sunlit di koridor PIK 1 dan PIK 2"
            fill
            priority
            sizes="1380px"
            className="object-cover object-center"
          />
          {/* Warm Directional Scrim */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#1F1C18]/90 via-[#1F1C18]/60 to-[#1F1C18]/20"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#1F1C18]/75 via-transparent to-[#1F1C18]/30"
          />

          {/* Editorial Backdrop Word di area langit */}
          <p
            aria-hidden="true"
            className="relative z-10 text-[136px] xl:text-[168px] font-extrabold leading-[0.88] tracking-[0.04em] text-white/15 select-none pointer-events-none uppercase"
          >
            PIK HAVEN
          </p>

          <div className="relative z-10 mt-6 max-w-2xl pb-8">
            <h1 className="text-[44px] xl:text-[52px] font-extrabold text-white leading-[1.12] tracking-[-0.02em]">
              Properti Terkurasi di Koridor PIK 1 &amp; PIK 2
            </h1>
            <p className="mt-4 text-[17px] text-white/90 leading-[1.6] max-w-[58ch]">
              Telusuri rumah keluarga, apartemen tepi laut, ruko komersial, gudang logistik, hingga kavling siap bangun dengan data terverifikasi.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/pencarian-pintar"
                className="min-h-[48px] px-6 rounded-pill bg-brand-secondary hover:opacity-95 text-white text-[16px] font-semibold inline-flex items-center gap-2 transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <AppIcon name="sparkles" size={20} />
                <span>Mulai Pencarian Pintar</span>
              </Link>

              <Link
                href={mapHref}
                className="min-h-[48px] px-6 rounded-pill glass-cta-dark border border-white/25 hover:bg-white/15 text-white text-[16px] font-semibold inline-flex items-center gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <AppIcon name="map" size={20} />
                <span>Jelajahi Peta</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Floating White Capsule Search Bar */}
        <form
          onSubmit={handleHeroSearchSubmit}
          aria-label="Pencarian Cepat Properti"
          className="relative z-20 -mt-10 mx-6 rounded-[26px] bg-surface border border-line-subtle shadow-floating p-3.5 grid grid-cols-[1.2fr_1fr_1fr_1fr_auto] gap-3 items-center"
        >
          <div className="relative">
            <label htmlFor="desktop-search-q" className="sr-only">
              Cari nama cluster, lokasi, atau tipe properti
            </label>
            <AppIcon
              name="search"
              size={20}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-secondary-text pointer-events-none"
            />
            <input
              id="desktop-search-q"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari cluster, misal Pasir Putih..."
              className="w-full min-h-[58px] pl-11 pr-4 rounded-[16px] bg-surface border-[1.5px] border-line-strong hover:border-brand-secondary focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/20 focus:outline-none text-[16px] text-ink-primary placeholder:text-ink-muted"
            />
          </div>

          <EditorialSelect
            label="Kawasan"
            value={filters.area ?? 'all'}
            icon="map-pin"
            options={AREA_OPTIONS}
            onChange={(val) =>
              applyFilterPatch({
                area: val === 'all' ? undefined : (val as PropertyArea),
              })
            }
          />

          <EditorialSelect
            label="Kategori"
            value={filters.category ?? 'all'}
            icon="home"
            options={CATEGORY_OPTIONS}
            onChange={(val) =>
              applyFilterPatch({
                category: val === 'all' ? undefined : (val as PropertyCategory),
              })
            }
          />

          <EditorialSelect
            label="Rentang Harga"
            value={currentPricePreset}
            icon="sliders"
            options={PRICE_RANGE_OPTIONS}
            onChange={(val) => {
              const range = parsePricePreset(val);
              applyFilterPatch({
                minPrice: range.minPrice,
                maxPrice: range.maxPrice,
              });
            }}
          />

          <button
            type="submit"
            className="min-h-[58px] px-6 rounded-pill bg-brand-primary hover:bg-brand-primary-hover active:bg-brand-primary-active text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
          >
            <AppIcon name="search" size={20} />
            <span>Cari Unit</span>
          </button>
        </form>
      </section>

      {/* =========================================================
          1B. MOBILE HERO CARD + SEARCH CARD TERPISAH (NOL OVERLAP)
         ========================================================= */}
      <section className="lg:hidden space-y-4">
        <div className="relative rounded-[24px] overflow-hidden min-h-[300px] p-5 flex flex-col justify-between shadow-card bg-[#1F1C18]">
          <Image
            src={HERO_IMAGE_URL}
            alt="Properti PIK 1 dan PIK 2"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#1F1C18]/92 via-[#1F1C18]/58 to-[#1F1C18]/30"
          />

          <p
            aria-hidden="true"
            className="relative z-10 text-[44px] font-extrabold leading-[0.88] tracking-[0.05em] text-white/16 select-none pointer-events-none uppercase"
          >
            PIK HAVEN
          </p>

          <div className="relative z-10 mt-6">
            <h1 className="text-[25px] font-extrabold text-white leading-[1.16] break-words">
              Properti Terkurasi di PIK 1 &amp; PIK 2
            </h1>
            <p className="mt-2 text-[16px] text-white/88 leading-[1.55]">
              Temukan rumah, apartemen, ruko, gudang, rukan, dan kavling dengan data lengkap dan jelas.
            </p>

            <div className="mt-4 flex flex-col sm:flex-row gap-2.5">
              <Link
                href="/pencarian-pintar"
                className="min-h-[48px] px-5 rounded-pill bg-brand-secondary text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <AppIcon name="sparkles" size={20} />
                <span>Mulai Pencarian Pintar</span>
              </Link>
              <Link
                href={mapHref}
                className="min-h-[48px] px-5 rounded-pill glass-cta-dark border border-white/25 text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <AppIcon name="map" size={20} />
                <span>Jelajahi Peta</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Search Card Putih Terpisah di Bawah Hero */}
        <form
          onSubmit={handleHeroSearchSubmit}
          aria-label="Pencarian Properti Mobile"
          className="rounded-[22px] bg-surface border border-line-subtle shadow-card p-4 space-y-3"
        >
          <div className="relative">
            <label htmlFor="mobile-search-q" className="block text-[15px] font-semibold text-ink-primary mb-1.5">
              Kata Kunci / Nama Cluster
            </label>
            <div className="relative">
              <AppIcon
                name="search"
                size={20}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-secondary-text pointer-events-none"
              />
              <input
                id="mobile-search-q"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Misal: Bukit Golf, Pasir Putih..."
                className="w-full min-h-[48px] pl-11 pr-4 rounded-sm bg-surface border-[1.5px] border-line-strong focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/20 focus:outline-none text-[16px] text-ink-primary placeholder:text-ink-muted"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <EditorialSelect
              label="Kawasan"
              sheetTitle="Pilih Kawasan PIK"
              value={filters.area ?? 'all'}
              icon="map-pin"
              options={AREA_OPTIONS}
              onChange={(val) =>
                applyFilterPatch({
                  area: val === 'all' ? undefined : (val as PropertyArea),
                })
              }
            />

            <EditorialSelect
              label="Kategori"
              sheetTitle="Pilih Kategori Properti"
              value={filters.category ?? 'all'}
              icon="home"
              options={CATEGORY_OPTIONS}
              onChange={(val) =>
                applyFilterPatch({
                  category: val === 'all' ? undefined : (val as PropertyCategory),
                })
              }
            />
          </div>

          <EditorialSelect
            label="Rentang Harga"
            sheetTitle="Pilih Rentang Harga"
            value={currentPricePreset}
            icon="sliders"
            options={PRICE_RANGE_OPTIONS}
            onChange={(val) => {
              const range = parsePricePreset(val);
              applyFilterPatch({
                minPrice: range.minPrice,
                maxPrice: range.maxPrice,
              });
            }}
          />

          <button
            type="submit"
            className="w-full min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
          >
            <AppIcon name="search" size={20} />
            <span>Cari Unit</span>
          </button>
        </form>
      </section>

      {/* Tautan Sekunder Halus ke Direktori Kawasan & Cluster PIK 1 & PIK 2 */}
      <div className="mt-5 lg:mt-7 flex flex-wrap items-center justify-between gap-2 text-[14px]">
        <p className="text-ink-muted font-medium">
          Ingin membandingkan karakter cluster &amp; fasilitas sekitar PIK 1 dan PIK 2?
        </p>
        <Link
          href="/kawasan"
          className="min-h-[44px] px-4 rounded-pill bg-surface border border-line-subtle hover:border-brand-secondary text-brand-secondary-text font-bold inline-flex items-center gap-1.5 transition-colors duration-150"
        >
          <AppIcon name="compass" size={17} />
          <span>Lihat Direktori Kawasan &amp; Cluster</span>
          <AppIcon name="arrow-right" size={15} />
        </Link>
      </div>

      {/* =========================================================
          2. 6 PIL KATEGORI CEPAT (+ SEMUA UNIT)
         ========================================================= */}
      <section
        ref={catalogSectionRef}
        aria-label="Filter Cepat Kategori Properti"
        className="mt-5 lg:mt-7 scroll-mt-24"
      >
        <div className="flex items-center gap-2 overflow-x-auto pb-2 lg:flex-wrap lg:overflow-visible">
          {QUICK_CATEGORIES.map((item) => {
            const active =
              item.value === 'all'
                ? !filters.category
                : filters.category === item.value;
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  applyFilterPatch({
                    category:
                      item.value === 'all' ? undefined : item.value,
                  })
                }
                className={`min-h-[48px] px-4 rounded-pill border-[1.5px] text-[15px] font-semibold inline-flex items-center gap-2 shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
                  active
                    ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                    : 'bg-surface border-line-subtle text-ink-primary hover:border-brand-secondary hover:bg-brand-secondary-soft/40'
                }`}
              >
                <AppIcon name={item.icon} size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* =========================================================
          3. TOOLBAR HASIL, FILTER LENGKAP, URUTKAN & SWITCH DAFTAR/PETA
         ========================================================= */}
      <section
        aria-label="Kontrol Daftar Properti"
        className="mt-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-line-subtle"
      >
        <div>
          <h2 className="text-[22px] lg:text-[26px] font-bold text-ink-primary leading-snug">
            Katalog Properti{filters.category ? ` — ${filters.category}` : ''}
          </h2>
          <p className="mt-1 text-[15px] text-ink-secondary tabular-nums">
            Menampilkan <strong className="text-ink-primary">{items.length}</strong> dari{' '}
            <strong className="text-ink-primary">{meta.total}</strong> unit
            {filters.area ? ` di ${filters.area}` : ' di PIK 1 & PIK 2'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Tombol Filter Lengkap */}
          <button
            type="button"
            onClick={openFilterDrawer}
            className="min-h-[48px] px-4 rounded-pill bg-surface border-[1.5px] border-line-strong hover:border-brand-secondary hover:bg-brand-secondary-soft/40 text-ink-primary text-[15px] font-semibold inline-flex items-center gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
          >
            <AppIcon name="sliders" size={20} />
            <span>Filter Lengkap</span>
            {activeAdvancedFilterCount > 0 ? (
              <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-brand-primary text-ink-inverse text-[12px] font-bold tabular-nums inline-flex items-center justify-center">
                {activeAdvancedFilterCount}
              </span>
            ) : null}
          </button>

          {/* Dropdown Urutkan */}
          <div className="w-full sm:w-[230px]">
            <EditorialSelect
              label="Urutkan"
              sheetTitle="Urutkan Daftar Properti"
              value={filters.sort}
              icon="sort"
              options={SORT_OPTIONS}
              onChange={(val) =>
                applyFilterPatch({ sort: val as PropertySort })
              }
            />
          </div>

          {/* Switch Daftar / Peta */}
          <div
            role="group"
            aria-label="Mode Tampilan"
            className="inline-flex items-center p-1 rounded-pill bg-surface-subtle border border-line-subtle"
          >
            <span
              aria-current="page"
              className="min-h-[44px] px-4 rounded-pill bg-brand-primary text-ink-inverse text-[14px] font-semibold inline-flex items-center gap-1.5"
            >
              <AppIcon name="list" size={18} />
              <span>Daftar</span>
            </span>
            <Link
              href={mapHref}
              className="min-h-[44px] px-4 rounded-pill text-ink-secondary hover:text-ink-primary text-[14px] font-semibold inline-flex items-center gap-1.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
            >
              <AppIcon name="map" size={18} />
              <span>Peta</span>
            </Link>
          </div>
        </div>
      </section>

      {/* =========================================================
          4. GRID KATALOG, ERROR STATE, LOADING SKELETON & EMPTY STATE
         ========================================================= */}
      <section aria-label="Daftar Unit Properti" className="mt-6">
        {errorMessage ? (
          <div
            role="alert"
            className="bg-[var(--danger-soft)]/40 border border-[var(--danger-primary)] rounded-[20px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <AppIcon
                name="alert-circle"
                size={24}
                className="text-[var(--danger-primary)] mt-0.5"
              />
              <div>
                <h3 className="text-[18px] font-bold text-ink-primary">
                  Gagal Memuat Katalog
                </h3>
                <p className="text-[15px] text-ink-secondary mt-0.5">
                  {errorMessage}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void fetchProperties(filters, false)}
              className="min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[15px] font-semibold inline-flex items-center justify-center gap-2 shrink-0"
            >
              <AppIcon name="compass" size={18} />
              <span>Muat Ulang Data</span>
            </button>
          </div>
        ) : isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <PropertyCardSkeleton key={idx} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="py-8">
            <EmptyState
              icon="search"
              title="Belum Ada Properti yang Cocok"
              description="Coba longgarkan rentang harga, ganti kategori, atau reset semua filter untuk melihat seluruh unit PIK 1 & PIK 2."
              actionLabel="Reset Semua Filter"
              onAction={resetAllFilters}
            />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {items.map((property) => (
                <PropertyCard
                  key={property.id}
                  property={property}
                  isFavorited={favoriteIds.includes(property.id)}
                  onToggleFavorite={toggleFavorite}
                />
              ))}
            </div>

            {/* Pagination Ramah Senior (Tombol 48x48px) */}
            {meta.totalPages > 1 ? (
              <nav
                aria-label="Navigasi Halaman Katalog"
                className="mt-10 flex flex-wrap items-center justify-center gap-2"
              >
                <button
                  type="button"
                  disabled={meta.page <= 1}
                  onClick={() =>
                    applyFilterPatch({ page: meta.page - 1 }, true)
                  }
                  className="min-h-[48px] px-4 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary disabled:bg-surface-subtle disabled:text-ink-muted disabled:border-line-subtle disabled:cursor-not-allowed text-[15px] font-semibold text-ink-primary inline-flex items-center gap-1.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
                >
                  <AppIcon name="chevron-left" size={18} />
                  <span>Sebelumnya</span>
                </button>

                {Array.from({ length: meta.totalPages }, (_, i) => i + 1).map(
                  (pageNum) => {
                    const current = pageNum === meta.page;
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        aria-current={current ? 'page' : undefined}
                        onClick={() => applyFilterPatch({ page: pageNum }, true)}
                        className={`min-w-[48px] min-h-[48px] px-3 rounded-pill text-[15px] font-bold tabular-nums inline-flex items-center justify-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
                          current
                            ? 'bg-brand-primary text-ink-inverse'
                            : 'bg-surface border-[1.5px] border-line-subtle text-ink-primary hover:border-brand-secondary'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  },
                )}

                <button
                  type="button"
                  disabled={meta.page >= meta.totalPages}
                  onClick={() =>
                    applyFilterPatch({ page: meta.page + 1 }, true)
                  }
                  className="min-h-[48px] px-4 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary disabled:bg-surface-subtle disabled:text-ink-muted disabled:border-line-subtle disabled:cursor-not-allowed text-[15px] font-semibold text-ink-primary inline-flex items-center gap-1.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
                >
                  <span>Berikutnya</span>
                  <AppIcon name="chevron-right" size={18} />
                </button>
              </nav>
            ) : null}
          </>
        )}
      </section>

      {/* =========================================================
          5. DRAWER FILTER LENGKAP (Desktop Slide-over & Mobile Sheet)
         ========================================================= */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-[75] flex justify-end items-end lg:items-stretch">
          <button
            type="button"
            aria-label="Tutup panel filter lengkap"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-[#171512]/55 backdrop-blur-[2px]"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filter Lengkap Properti"
            className="relative z-10 w-full lg:max-w-[480px] max-h-[90dvh] lg:max-h-none bg-surface rounded-t-[24px] lg:rounded-none lg:rounded-l-[24px] shadow-floating flex flex-col overflow-hidden"
          >
            {/* Header Drawer */}
            <div className="px-5 py-4 border-b border-line-subtle flex items-center justify-between gap-3">
              <div>
                <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-brand-secondary-text">
                  Pencarian Presisi
                </p>
                <h2 className="text-[20px] font-bold text-ink-primary">
                  Filter Lengkap Properti
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="min-h-[48px] px-4 rounded-pill border-[1.5px] border-line-strong text-[15px] font-semibold text-ink-primary hover:bg-surface-subtle inline-flex items-center gap-1.5"
              >
                <AppIcon name="close" size={18} />
                <span>Tutup</span>
              </button>
            </div>

            {/* Isi Drawer */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <EditorialSelect
                  label="Kawasan"
                  value={draft.area ?? 'all'}
                  icon="map-pin"
                  options={AREA_OPTIONS}
                  onChange={(val) =>
                    setDraft((prev) => ({
                      ...prev,
                      area: val === 'all' ? undefined : (val as PropertyArea),
                    }))
                  }
                />

                <EditorialSelect
                  label="Kategori"
                  value={draft.category ?? 'all'}
                  icon="home"
                  options={CATEGORY_OPTIONS}
                  onChange={(val) => {
                    const nextCat =
                      val === 'all' ? undefined : (val as PropertyCategory);
                    setDraft((prev) => ({
                      ...prev,
                      category: nextCat,
                      bedrooms:
                        nextCat === 'Gudang' ||
                        nextCat === 'Kavling' ||
                        nextCat === 'Ruko' ||
                        nextCat === 'Rukan'
                          ? undefined
                          : prev.bedrooms,
                      bathrooms:
                        nextCat === 'Gudang' || nextCat === 'Kavling'
                          ? undefined
                          : prev.bathrooms,
                      minBuilding:
                        nextCat === 'Kavling' ? undefined : prev.minBuilding,
                      floors: nextCat === 'Kavling' ? undefined : prev.floors,
                    }));
                  }}
                />
              </div>

              {/* Rentang Harga Rupiah */}
              <div>
                <p className="text-[16px] font-semibold text-ink-primary mb-2">
                  Rentang Harga (Rupiah)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="drawer-min-price"
                      className="block text-[13px] font-semibold text-ink-muted mb-1"
                    >
                      Harga Minimum
                    </label>
                    <input
                      id="drawer-min-price"
                      type="text"
                      inputMode="numeric"
                      value={draft.minPrice ? String(draft.minPrice) : ''}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          minPrice: parseOptionalIntInput(e.target.value),
                        }))
                      }
                      placeholder="Contoh: 3000000000"
                      className="w-full min-h-[48px] px-3.5 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] tabular-nums text-ink-primary focus:border-brand-secondary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="drawer-max-price"
                      className="block text-[13px] font-semibold text-ink-muted mb-1"
                    >
                      Harga Maksimum
                    </label>
                    <input
                      id="drawer-max-price"
                      type="text"
                      inputMode="numeric"
                      value={draft.maxPrice ? String(draft.maxPrice) : ''}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          maxPrice: parseOptionalIntInput(e.target.value),
                        }))
                      }
                      placeholder="Contoh: 10000000000"
                      className="w-full min-h-[48px] px-3.5 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] tabular-nums text-ink-primary focus:border-brand-secondary focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Luas Tanah & Bangunan */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="drawer-min-land"
                    className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                  >
                    Luas Tanah Min (m²)
                  </label>
                  <input
                    id="drawer-min-land"
                    type="text"
                    inputMode="numeric"
                    value={draft.minLand ? String(draft.minLand) : ''}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        minLand: parseOptionalIntInput(e.target.value),
                      }))
                    }
                    placeholder="Misal: 120"
                    className="w-full min-h-[48px] px-3.5 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] tabular-nums text-ink-primary focus:border-brand-secondary focus:outline-none"
                  />
                </div>

                {!hideBuildingInDrawer ? (
                  <div>
                    <label
                      htmlFor="drawer-min-building"
                      className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                    >
                      Luas Bangunan Min (m²)
                    </label>
                    <input
                      id="drawer-min-building"
                      type="text"
                      inputMode="numeric"
                      value={draft.minBuilding ? String(draft.minBuilding) : ''}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          minBuilding: parseOptionalIntInput(e.target.value),
                        }))
                      }
                      placeholder="Misal: 150"
                      className="w-full min-h-[48px] px-3.5 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] tabular-nums text-ink-primary focus:border-brand-secondary focus:outline-none"
                    />
                  </div>
                ) : null}
              </div>

              {/* Lantai, Kamar Tidur, Kamar Mandi (Kondisional sesuai kategori) */}
              {!hideBuildingInDrawer || !hideBedroomsInDrawer || !hideBathroomsInDrawer ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {!hideBuildingInDrawer ? (
                    <div>
                      <label
                        htmlFor="drawer-floors"
                        className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                      >
                        Lantai Min
                      </label>
                      <input
                        id="drawer-floors"
                        type="text"
                        inputMode="numeric"
                        value={draft.floors ? String(draft.floors) : ''}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            floors: parseOptionalIntInput(e.target.value),
                          }))
                        }
                        placeholder="1–4"
                        className="w-full min-h-[48px] px-3.5 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] tabular-nums text-ink-primary focus:border-brand-secondary focus:outline-none"
                      />
                    </div>
                  ) : null}

                  {!hideBedroomsInDrawer ? (
                    <div>
                      <label
                        htmlFor="drawer-bedrooms"
                        className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                      >
                        KT Min
                      </label>
                      <input
                        id="drawer-bedrooms"
                        type="text"
                        inputMode="numeric"
                        value={draft.bedrooms ? String(draft.bedrooms) : ''}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            bedrooms: parseOptionalIntInput(e.target.value),
                          }))
                        }
                        placeholder="Misal: 3"
                        className="w-full min-h-[48px] px-3.5 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] tabular-nums text-ink-primary focus:border-brand-secondary focus:outline-none"
                      />
                    </div>
                  ) : null}

                  {!hideBathroomsInDrawer ? (
                    <div>
                      <label
                        htmlFor="drawer-bathrooms"
                        className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                      >
                        KM Min
                      </label>
                      <input
                        id="drawer-bathrooms"
                        type="text"
                        inputMode="numeric"
                        value={draft.bathrooms ? String(draft.bathrooms) : ''}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            bathrooms: parseOptionalIntInput(e.target.value),
                          }))
                        }
                        placeholder="Misal: 2"
                        className="w-full min-h-[48px] px-3.5 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] tabular-nums text-ink-primary focus:border-brand-secondary focus:outline-none"
                      />
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* Kondisi */}
              <EditorialSelect
                label="Kondisi Unit"
                value={draft.condition ?? 'all'}
                icon="check-circle"
                options={CONDITION_OPTIONS}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    condition: val === 'all' ? undefined : val,
                  }))
                }
              />

              {/* Fasilitas */}
              <div>
                <p className="text-[16px] font-semibold text-ink-primary mb-2">
                  Fasilitas &amp; Keunggulan
                </p>
                <div className="flex flex-wrap gap-2">
                  {FACILITY_FILTER_OPTIONS.map((fac) => {
                    const selected = draft.facilities.includes(fac);
                    return (
                      <button
                        key={fac}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            facilities: selected
                              ? prev.facilities.filter((f) => f !== fac)
                              : [...prev.facilities, fac],
                          }))
                        }
                        className={`min-h-[44px] px-3.5 rounded-pill border-[1.5px] text-[14px] font-semibold inline-flex items-center gap-1.5 transition-colors duration-150 ${
                          selected
                            ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                            : 'bg-surface border-line-subtle text-ink-primary hover:border-brand-secondary'
                        }`}
                      >
                        <AppIcon name={selected ? 'check' : 'plus'} size={16} />
                        <span>{fac}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {saveNotice ? (
                <div
                  role="status"
                  className="p-3.5 rounded-xl bg-brand-secondary-soft text-brand-secondary-text text-[14px] font-semibold flex items-center gap-2"
                >
                  <AppIcon name="bookmark" size={18} />
                  <span>{saveNotice}</span>
                </div>
              ) : null}
            </div>

            {/* Footer Drawer */}
            <div className="p-4 border-t border-line-subtle bg-canvas space-y-2.5 pb-[calc(16px+env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={handleSaveCurrentFilter}
                className="w-full min-h-[48px] px-4 rounded-pill border-[1.5px] border-brand-secondary bg-brand-secondary-soft/60 hover:bg-brand-secondary-soft text-brand-secondary-text text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
              >
                <AppIcon name="bookmark" size={18} />
                <span>Simpan Filter</span>
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="min-h-[48px] px-5 rounded-pill border-[1.5px] border-line-strong bg-surface hover:bg-surface-subtle text-ink-primary text-[15px] font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <AppIcon name="close" size={18} />
                  <span>Reset</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    void fetchProperties({ ...draft, page: 1 }, true);
                  }}
                  className="flex-1 min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2"
                >
                  <AppIcon name="check" size={18} />
                  <span>Terapkan Filter</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
