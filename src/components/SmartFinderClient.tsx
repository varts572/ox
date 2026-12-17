'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppIcon, type AppIconName } from '@/components/AppIcon';
import { EmptyState } from '@/components/EmptyState';
import { PropertyCard } from '@/components/PropertyCard';
import { trackEvent } from '@/lib/track';
import {
  FACILITY_FILTER_OPTIONS,
  filtersToSearchParams,
  type CatalogProperty,
  type PropertyArea,
  type PropertyCategory,
} from '@/lib/properties';
import {
  BUDGET_PRESETS,
  DEFAULT_SMART_FINDER_CRITERIA,
  getBudgetBounds,
  rankSmartFinderProperties,
  shouldHideBathrooms,
  shouldHideBedrooms,
  shouldHideBuildingAndFloors,
  shouldSkipStep4,
  type BudgetPresetId,
  type SmartFinderCriteria,
} from '@/lib/smart-finder';

const FAVORITES_STORAGE_KEY = 'oxnb_favorite_ids';
const SAVED_FILTERS_STORAGE_KEY = 'oxnb_saved_filters';

const AREA_CARDS: Array<{
  value: PropertyArea | 'all';
  label: string;
  description: string;
  icon: AppIconName;
}> = [
  {
    value: 'all',
    label: 'Semua Kawasan PIK 1 & 2',
    description: 'Bandingkan opsi terbaik di kedua kawasan sekaligus.',
    icon: 'compass',
  },
  {
    value: 'PIK 1',
    label: 'PIK 1 (Mapan & Dekat Tol Bandara)',
    description: 'Bukit Golf, Gold Coast, Cordoba, The Broadway, Long Beach.',
    icon: 'map-pin',
  },
  {
    value: 'PIK 2',
    label: 'PIK 2 (Modern & Potensi Pertumbuhan)',
    description: 'Pasir Putih, La Riviera, Tokyo Riverside, CBD The Bund, Bizpark.',
    icon: 'map-pin',
  },
];

const CATEGORY_CARDS: Array<{
  value: PropertyCategory | 'all';
  label: string;
  description: string;
  icon: AppIconName;
}> = [
  {
    value: 'all',
    label: 'Semua Kategori',
    description: 'Terbuka melihat seluruh tipe properti.',
    icon: 'layers',
  },
  {
    value: 'Rumah',
    label: 'Rumah',
    description: 'Hunian tapak keluarga di dalam cluster.',
    icon: 'home',
  },
  {
    value: 'Apartemen',
    label: 'Apartemen',
    description: 'Praktis, fasilitas lengkap & panorama laut.',
    icon: 'building',
  },
  {
    value: 'Ruko',
    label: 'Ruko',
    description: 'Lokasi strategis boulevard & kanal kuliner.',
    icon: 'store',
  },
  {
    value: 'Gudang',
    label: 'Gudang',
    description: 'Logistik multiguna & akses kontainer.',
    icon: 'warehouse',
  },
  {
    value: 'Rukan',
    label: 'Rukan',
    description: 'Rumah kantor representatif untuk perusahaan.',
    icon: 'briefcase',
  },
  {
    value: 'Kavling',
    label: 'Kavling',
    description: 'Tanah matang siap bangun sesuai selera.',
    icon: 'land',
  },
];

const CONDITION_CARDS: Array<{ value: string; label: string; description: string }> = [
  {
    value: 'all',
    label: 'Semua Kondisi',
    description: 'Unit baru, siap huni, maupun tanah matang.',
  },
  {
    value: 'Baru',
    label: 'Unit Baru',
    description: 'Bangunan baru atau serah terima gress.',
  },
  {
    value: 'Siap Huni',
    label: 'Siap Huni / Siap Pakai',
    description: 'Terawat dan langsung bisa ditempati atau dipakai usaha.',
  },
  {
    value: 'Furnished',
    label: 'Full / Semi Furnished',
    description: 'Sudah dilengkapi perabot utama.',
  },
  {
    value: 'Tanah Matang',
    label: 'Tanah Matang (Kavling)',
    description: 'Kavling rata dan siap bangun.',
  },
];

const LAND_PRESETS = [
  { value: 0, label: 'Bebas' },
  { value: 100, label: '>= 100 m²' },
  { value: 180, label: '>= 180 m²' },
  { value: 300, label: '>= 300 m²' },
];

const BUILDING_PRESETS = [
  { value: 0, label: 'Bebas' },
  { value: 100, label: '>= 100 m²' },
  { value: 200, label: '>= 200 m²' },
  { value: 350, label: '>= 350 m²' },
];

interface NumberStepperProps {
  label: string;
  helper: string;
  value: number;
  max: number;
  unitLabel: string;
  icon: AppIconName;
  onChange: (next: number) => void;
}

function NumberStepper({
  label,
  helper,
  value,
  max,
  unitLabel,
  icon,
  onChange,
}: NumberStepperProps) {
  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-surface-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <span className="w-11 h-11 rounded-xl bg-surface text-brand-secondary-text flex items-center justify-center shrink-0">
          <AppIcon name={icon} size={22} />
        </span>
        <div>
          <p className="text-[17px] font-bold text-ink-primary">{label}</p>
          <p className="text-[14px] text-ink-muted">{helper}</p>
        </div>
      </div>

      <div className="flex items-center gap-3 self-end sm:self-center">
        <button
          type="button"
          disabled={value <= 0}
          onClick={() => onChange(Math.max(0, value - 1))}
          aria-label={`Kurangi ${label}`}
          className="w-12 h-12 rounded-xl bg-surface border-[1.5px] border-line-strong hover:border-brand-secondary disabled:opacity-45 disabled:cursor-not-allowed text-ink-primary flex items-center justify-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
        >
          <AppIcon name="minus" size={20} />
        </button>

        <span className="min-w-[96px] text-center text-[17px] font-extrabold text-ink-primary tabular-nums">
          {value === 0 ? 'Bebas' : `${value}+ ${unitLabel}`}
        </span>

        <button
          type="button"
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          aria-label={`Tambah ${label}`}
          className="w-12 h-12 rounded-xl bg-brand-primary hover:bg-brand-primary-hover disabled:opacity-45 disabled:cursor-not-allowed text-ink-inverse flex items-center justify-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
        >
          <AppIcon name="plus" size={20} />
        </button>
      </div>
    </div>
  );
}

export interface SmartFinderClientProps {
  properties: CatalogProperty[];
}

export function SmartFinderClient({ properties }: SmartFinderClientProps) {
  const [step, setStep] = useState<number>(1);
  const [showResults, setShowResults] = useState(false);
  const [criteria, setCriteria] = useState<SmartFinderCriteria>(
    DEFAULT_SMART_FINDER_CRITERIA,
  );
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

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
      // Abaikan jika localStorage tidak tersedia
    }
  }, []);

  const toggleFavorite = useCallback((propertyId: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(propertyId)
        ? prev.filter((id) => id !== propertyId)
        : [...prev, propertyId];
      try {
        window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Abaikan kegagalan storage
      }
      return next;
    });
  }, []);

  const skipStep4 = shouldSkipStep4(criteria.category);
  const hideBedrooms = shouldHideBedrooms(criteria.category);
  const hideBathrooms = shouldHideBathrooms(criteria.category);
  const hideBuilding = shouldHideBuildingAndFloors(criteria.category);

  const recommendations = useMemo(
    () => rankSmartFinderProperties(properties, criteria),
    [criteria, properties],
  );

  const catalogLink = useMemo(() => {
    const budget = getBudgetBounds(criteria.budgetPreset);
    const qs = filtersToSearchParams({
      area: criteria.area === 'all' ? undefined : criteria.area,
      category: criteria.category === 'all' ? undefined : criteria.category,
      minPrice: budget.minPrice,
      maxPrice: budget.maxPrice,
      minLand: criteria.minLand > 0 ? criteria.minLand : undefined,
      minBuilding:
        !hideBuilding && criteria.minBuilding > 0
          ? criteria.minBuilding
          : undefined,
      floors:
        !hideBuilding && criteria.minFloors > 0 ? criteria.minFloors : undefined,
      bedrooms:
        !hideBedrooms && criteria.minBedrooms > 0
          ? criteria.minBedrooms
          : undefined,
      bathrooms:
        !hideBathrooms && criteria.minBathrooms > 0
          ? criteria.minBathrooms
          : undefined,
      condition: criteria.condition === 'all' ? undefined : criteria.condition,
      facilities: criteria.facilities,
    }).toString();
    return qs ? `/?${qs}` : '/';
  }, [criteria, hideBathrooms, hideBedrooms, hideBuilding]);

  const handleCategoryChange = (nextCategory: PropertyCategory | 'all') => {
    setCriteria((prev) => ({
      ...prev,
      category: nextCategory,
      minBedrooms: shouldHideBedrooms(nextCategory) ? 0 : prev.minBedrooms,
      minBathrooms: shouldHideBathrooms(nextCategory) ? 0 : prev.minBathrooms,
      minFloors: shouldHideBuildingAndFloors(nextCategory) ? 0 : prev.minFloors,
      minBuilding: shouldHideBuildingAndFloors(nextCategory)
        ? 0
        : prev.minBuilding,
    }));
  };

  const handleNextStep = () => {
    if (step === 3 && skipStep4) {
      setStep(5);
      return;
    }
    if (step < 6) {
      setStep((prev) => prev + 1);
      return;
    }
    setSaveNotice(null);
    setShowResults(true);
    const budgetBounds = getBudgetBounds(criteria.budgetPreset);
    const exactMatchCount = recommendations.filter(
      (r) =>
        r.property.status === 'Tersedia' &&
        r.matchedCount === r.totalCriteria,
    ).length;
    trackEvent({
      eventType: 'smart_finder_run',
      path: '/pencarian-pintar',
      metadata: {
        area: criteria.area,
        category: criteria.category,
        budgetPreset: criteria.budgetPreset,
        minPrice: budgetBounds.minPrice ?? null,
        maxPrice: budgetBounds.maxPrice ?? null,
        resultsCount: exactMatchCount,
      },
    });
  };

  const handlePrevStep = () => {
    if (step === 5 && skipStep4) {
      setStep(3);
      return;
    }
    if (step > 1) {
      setStep((prev) => prev - 1);
    }
  };

  const handleResetWizard = () => {
    setCriteria(DEFAULT_SMART_FINDER_CRITERIA);
    setStep(1);
    setShowResults(false);
    setSaveNotice(null);
  };

  const handleSaveFilter = () => {
    const budget = getBudgetBounds(criteria.budgetPreset);
    const budgetLabel = BUDGET_PRESETS.find(
      (b) => b.id === criteria.budgetPreset,
    )?.label;

    const filterName = [
      criteria.category === 'all' ? 'Semua Kategori' : criteria.category,
      criteria.area === 'all' ? 'PIK 1 & 2' : criteria.area,
      criteria.budgetPreset === 'any' ? null : budgetLabel,
    ]
      .filter(Boolean)
      .join(' • ');

    const entry = {
      id: `sf-${Date.now()}`,
      name: filterName,
      criteria: {
        area: criteria.area === 'all' ? undefined : criteria.area,
        category: criteria.category === 'all' ? undefined : criteria.category,
        minPrice: budget.minPrice,
        maxPrice: budget.maxPrice,
        minLand: criteria.minLand || undefined,
        minBuilding: !hideBuilding ? criteria.minBuilding || undefined : undefined,
        floors: !hideBuilding ? criteria.minFloors || undefined : undefined,
        bedrooms: !hideBedrooms ? criteria.minBedrooms || undefined : undefined,
        bathrooms: !hideBathrooms ? criteria.minBathrooms || undefined : undefined,
        condition: criteria.condition === 'all' ? undefined : criteria.condition,
        facilities: criteria.facilities,
      },
      createdAt: new Date().toISOString(),
    };

    try {
      const raw = window.localStorage.getItem(SAVED_FILTERS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      const nextList = Array.isArray(parsed)
        ? [entry, ...parsed].slice(0, 15)
        : [entry];
      window.localStorage.setItem(
        SAVED_FILTERS_STORAGE_KEY,
        JSON.stringify(nextList),
      );
      setSaveNotice(
        `Filter "${filterName}" berhasil disimpan. Anda dapat membukanya kapan saja di halaman Favorit.`,
      );
    } catch {
      setSaveNotice('Filter tidak dapat disimpan pada mode browser ini.');
    }
  };

  const progressPercent = Math.round((step / 6) * 100);

  return (
    <div className="max-w-[1380px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-5 lg:pt-8">
      {!showResults ? (
        /* =========================================================
           WIZARD 6 LANGKAH (SINGLE-COLUMN FOKUS max-w-[760px])
           ========================================================= */
        <div className="max-w-[760px] mx-auto space-y-6">
          {/* Header & Progress Bar */}
          <header className="space-y-3">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-pill bg-brand-secondary-soft text-brand-secondary-text text-[13px] font-bold">
              <AppIcon name="sparkles" size={18} />
              <span>Smart Property Finder • Tanpa Login</span>
            </span>

            <h1 className="text-[26px] sm:text-[34px] font-extrabold text-ink-primary leading-[1.18]">
              Temukan Properti Paling Cocok dalam 6 Langkah Singkat
            </h1>

            <p className="text-[16px] sm:text-[17px] text-ink-secondary">
              Pilih preferensi Anda secara bertahap — sistem akan mencocokkan seluruh unit PIK 1 &amp; PIK 2 secara transparan.
            </p>

            {/* Progress Bar */}
            <div className="pt-2">
              <div className="flex items-center justify-between text-[14px] font-bold mb-2">
                <span className="text-ink-primary tabular-nums">
                  Langkah {step} dari 6
                </span>
                <span className="text-brand-secondary-text tabular-nums">
                  {progressPercent}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={step}
                aria-valuemin={1}
                aria-valuemax={6}
                className="h-2.5 w-full rounded-pill bg-surface-subtle overflow-hidden"
              >
                <div
                  style={{ width: `${progressPercent}%` }}
                  className="h-full rounded-pill bg-brand-primary transition-[width] duration-200"
                />
              </div>
            </div>
          </header>

          {/* Kartu Konten Langkah Aktif */}
          <section className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-7 space-y-5">
            {step === 1 ? (
              <>
                <div>
                  <h2 className="text-[22px] font-bold text-ink-primary">
                    1. Kawasan mana yang Anda incar?
                  </h2>
                  <p className="mt-1 text-[16px] text-ink-secondary">
                    Pilih koridor utama atau tampilkan keduanya untuk pembanding lebih luas.
                  </p>
                </div>

                <div className="space-y-3">
                  {AREA_CARDS.map((card) => {
                    const active = criteria.area === card.value;
                    return (
                      <button
                        key={card.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setCriteria((prev) => ({ ...prev, area: card.value }))
                        }
                        className={`w-full min-h-[76px] p-4 rounded-2xl border-[1.5px] text-left flex items-center justify-between gap-4 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
                          active
                            ? 'bg-brand-primary-soft border-brand-primary'
                            : 'bg-surface border-line-subtle hover:border-brand-secondary'
                        }`}
                      >
                        <span className="flex items-start gap-3.5 min-w-0">
                          <span className="w-11 h-11 rounded-xl bg-brand-secondary-soft text-brand-secondary-text flex items-center justify-center shrink-0">
                            <AppIcon name={card.icon} size={22} />
                          </span>
                          <span>
                            <span className="block text-[17px] font-bold text-ink-primary">
                              {card.label}
                            </span>
                            <span className="block text-[14px] text-ink-secondary mt-0.5">
                              {card.description}
                            </span>
                          </span>
                        </span>
                        <span
                          className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                              : 'border-line-strong bg-surface text-transparent'
                          }`}
                        >
                          <AppIcon name="check" size={16} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : null}

            {step === 2 ? (
              <>
                <div>
                  <h2 className="text-[22px] font-bold text-ink-primary">
                    2. Kategori properti apa yang Anda cari?
                  </h2>
                  <p className="mt-1 text-[16px] text-ink-secondary">
                    Formulir berikutnya akan menyesuaikan otomatis (KT/KM dilewati pada Gudang &amp; Kavling).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {CATEGORY_CARDS.map((card) => {
                    const active = criteria.category === card.value;
                    return (
                      <button
                        key={card.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleCategoryChange(card.value)}
                        className={`min-h-[82px] p-4 rounded-2xl border-[1.5px] text-left flex items-start gap-3 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
                          active
                            ? 'bg-brand-primary-soft border-brand-primary'
                            : 'bg-surface border-line-subtle hover:border-brand-secondary'
                        }`}
                      >
                        <span className="w-11 h-11 rounded-xl bg-brand-secondary-soft text-brand-secondary-text flex items-center justify-center shrink-0">
                          <AppIcon name={card.icon} size={22} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[17px] font-bold text-ink-primary">
                            {card.label}
                          </span>
                          <span className="block text-[13px] text-ink-secondary mt-0.5 leading-snug">
                            {card.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : null}

            {step === 3 ? (
              <>
                <div>
                  <h2 className="text-[22px] font-bold text-ink-primary">
                    3. Berapa kisaran budget yang Anda siapkan?
                  </h2>
                  <p className="mt-1 text-[16px] text-ink-secondary">
                    Unit yang mendekati budget tetap ditampilkan dengan skor kecocokan transparan.
                  </p>
                </div>

                <div className="space-y-3">
                  {BUDGET_PRESETS.map((preset) => {
                    const active = criteria.budgetPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setCriteria((prev) => ({
                            ...prev,
                            budgetPreset: preset.id as BudgetPresetId,
                          }))
                        }
                        className={`w-full min-h-[72px] p-4 rounded-2xl border-[1.5px] text-left flex items-center justify-between gap-3 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
                          active
                            ? 'bg-brand-primary-soft border-brand-primary'
                            : 'bg-surface border-line-subtle hover:border-brand-secondary'
                        }`}
                      >
                        <div>
                          <span className="block text-[17px] font-bold text-ink-primary tabular-nums">
                            {preset.label}
                          </span>
                          <span className="block text-[14px] text-ink-secondary mt-0.5">
                            {preset.description}
                          </span>
                        </div>
                        <span
                          className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                              : 'border-line-strong bg-surface text-transparent'
                          }`}
                        >
                          <AppIcon name="check" size={16} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : null}

            {step === 4 ? (
              <>
                <div>
                  <h2 className="text-[22px] font-bold text-ink-primary">
                    4. Kebutuhan Ruang &amp; Jumlah Lantai
                  </h2>
                  <p className="mt-1 text-[16px] text-ink-secondary">
                    {criteria.category === 'Gudang'
                      ? 'Kamar tidur dan kamar mandi otomatis disembunyikan untuk kategori Gudang.'
                      : criteria.category === 'Ruko' || criteria.category === 'Rukan'
                        ? 'Kamar tidur otomatis disembunyikan untuk kategori komersial Ruko/Rukan.'
                        : 'Gunakan tombol tambah atau kurang untuk menentukan jumlah minimum.'}
                  </p>
                </div>

                <div className="space-y-3">
                  {!hideBedrooms ? (
                    <NumberStepper
                      label="Kamar Tidur Minimal"
                      helper="Ideal untuk anggota keluarga & ruang tamu"
                      value={criteria.minBedrooms}
                      max={6}
                      unitLabel="KT"
                      icon="bed"
                      onChange={(val) =>
                        setCriteria((prev) => ({ ...prev, minBedrooms: val }))
                      }
                    />
                  ) : null}

                  {!hideBathrooms ? (
                    <NumberStepper
                      label="Kamar Mandi Minimal"
                      helper="Kenyamanan aktivitas harian keluarga/staf"
                      value={criteria.minBathrooms}
                      max={6}
                      unitLabel="KM"
                      icon="bath"
                      onChange={(val) =>
                        setCriteria((prev) => ({ ...prev, minBathrooms: val }))
                      }
                    />
                  ) : null}

                  {!hideBuilding ? (
                    <NumberStepper
                      label="Jumlah Lantai Minimal"
                      helper="Sesuaikan dengan kebutuhan ruang atau akses tangga"
                      value={criteria.minFloors}
                      max={5}
                      unitLabel="Lantai"
                      icon="layers"
                      onChange={(val) =>
                        setCriteria((prev) => ({ ...prev, minFloors: val }))
                      }
                    />
                  ) : null}
                </div>
              </>
            ) : null}

            {step === 5 ? (
              <>
                <div>
                  <h2 className="text-[22px] font-bold text-ink-primary">
                    5. Kondisi Unit &amp; Luas Minimal
                  </h2>
                  <p className="mt-1 text-[16px] text-ink-secondary">
                    {skipStep4
                      ? 'Langkah KT/KM/Lantai otomatis dilewati untuk kategori Kavling.'
                      : 'Tentukan preferensi kesiapan unit dan minimal luas yang Anda harapkan.'}
                  </p>
                </div>

                <div className="space-y-3">
                  <p className="text-[16px] font-bold text-ink-primary">
                    Kondisi Unit
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {CONDITION_CARDS.map((item) => {
                      const active = criteria.condition === item.value;
                      return (
                        <button
                          key={item.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setCriteria((prev) => ({
                              ...prev,
                              condition: item.value,
                            }))
                          }
                          className={`min-h-[68px] p-3.5 rounded-2xl border-[1.5px] text-left transition-colors duration-150 ${
                            active
                              ? 'bg-brand-primary-soft border-brand-primary'
                              : 'bg-surface border-line-subtle hover:border-brand-secondary'
                          }`}
                        >
                          <span className="block text-[15px] font-bold text-ink-primary">
                            {item.label}
                          </span>
                          <span className="block text-[13px] text-ink-secondary mt-0.5">
                            {item.description}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <p className="text-[16px] font-bold text-ink-primary">
                    Luas Tanah Minimal
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {LAND_PRESETS.map((preset) => {
                      const active = criteria.minLand === preset.value;
                      return (
                        <button
                          key={preset.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setCriteria((prev) => ({
                              ...prev,
                              minLand: preset.value,
                            }))
                          }
                          className={`min-h-[48px] px-3 rounded-pill border-[1.5px] text-[14px] font-bold tabular-nums transition-colors duration-150 ${
                            active
                              ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                              : 'bg-surface border-line-strong text-ink-primary hover:border-brand-secondary'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {!hideBuilding ? (
                  <div className="space-y-3 pt-2">
                    <p className="text-[16px] font-bold text-ink-primary">
                      Luas Bangunan Minimal
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {BUILDING_PRESETS.map((preset) => {
                        const active = criteria.minBuilding === preset.value;
                        return (
                          <button
                            key={preset.value}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              setCriteria((prev) => ({
                                ...prev,
                                minBuilding: preset.value,
                              }))
                            }
                            className={`min-h-[48px] px-3 rounded-pill border-[1.5px] text-[14px] font-bold tabular-nums transition-colors duration-150 ${
                              active
                                ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                                : 'bg-surface border-line-strong text-ink-primary hover:border-brand-secondary'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </>
            ) : null}

            {step === 6 ? (
              <>
                <div>
                  <h2 className="text-[22px] font-bold text-ink-primary">
                    6. Fasilitas Prioritas (Opsional)
                  </h2>
                  <p className="mt-1 text-[16px] text-ink-secondary">
                    Pilih satu atau beberapa fasilitas penting, atau langsung lihat hasil rekomendasi.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {FACILITY_FILTER_OPTIONS.map((fac) => {
                    const selected = criteria.facilities.includes(fac);
                    return (
                      <button
                        key={fac}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          setCriteria((prev) => ({
                            ...prev,
                            facilities: selected
                              ? prev.facilities.filter((f) => f !== fac)
                              : [...prev.facilities, fac],
                          }))
                        }
                        className={`min-h-[48px] px-4 rounded-pill border-[1.5px] text-[15px] font-semibold inline-flex items-center gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
                          selected
                            ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                            : 'bg-surface border-line-strong text-ink-primary hover:border-brand-secondary'
                        }`}
                      >
                        <AppIcon name={selected ? 'check' : 'plus'} size={18} />
                        <span>{fac}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : null}

            {/* Navigasi Langkah Wizard */}
            <div className="pt-5 border-t border-line-subtle flex items-center justify-between gap-3">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={handlePrevStep}
                  className="min-h-[48px] px-5 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[15px] font-semibold inline-flex items-center gap-2 transition-colors duration-150"
                >
                  <AppIcon name="arrow-left" size={18} />
                  <span>Sebelumnya</span>
                </button>
              ) : (
                <Link
                  href="/"
                  className="min-h-[48px] px-5 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[15px] font-semibold inline-flex items-center gap-2 transition-colors duration-150"
                >
                  <AppIcon name="arrow-left" size={18} />
                  <span>Kembali ke Katalog</span>
                </Link>
              )}

              <button
                type="button"
                onClick={handleNextStep}
                className="min-h-[52px] px-6 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[16px] font-semibold inline-flex items-center gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
              >
                <span>
                  {step === 6 ? 'Lihat Rekomendasi Unit' : 'Lanjut'}
                </span>
                <AppIcon name={step === 6 ? 'sparkles' : 'arrow-right'} size={20} />
              </button>
            </div>
          </section>
        </div>
      ) : (
        /* =========================================================
           HASIL REKOMENDASI DENGAN BADGE KECOCOKAN TRANSPARAN
           ========================================================= */
        <div className="space-y-6">
          <section className="rounded-[24px] bg-brand-secondary-soft border border-brand-secondary/35 p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-[0.08em] text-brand-secondary-text">
                <AppIcon name="sparkles" size={18} />
                <span>Hasil Smart Property Finder</span>
              </span>
              <h1 className="text-[24px] sm:text-[30px] font-extrabold text-ink-primary leading-tight">
                Rekomendasi Terurut Berdasarkan Kecocokan Kriteria
              </h1>
              <p className="text-[16px] text-ink-secondary tabular-nums">
                Mengevaluasi <strong className="text-ink-primary">{recommendations.length}</strong> unit di PIK 1 &amp; PIK 2 berdasarkan 6 kriteria pilihan Anda.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleSaveFilter}
                className="min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[15px] font-semibold inline-flex items-center gap-2 transition-colors duration-150"
              >
                <AppIcon name="bookmark" size={18} />
                <span>Simpan Filter Ini</span>
              </button>

              <button
                type="button"
                onClick={() => setShowResults(false)}
                className="min-h-[48px] px-4 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[15px] font-semibold inline-flex items-center gap-2 transition-colors duration-150"
              >
                <AppIcon name="sliders" size={18} />
                <span>Ubah Kriteria</span>
              </button>

              <Link
                href={catalogLink}
                className="min-h-[48px] px-4 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[15px] font-semibold inline-flex items-center gap-2 transition-colors duration-150"
              >
                <AppIcon name="list" size={18} />
                <span>Buka di Katalog</span>
              </Link>
            </div>
          </section>

          {saveNotice ? (
            <div
              role="status"
              className="rounded-2xl bg-surface border border-brand-secondary p-4 flex items-center justify-between gap-3 shadow-card"
            >
              <span className="flex items-center gap-2.5 text-[15px] font-semibold text-ink-primary">
                <AppIcon
                  name="check-circle"
                  size={20}
                  className="text-brand-secondary-text"
                />
                <span>{saveNotice}</span>
              </span>
              <button
                type="button"
                onClick={() => setSaveNotice(null)}
                aria-label="Tutup pemberitahuan"
                className="min-w-[40px] min-h-[40px] rounded-full hover:bg-surface-subtle flex items-center justify-center"
              >
                <AppIcon name="close" size={18} />
              </button>
            </div>
          ) : null}

          {recommendations.length === 0 ? (
            <EmptyState
              icon="search"
              title="Belum Ada Properti Tersedia"
              description="Silakan ulangi pencarian dengan kriteria yang lebih luas."
              actionLabel="Ulangi Pencarian Pintar"
              onAction={handleResetWizard}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {recommendations.map((rec) => {
                const isHighMatch = rec.matchedCount >= 5;
                return (
                  <div key={rec.property.id} className="flex flex-col gap-2.5">
                    {/* Header Badge Kecocokan Transparan di atas kartu */}
                    <div
                      className={`rounded-2xl px-4 py-3 border ${
                        isHighMatch
                          ? 'bg-brand-secondary-soft border-brand-secondary/45'
                          : 'bg-surface border-line-subtle'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[14px] font-extrabold text-brand-secondary-text tabular-nums">
                          <AppIcon
                            name={isHighMatch ? 'award' : 'check-circle'}
                            size={18}
                          />
                          <span>
                            Cocok {rec.matchedCount} dari {rec.totalCriteria} kriteria
                          </span>
                        </span>
                        <span className="text-[13px] font-bold text-ink-primary tabular-nums">
                          {rec.scorePercent}%
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {rec.criteria.map((c) => (
                          <span
                            key={c.id}
                            title={c.detail}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-bold inline-flex items-center gap-1 ${
                              c.matched
                                ? 'bg-[var(--status-available-bg)] text-[var(--status-available-text)]'
                                : 'bg-surface-subtle text-ink-muted line-through'
                            }`}
                          >
                            <AppIcon
                              name={c.matched ? 'check' : 'close'}
                              size={12}
                            />
                            <span>{c.label}</span>
                          </span>
                        ))}
                      </div>
                    </div>

                    <PropertyCard
                      property={rec.property}
                      isFavorited={favoriteIds.includes(rec.property.id)}
                      onToggleFavorite={toggleFavorite}
                    />
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={handleResetWizard}
              className="min-h-[48px] px-5 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[15px] font-semibold inline-flex items-center gap-2 transition-colors duration-150"
            >
              <AppIcon name="sliders" size={18} />
              <span>Mulai Ulang dari Langkah 1</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
