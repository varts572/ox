'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppIcon, type AppIconName } from '@/components/AppIcon';
import { MAX_COMPARE_ITEMS, useCompare } from '@/components/CompareProvider';
import {
  EditorialSelect,
  type EditorialSelectOption,
} from '@/components/EditorialSelect';
import { EmptyState } from '@/components/EmptyState';
import { StatusBadge } from '@/components/StatusBadge';
import {
  buildDeterministicComparison,
  computeUnitCompareMetrics,
  type CompareAnalysisResult,
  type ComparePriority,
} from '@/lib/compare-engine';
import { formatRupiahHuman } from '@/lib/format';
import type { CatalogProperty } from '@/lib/properties';
import { trackEvent } from '@/lib/track';

const PRIORITY_BUTTONS: Array<{
  value: ComparePriority;
  label: string;
  icon: AppIconName;
}> = [
  { value: 'Keluarga', label: 'Keluarga', icon: 'users' },
  { value: 'Hunian Nyaman', label: 'Hunian Nyaman', icon: 'home' },
  { value: 'Investasi', label: 'Investasi', icon: 'award' },
  { value: 'Usaha / Bisnis', label: 'Usaha / Bisnis', icon: 'briefcase' },
];

export interface CompareClientProps {
  allProperties: CatalogProperty[];
}

export function CompareClient({ allProperties }: CompareClientProps) {
  const { compareIds, toggleCompare, removeCompare, clearCompare } = useCompare();

  const [priority, setPriority] = useState<ComparePriority>('Keluarga');
  const [analysis, setAnalysis] = useState<CompareAnalysisResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [pickerValue, setPickerValue] = useState('');

  const propertyById = useMemo(
    () => new Map(allProperties.map((p) => [p.id, p])),
    [allProperties],
  );

  const selectedProperties = useMemo(
    () =>
      compareIds
        .map((id) => propertyById.get(id))
        .filter((item): item is CatalogProperty => Boolean(item)),
    [compareIds, propertyById],
  );

  const metrics = useMemo(
    () => computeUnitCompareMetrics(selectedProperties),
    [selectedProperties],
  );

  const metricById = useMemo(
    () => new Map(metrics.map((m) => [m.propertyId, m])),
    [metrics],
  );

  const addableOptions = useMemo<EditorialSelectOption[]>(() => {
    return allProperties
      .filter((prop) => !compareIds.includes(prop.id))
      .map((prop) => ({
        value: prop.id,
        label: prop.title,
        description: `${prop.area} • ${prop.category} • ${formatRupiahHuman(prop.price)}`,
        icon:
          prop.category === 'Apartemen'
            ? 'building'
            : prop.category === 'Ruko'
              ? 'store'
              : prop.category === 'Gudang'
                ? 'warehouse'
                : prop.category === 'Rukan'
                  ? 'briefcase'
                  : prop.category === 'Kavling'
                    ? 'land'
                    : 'home',
      }));
  }, [allProperties, compareIds]);

  const runComparisonAnalysis = useCallback(
    async (units: CatalogProperty[], selectedPriority: ComparePriority) => {
      if (units.length < 2) {
        setAnalysis(null);
        return;
      }

      setAnalyzing(true);
      trackEvent({
        eventType: 'compare_run',
        path: '/bandingkan',
        metadata: {
          priority: selectedPriority,
          unitCount: units.length,
          propertyIds: units.map((u) => u.id),
        },
      });

      try {
        const res = await fetch('/api/ai/compare', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyIds: units.map((u) => u.id),
            priority: selectedPriority,
          }),
        });
        const payload = await res.json();
        if (res.ok && payload?.data) {
          setAnalysis(payload.data as CompareAnalysisResult);
          return;
        }
        // Fallback deterministik langsung di klien jika endpoint rate-limited/gagal sementara
        setAnalysis(buildDeterministicComparison(units, selectedPriority));
      } catch {
        setAnalysis(buildDeterministicComparison(units, selectedPriority));
      } finally {
        setAnalyzing(false);
      }
    },
    [],
  );

  useEffect(() => {
    void runComparisonAnalysis(selectedProperties, priority);
  }, [priority, runComparisonAnalysis, selectedProperties]);

  const handleAddUnit = (propertyId: string) => {
    if (!propertyId) return;
    toggleCompare(propertyId);
    setPickerValue('');
  };

  const handleQuickCompareDefaults = () => {
    const defaults = allProperties
      .filter((p) => p.status === 'Tersedia')
      .slice(0, 2);
    for (const unit of defaults) {
      if (!compareIds.includes(unit.id)) {
        toggleCompare(unit.id);
      }
    }
  };

  return (
    <div className="max-w-[1380px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-5 lg:pt-8 space-y-6">
      {/* Header Halaman */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-[0.08em] text-brand-secondary-text">
            <AppIcon name="scale" size={18} />
            <span>Perbandingan &amp; AI Comparator</span>
          </span>
          <h1 className="mt-1 text-[26px] sm:text-[34px] font-extrabold text-ink-primary leading-tight">
            Bandingkan Properti Pilihan ({selectedProperties.length}/{MAX_COMPARE_ITEMS})
          </h1>
          <p className="mt-1.5 text-[16px] sm:text-[17px] text-ink-secondary max-w-[66ch]">
            Bandingkan spesifikasi, harga per m², dan fasilitas hingga 3 unit secara berdampingan untuk keputusan yang lebih yakin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {selectedProperties.length < MAX_COMPARE_ITEMS &&
          addableOptions.length > 0 ? (
            <div className="w-full sm:w-[320px]">
              <EditorialSelect
                label="Tambah Unit Banding"
                sheetTitle="Pilih Unit untuk Dibandingkan"
                placeholder="Pilih unit properti..."
                value={pickerValue}
                icon="plus"
                options={addableOptions}
                onChange={handleAddUnit}
              />
            </div>
          ) : null}

          {selectedProperties.length > 0 ? (
            <button
              type="button"
              onClick={clearCompare}
              className="min-h-[48px] px-4 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[15px] font-semibold inline-flex items-center gap-2 transition-colors duration-150"
            >
              <AppIcon name="trash" size={18} />
              <span>Hapus Semua</span>
            </button>
          ) : null}
        </div>
      </header>

      {/* State Kosong atau Kurang dari 2 Unit */}
      {selectedProperties.length === 0 ? (
        <div className="py-8">
          <EmptyState
            icon="scale"
            title="Belum Ada Properti yang Dibandingkan"
            description="Pilih 2 hingga 3 properti dari katalog atau langsung coba bandingkan 2 unit populer PIK 1 & PIK 2 sekarang."
            actionLabel="Bandingkan 2 Unit Rekomendasi"
            onAction={handleQuickCompareDefaults}
          />
        </div>
      ) : (
        <>
          {selectedProperties.length === 1 ? (
            <div className="rounded-2xl bg-brand-secondary-soft border border-brand-secondary/40 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <AppIcon
                  name="alert-circle"
                  size={22}
                  className="text-brand-secondary-text mt-0.5"
                />
                <div>
                  <p className="text-[16px] font-bold text-ink-primary">
                    Tambahkan 1 Unit Lagi untuk Mengaktifkan Analisis AI Comparator
                  </p>
                  <p className="text-[14px] text-ink-secondary mt-0.5">
                    Gunakan pemilih &ldquo;Tambah Unit Banding&rdquo; di kanan atas atau pilih unit lain di katalog.
                  </p>
                </div>
              </div>
              <Link
                href="/"
                className="min-h-[48px] px-5 rounded-pill bg-brand-primary text-ink-inverse text-[15px] font-semibold inline-flex items-center justify-center gap-2 shrink-0"
              >
                <AppIcon name="plus" size={18} />
                <span>Pilih dari Katalog</span>
              </Link>
            </div>
          ) : null}

          {/* =========================================================
              1. PANEL ANALISIS AI COMPARATOR (4 PRIORITAS)
             ========================================================= */}
          {selectedProperties.length >= 2 ? (
            <section
              aria-label="Analisis AI Comparator"
              className="rounded-[24px] bg-brand-secondary-soft border border-brand-secondary/35 p-5 sm:p-7 space-y-5"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-[0.08em] text-brand-secondary-text">
                    <AppIcon name="sparkles" size={18} />
                    <span>
                      {analysis?.source === 'ai'
                        ? 'AI Property Comparator'
                        : 'Analisis Objektif Berbasis Data Unit'}
                    </span>
                  </span>
                  <h2 className="mt-1 text-[22px] sm:text-[26px] font-bold text-ink-primary">
                    Pilih Prioritas Utama Pembelian Anda
                  </h2>
                </div>
              </div>

              {/* 4 Pil Prioritas */}
              <div
                role="group"
                aria-label="Prioritas Perbandingan"
                className="grid grid-cols-2 lg:grid-cols-4 gap-2.5"
              >
                {PRIORITY_BUTTONS.map((btn) => {
                  const active = priority === btn.value;
                  return (
                    <button
                      key={btn.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPriority(btn.value)}
                      className={`min-h-[48px] px-4 rounded-pill border-[1.5px] text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
                        active
                          ? 'bg-brand-primary border-brand-primary text-ink-inverse shadow-card'
                          : 'bg-surface border-line-strong text-ink-primary hover:border-brand-secondary'
                      }`}
                    >
                      <AppIcon name={btn.icon} size={18} />
                      <span>{btn.label}</span>
                    </button>
                  );
                })}
              </div>

              {analyzing ? (
                <div className="rounded-2xl bg-surface p-5 space-y-3 animate-pulse">
                  <div className="h-5 w-48 bg-surface-subtle rounded" />
                  <div className="h-4 w-full bg-surface-subtle rounded" />
                  <div className="h-4 w-5/6 bg-surface-subtle rounded" />
                </div>
              ) : analysis ? (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-surface border border-line-subtle p-5 space-y-2.5 shadow-card">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-brand-primary text-ink-inverse text-[13px] font-bold">
                        <AppIcon name="award" size={16} />
                        <span>Rekomendasi untuk {analysis.priority}</span>
                      </span>
                      <span className="text-[15px] font-bold text-brand-secondary-text">
                        {analysis.recommendedTitle}
                      </span>
                    </div>
                    <p className="text-[16px] sm:text-[17px] text-ink-primary leading-[1.6]">
                      {analysis.summary}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {analysis.unitHighlights.map((item) => {
                      const isWinner =
                        item.propertyId === analysis.recommendedPropertyId;
                      return (
                        <div
                          key={item.propertyId}
                          className={`rounded-2xl p-4 bg-surface border ${
                            isWinner
                              ? 'border-brand-secondary shadow-card'
                              : 'border-line-subtle'
                          }`}
                        >
                          <p className="text-[16px] font-bold text-ink-primary leading-snug">
                            {item.title}
                          </p>
                          <p className="mt-2 text-[14px] text-ink-secondary leading-relaxed">
                            <strong className="text-ink-primary">Keunggulan:</strong>{' '}
                            {item.highlight}
                          </p>
                          <p className="mt-1.5 text-[14px] text-ink-muted leading-relaxed">
                            <strong className="text-ink-secondary">Catatan:</strong>{' '}
                            {item.tradeoff}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}

          {/* =========================================================
              2. TABEL PERBANDINGAN 2-3 UNIT (STICKY LEFT-0 + NILAI TERBAIK)
             ========================================================= */}
          <section
            aria-label="Tabel Perbandingan Spesifikasi Properti"
            className="bg-surface rounded-[24px] border border-line-subtle shadow-card overflow-hidden"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line-subtle align-top">
                    <th
                      scope="col"
                      className="sticky left-0 z-20 w-[160px] sm:w-[200px] bg-surface-subtle p-4 text-[14px] font-extrabold uppercase tracking-[0.06em] text-ink-secondary border-r border-line-subtle"
                    >
                      Atribut Unit
                    </th>

                    {selectedProperties.map((prop) => {
                      const m = metricById.get(prop.id);
                      const cover = prop.images[0] || '';
                      return (
                        <th
                          key={prop.id}
                          scope="col"
                          className="p-4 min-w-[230px] bg-surface align-top font-normal border-r last:border-r-0 border-line-subtle"
                        >
                          <div className="space-y-3">
                            <div className="relative aspect-[16/10] w-full rounded-[14px] overflow-hidden bg-surface-subtle">
                              {cover ? (
                                <Image
                                  src={cover}
                                  alt={prop.title}
                                  fill
                                  sizes="300px"
                                  className="object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-ink-muted">
                                  <AppIcon name="home" size={28} />
                                </div>
                              )}
                              {m?.isBestValue && selectedProperties.length >= 2 ? (
                                <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-pill bg-brand-secondary text-white text-[12px] font-bold shadow-card">
                                  <AppIcon name="award" size={14} />
                                  <span>Nilai Terbaik</span>
                                </span>
                              ) : null}
                            </div>

                            {/* Judul (19-20px bold) > Harga (17px semibold tabular-nums) */}
                            <div>
                              <p className="text-[12px] font-bold text-brand-secondary-text">
                                {prop.area} • {prop.category}
                              </p>
                              <h3 className="mt-1 text-[19px] font-bold text-ink-primary leading-[1.3] line-clamp-2">
                                <Link
                                  href={`/properti/${prop.slug}`}
                                  className="hover:text-brand-secondary-text"
                                >
                                  {prop.title}
                                </Link>
                              </h3>
                              <p className="mt-1 text-[17px] font-semibold text-brand-secondary-text tabular-nums">
                                {formatRupiahHuman(prop.price)}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeCompare(prop.id)}
                              className="min-h-[44px] px-3.5 rounded-pill border border-line-strong bg-surface hover:bg-surface-subtle text-ink-secondary text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors duration-150"
                            >
                              <AppIcon name="close" size={16} />
                              <span>Hapus dari Daftar</span>
                            </button>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                <tbody className="divide-y divide-line-subtle text-[15px]">
                  {/* Status */}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface-subtle p-4 font-bold text-ink-primary border-r border-line-subtle"
                    >
                      Status Unit
                    </th>
                    {selectedProperties.map((prop) => (
                      <td
                        key={prop.id}
                        className="p-4 border-r last:border-r-0 border-line-subtle"
                      >
                        <StatusBadge status={prop.status} />
                      </td>
                    ))}
                  </tr>

                  {/* Harga per m2 (Highlight Nilai Terbaik) */}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface-subtle p-4 font-bold text-ink-primary border-r border-line-subtle"
                    >
                      Harga per m²
                    </th>
                    {selectedProperties.map((prop) => {
                      const m = metricById.get(prop.id);
                      const highlight =
                        Boolean(m?.isBestValue) &&
                        selectedProperties.length >= 2;
                      return (
                        <td
                          key={prop.id}
                          className={`p-4 tabular-nums border-r last:border-r-0 border-line-subtle ${
                            highlight ? 'bg-brand-secondary-soft/75' : ''
                          }`}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-extrabold text-ink-primary text-[16px]">
                              Rp {(m?.pricePerSqm ?? 0).toLocaleString('id-ID')}{' '}
                              / m²
                            </span>
                            <span className="text-[12px] font-semibold text-ink-muted">
                              ({m?.basisLabel ?? 'LT'})
                            </span>
                          </div>
                          {highlight ? (
                            <span className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-pill bg-brand-secondary text-white text-[12px] font-bold">
                              <AppIcon name="award" size={14} />
                              <span>Nilai Terbaik</span>
                            </span>
                          ) : null}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Kawasan & Cluster */}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface-subtle p-4 font-bold text-ink-primary border-r border-line-subtle"
                    >
                      Kawasan &amp; Cluster
                    </th>
                    {selectedProperties.map((prop) => (
                      <td
                        key={prop.id}
                        className="p-4 text-ink-secondary font-medium border-r last:border-r-0 border-line-subtle"
                      >
                        {prop.clusterName} ({prop.area})
                      </td>
                    ))}
                  </tr>

                  {/* Luas Tanah */}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface-subtle p-4 font-bold text-ink-primary border-r border-line-subtle"
                    >
                      Luas Tanah (LT)
                    </th>
                    {selectedProperties.map((prop) => (
                      <td
                        key={prop.id}
                        className="p-4 font-semibold text-ink-primary tabular-nums border-r last:border-r-0 border-line-subtle"
                      >
                        {prop.landArea.toLocaleString('id-ID')} m²
                      </td>
                    ))}
                  </tr>

                  {/* Luas Bangunan */}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface-subtle p-4 font-bold text-ink-primary border-r border-line-subtle"
                    >
                      Luas Bangunan (LB)
                    </th>
                    {selectedProperties.map((prop) => (
                      <td
                        key={prop.id}
                        className="p-4 font-semibold text-ink-primary tabular-nums border-r last:border-r-0 border-line-subtle"
                      >
                        {prop.category === 'Kavling' || prop.buildingArea === null
                          ? '—'
                          : `${prop.buildingArea.toLocaleString('id-ID')} m²`}
                      </td>
                    ))}
                  </tr>

                  {/* Jumlah Lantai */}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface-subtle p-4 font-bold text-ink-primary border-r border-line-subtle"
                    >
                      Jumlah Lantai
                    </th>
                    {selectedProperties.map((prop) => (
                      <td
                        key={prop.id}
                        className="p-4 font-semibold text-ink-primary tabular-nums border-r last:border-r-0 border-line-subtle"
                      >
                        {prop.category === 'Kavling' || prop.floors === null
                          ? '—'
                          : `${prop.floors} Lantai`}
                      </td>
                    ))}
                  </tr>

                  {/* Kamar Tidur */}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface-subtle p-4 font-bold text-ink-primary border-r border-line-subtle"
                    >
                      Kamar Tidur (KT)
                    </th>
                    {selectedProperties.map((prop) => (
                      <td
                        key={prop.id}
                        className="p-4 font-semibold text-ink-primary tabular-nums border-r last:border-r-0 border-line-subtle"
                      >
                        {prop.bedrooms === null ? '—' : `${prop.bedrooms} KT`}
                      </td>
                    ))}
                  </tr>

                  {/* Kamar Mandi */}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface-subtle p-4 font-bold text-ink-primary border-r border-line-subtle"
                    >
                      Kamar Mandi (KM)
                    </th>
                    {selectedProperties.map((prop) => (
                      <td
                        key={prop.id}
                        className="p-4 font-semibold text-ink-primary tabular-nums border-r last:border-r-0 border-line-subtle"
                      >
                        {prop.bathrooms === null ? '—' : `${prop.bathrooms} KM`}
                      </td>
                    ))}
                  </tr>

                  {/* Kondisi */}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface-subtle p-4 font-bold text-ink-primary border-r border-line-subtle"
                    >
                      Kondisi Unit
                    </th>
                    {selectedProperties.map((prop) => (
                      <td
                        key={prop.id}
                        className="p-4 text-ink-secondary font-medium border-r last:border-r-0 border-line-subtle"
                      >
                        {prop.condition}
                      </td>
                    ))}
                  </tr>

                  {/* Fasilitas */}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface-subtle p-4 font-bold text-ink-primary align-top border-r border-line-subtle"
                    >
                      Fasilitas Utama
                    </th>
                    {selectedProperties.map((prop) => (
                      <td
                        key={prop.id}
                        className="p-4 align-top border-r last:border-r-0 border-line-subtle"
                      >
                        <ul className="space-y-1.5">
                          {prop.facilities.slice(0, 5).map((fac) => (
                            <li
                              key={fac}
                              className="flex items-start gap-2 text-[14px] text-ink-secondary"
                            >
                              <AppIcon
                                name="check-circle"
                                size={16}
                                className="text-brand-secondary-text mt-0.5"
                              />
                              <span>{fac}</span>
                            </li>
                          ))}
                        </ul>
                      </td>
                    ))}
                  </tr>

                  {/* Aksi */}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface-subtle p-4 font-bold text-ink-primary border-r border-line-subtle"
                    >
                      Langkah Selanjutnya
                    </th>
                    {selectedProperties.map((prop) => (
                      <td
                        key={prop.id}
                        className="p-4 border-r last:border-r-0 border-line-subtle"
                      >
                        <div className="space-y-2">
                          <Link
                            href={`/properti/${prop.slug}`}
                            className="w-full min-h-[48px] px-4 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-150"
                          >
                            <AppIcon name="eye" size={18} />
                            <span>Lihat Detail Unit</span>
                          </Link>

                          {prop.status === 'Tersedia' ? (
                            <Link
                              href={`/properti/${prop.slug}/survei`}
                              className="w-full min-h-[48px] px-4 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-150"
                            >
                              <AppIcon name="calendar" size={18} />
                              <span>Jadwalkan Survei</span>
                            </Link>
                          ) : null}
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
