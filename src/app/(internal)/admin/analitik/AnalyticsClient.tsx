'use client';

import { useCallback, useState } from 'react';
import { AppIcon, type AppIconName } from '@/components/AppIcon';
import {
  EditorialSelect,
  type EditorialSelectOption,
} from '@/components/EditorialSelect';
import { StatusBadge } from '@/components/StatusBadge';
import type { AnalyticsRange } from '@/lib/analytics-engine';
import type {
  AnalyticsCsvSection,
  FullAnalyticsPayload,
  StrategicAiBriefResult,
} from '@/lib/analytics-insights';
import { AnalyticsCustomerTab } from './AnalyticsCustomerTab';
import { AnalyticsSalesTab } from './AnalyticsSalesTab';
import { AnalyticsSeoTab } from './AnalyticsSeoTab';
import { AnalyticsTrafficTab } from './AnalyticsTrafficTab';
import { ImprovementActionList } from './DiagnosticCard';

type AnalyticsTabId = 'executive' | 'traffic' | 'customer' | 'seo' | 'sales';

const RANGE_OPTIONS: EditorialSelectOption[] = [
  { value: '7d', label: '7 Hari Terakhir', description: 'Evaluasi mingguan cepat', icon: 'clock' },
  { value: '30d', label: '30 Hari Terakhir', description: 'Siklus bulanan standar', icon: 'calendar' },
  { value: '90d', label: '90 Hari Terakhir', description: 'Tren kuartalan pasar PIK', icon: 'chart' },
  { value: 'all', label: 'Semua Waktu', description: 'Akumulasi seluruh data', icon: 'layers' },
];

const ANALYTICS_TABS: Array<{
  id: AnalyticsTabId;
  label: string;
  icon: AppIconName;
  csvSection: AnalyticsCsvSection;
}> = [
  { id: 'executive', label: 'Ringkasan Eksekutif', icon: 'dashboard', csvSection: 'all' },
  { id: 'traffic', label: 'Traffic & Kunjungan', icon: 'trending-up', csvSection: 'traffic' },
  { id: 'customer', label: 'Customer & Pasar', icon: 'users', csvSection: 'customer' },
  { id: 'seo', label: 'Audit SEO', icon: 'search', csvSection: 'seo' },
  { id: 'sales', label: 'Penjualan & CRM', icon: 'award', csvSection: 'sales' },
];

export interface AnalyticsClientProps {
  initialData: FullAnalyticsPayload;
}

export function AnalyticsClient({ initialData }: AnalyticsClientProps) {
  const [data, setData] = useState<FullAnalyticsPayload>(initialData);
  const [range, setRange] = useState<AnalyticsRange>(initialData.range);
  const [activeTab, setActiveTab] = useState<AnalyticsTabId>('executive');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [aiBrief, setAiBrief] = useState<StrategicAiBriefResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const fetchAnalytics = useCallback(async (nextRange: AnalyticsRange) => {
    setRange(nextRange);
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch(
        `/api/admin/analytics?range=${encodeURIComponent(nextRange)}`,
        { cache: 'no-store' },
      );
      const payload = await res.json();
      if (!res.ok || !payload?.data) {
        throw new Error(
          payload?.error || 'Gagal memuat data analitik dari server.',
        );
      }
      setData(payload.data as FullAnalyticsPayload);
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : 'Terjadi gangguan jaringan saat memuat analitik.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const handleGenerateAiBrief = async () => {
    if (aiLoading) return;
    setAiLoading(true);
    setAiError(null);

    try {
      const res = await fetch('/api/admin/analytics/ai-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ range }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.data) {
        throw new Error(
          payload?.error || 'Gagal menyusun narasi strategi 30 hari.',
        );
      }
      setAiBrief(payload.data as StrategicAiBriefResult);
      setActiveTab('executive');
    } catch (error) {
      setAiError(
        error instanceof Error
          ? error.message
          : 'Gagal menghubungi layanan narasi strategi.',
      );
    } finally {
      setAiLoading(false);
    }
  };

  const activeTabMeta =
    ANALYTICS_TABS.find((t) => t.id === activeTab) ?? ANALYTICS_TABS[0];
  const csvExportHref = `/api/admin/analytics/export?range=${encodeURIComponent(range)}&section=${encodeURIComponent(activeTabMeta.csvSection)}`;

  const pillarScoreCards: Array<{
    tab: AnalyticsTabId;
    label: string;
    score: number;
    status: string;
    icon: AppIconName;
    highlight: string;
  }> = [
    {
      tab: 'traffic',
      label: 'Traffic & Kunjungan',
      score: data.diagnostics.traffic.score,
      status: data.diagnostics.traffic.status,
      icon: 'trending-up',
      highlight: `${data.traffic.totalViews.toLocaleString('id-ID')} views • ${data.traffic.totalWaCsClicks} klik WA CS`,
    },
    {
      tab: 'customer',
      label: 'Customer & Pasar',
      score: data.diagnostics.customer.score,
      status: data.diagnostics.customer.status,
      icon: 'users',
      highlight: `PIK 2 ${data.customer.areaInterest.pik2Percent}% • ${data.customer.promoOptInCount} opt-in`,
    },
    {
      tab: 'seo',
      label: 'Audit SEO',
      score: data.diagnostics.seo.score,
      status: data.diagnostics.seo.status,
      icon: 'search',
      highlight: `Rata-rata ${data.seo.averageScore}/100 (${data.seo.healthyUnits}/${data.seo.totalUnits} sehat)`,
    },
    {
      tab: 'sales',
      label: 'Penjualan & CRM',
      score: data.diagnostics.sales.score,
      status: data.diagnostics.sales.status,
      icon: 'award',
      highlight: `${data.sales.closedCount} Closed • ${data.sales.staleLeads.length} lead >24 jam`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Pusat Analitik */}
      <header className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-brand-secondary-text">
            Pusat Pengambilan Keputusan • Khusus Admin
          </p>
          <h1 className="mt-1 text-[26px] sm:text-[32px] font-extrabold text-ink-primary leading-tight">
            Analitik &amp; Pertumbuhan Bisnis
          </h1>
          <p className="mt-1 text-[16px] text-ink-secondary">
            Diagnosis otomatis performa traffic, permintaan pembeli, kesehatan SEO, dan penjualan Oxa Noble PIK 1 &amp; PIK 2.
          </p>
        </div>

        {/* Kontrol Periode, Ekspor CSV, Cetak PDF, Narasi AI */}
        <div className="no-print flex flex-wrap items-center gap-2.5">
          <div className="w-full sm:w-[230px]">
            <EditorialSelect
              label="Periode Data"
              sheetTitle="Pilih Periode Analitik"
              value={range}
              icon="calendar"
              options={RANGE_OPTIONS}
              onChange={(val) => void fetchAnalytics(val as AnalyticsRange)}
            />
          </div>

          <a
            href={csvExportHref}
            className="min-h-[48px] px-4 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
          >
            <AppIcon name="download" size={18} />
            <span>Unduh CSV</span>
          </a>

          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[48px] px-4 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
          >
            <AppIcon name="printer" size={18} />
            <span>Cetak / Simpan PDF</span>
          </button>

          <button
            type="button"
            disabled={aiLoading}
            onClick={() => void handleGenerateAiBrief()}
            className="min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover disabled:bg-surface-subtle disabled:text-ink-muted text-ink-inverse text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
          >
            <AppIcon name="sparkles" size={18} />
            <span>
              {aiLoading ? 'Menyusun Strategi...' : 'Buat Narasi Strategi AI'}
            </span>
          </button>
        </div>
      </header>

      {/* Bar 5 Tab Fokus */}
      <nav
        role="tablist"
        aria-label="Tab Pusat Analitik"
        className="no-print flex items-center gap-2 overflow-x-auto pb-1 border-b border-line-subtle"
      >
        {ANALYTICS_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[48px] px-4 rounded-pill border-[1.5px] text-[15px] font-semibold inline-flex items-center gap-2 shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
                active
                  ? 'bg-brand-primary border-brand-primary text-ink-inverse shadow-card'
                  : 'bg-surface border-line-subtle text-ink-primary hover:border-brand-secondary'
              }`}
            >
              <AppIcon name={tab.icon} size={18} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Error State dengan Tombol Muat Ulang */}
      {errorMsg ? (
        <div
          role="alert"
          className="rounded-2xl bg-[var(--danger-soft)]/45 border border-[var(--danger-primary)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AppIcon
              name="alert-circle"
              size={22}
              className="text-[var(--danger-primary)] mt-0.5"
            />
            <div>
              <p className="text-[17px] font-bold text-ink-primary">
                Gagal Memuat Analitik
              </p>
              <p className="text-[15px] text-ink-secondary">{errorMsg}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void fetchAnalytics(range)}
            className="min-h-[48px] px-5 rounded-pill bg-brand-primary text-ink-inverse text-[15px] font-semibold shrink-0"
          >
            Muat Ulang
          </button>
        </div>
      ) : null}

      {aiError ? (
        <div
          role="alert"
          className="rounded-2xl bg-[var(--danger-soft)]/45 border border-[var(--danger-primary)] px-4 py-3 text-[14px] font-semibold text-[var(--danger-primary)]"
        >
          {aiError}
        </div>
      ) : null}

      {/* Loading Skeleton saat ganti periode */}
      {loading ? (
        <div aria-busy="true" className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-[146px] rounded-[22px] bg-surface-subtle animate-pulse"
              />
            ))}
          </div>
          <div className="h-[320px] rounded-[24px] bg-surface-subtle animate-pulse" />
        </div>
      ) : (
        <>
          {/* TAB 1: RINGKASAN EKSEKUTIF */}
          {activeTab === 'executive' ? (
            <div className="space-y-6">
              {/* Panel Narasi Strategi AI 30 Hari (tampil setelah digenerate) */}
              {aiBrief ? (
                <section
                  aria-label="Rencana Aksi Strategis 30 Hari"
                  className="print-avoid-break rounded-[24px] bg-brand-secondary-soft border border-brand-secondary/45 p-5 sm:p-7 space-y-5 shadow-card"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-brand-primary text-ink-inverse text-[12px] font-bold">
                        <AppIcon name="sparkles" size={14} />
                        <span>
                          {aiBrief.source === 'ai'
                            ? 'Narasi Strategi AI 30 Hari'
                            : 'Rencana Strategis Terstruktur (Fallback Analitik)'}
                        </span>
                      </span>
                      <h2 className="mt-2 text-[22px] sm:text-[25px] font-extrabold text-ink-primary leading-snug">
                        {aiBrief.headline}
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => setAiBrief(null)}
                      className="no-print min-h-[44px] px-4 rounded-pill border border-line-strong bg-surface text-ink-primary text-[14px] font-semibold inline-flex items-center gap-1.5 shrink-0"
                    >
                      <AppIcon name="close" size={16} />
                      <span>Tutup Panel</span>
                    </button>
                  </div>

                  <p className="text-[16px] text-ink-primary leading-[1.6]">
                    {aiBrief.executiveSummary}
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {aiBrief.weeklyPlan.map((plan) => (
                      <div
                        key={plan.week}
                        className="p-4 rounded-2xl bg-surface border border-line-subtle space-y-2"
                      >
                        <p className="text-[16px] font-extrabold text-ink-primary">
                          {plan.week}
                        </p>
                        <p className="text-[13px] font-bold text-brand-secondary-text">
                          Fokus: {plan.focus}
                        </p>
                        <ul className="space-y-1.5 text-[14px] text-ink-secondary">
                          {plan.actions.map((act, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <AppIcon
                                name="check"
                                size={16}
                                className="text-brand-secondary-text mt-0.5"
                              />
                              <span>{act}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>

                  <div className="p-4 rounded-2xl bg-surface border border-line-subtle">
                    <p className="text-[14px] font-extrabold uppercase tracking-[0.06em] text-brand-secondary-text mb-2">
                      Target KPI 30 Hari Ke Depan
                    </p>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[15px] font-semibold text-ink-primary">
                      {aiBrief.kpiTargets.map((target, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <AppIcon
                            name="award"
                            size={18}
                            className="text-brand-secondary-text mt-0.5"
                          />
                          <span>{target}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>
              ) : null}

              {/* Banner Skor Kesehatan Eksekutif */}
              <section className="print-avoid-break rounded-[24px] bg-brand-primary text-ink-inverse p-6 sm:p-8 shadow-floating flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-3 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <StatusBadge status={data.diagnostics.executive.status} />
                    <span className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#E3C19C]">
                      Ringkasan Eksekutif Periode {range.toUpperCase()}
                    </span>
                  </div>
                  <h2 className="text-[24px] sm:text-[30px] font-extrabold leading-tight">
                    Skor Kesehatan Bisnis: {data.diagnostics.executive.overallScore}/100
                  </h2>
                  <p className="text-[16px] sm:text-[17px] text-white/90 leading-[1.6]">
                    {data.diagnostics.executive.situationSummary}
                  </p>
                </div>

                <div className="shrink-0 p-5 rounded-2xl bg-white/10 border border-white/15 text-center min-w-[170px]">
                  <span className="block text-[12px] font-bold uppercase tracking-[0.08em] text-[#E3C19C]">
                    Indeks Kesehatan
                  </span>
                  <span className="mt-1 block text-[46px] font-extrabold tabular-nums leading-none">
                    {data.diagnostics.executive.overallScore}
                  </span>
                  <span className="mt-1 block text-[13px] text-white/75">
                    skala 0 – 100
                  </span>
                </div>
              </section>

              {/* 4 Kartu Skor Kesehatan Pilar (Klik langsung loncat ke tab terkait) */}
              <section
                aria-label="Skor 4 Pilar Bisnis"
                className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
              >
                {pillarScoreCards.map((card) => (
                  <button
                    key={card.tab}
                    type="button"
                    onClick={() => setActiveTab(card.tab)}
                    className="print-avoid-break text-left bg-surface rounded-[22px] border border-line-subtle hover:border-brand-secondary shadow-card hover:shadow-card-hover p-5 flex flex-col justify-between gap-4 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="w-11 h-11 rounded-xl bg-brand-secondary-soft text-brand-secondary-text flex items-center justify-center shrink-0">
                        <AppIcon name={card.icon} size={22} />
                      </span>
                      <StatusBadge status={card.status} />
                    </div>

                    <div>
                      <p className="text-[15px] font-bold text-ink-secondary">
                        {card.label}
                      </p>
                      <p className="mt-1 text-[34px] font-extrabold text-ink-primary tabular-nums leading-none">
                        {card.score}
                        <span className="text-[15px] font-semibold text-ink-muted">
                          /100
                        </span>
                      </p>
                      <p className="mt-2 text-[13px] font-medium text-ink-muted tabular-nums">
                        {card.highlight}
                      </p>
                    </div>

                    <span className="no-print inline-flex items-center gap-1 text-[13px] font-bold text-brand-secondary-text">
                      <span>Buka detail tab</span>
                      <AppIcon name="arrow-right" size={15} />
                    </span>
                  </button>
                ))}
              </section>

              {/* Kekuatan Utama + Top Aksi Prioritas Minggu Ini */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <article className="print-avoid-break lg:col-span-4 bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6 space-y-4">
                  <div className="flex items-center gap-2 text-[var(--status-available-text)]">
                    <AppIcon name="check-circle" size={22} />
                    <h3 className="text-[20px] font-bold text-ink-primary">
                      Yang Sudah Berjalan Baik
                    </h3>
                  </div>

                  <ul className="space-y-3">
                    {data.diagnostics.executive.strengths.map((item, idx) => (
                      <li
                        key={idx}
                        className="p-3.5 rounded-xl bg-surface-subtle text-[15px] text-ink-primary leading-[1.55] flex items-start gap-2.5"
                      >
                        <AppIcon
                          name="check"
                          size={18}
                          className="text-[var(--status-available-text)] mt-0.5"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </article>

                <article className="lg:col-span-8 bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6 space-y-4">
                  <div>
                    <h3 className="text-[20px] font-bold text-ink-primary">
                      Daftar Top Aksi Prioritas Minggu Ini (P0 &rarr; P2)
                    </h3>
                    <p className="text-[14px] text-ink-muted mt-0.5">
                      Klik tombol di kanan setiap temuan untuk langsung mengeksekusi perbaikan.
                    </p>
                  </div>

                  <ImprovementActionList
                    items={data.diagnostics.executive.topImprovements}
                  />
                </article>
              </section>
            </div>
          ) : null}

          {activeTab === 'traffic' ? (
            <AnalyticsTrafficTab
              traffic={data.traffic}
              diagnostic={data.diagnostics.traffic}
            />
          ) : null}

          {activeTab === 'customer' ? (
            <AnalyticsCustomerTab
              customer={data.customer}
              diagnostic={data.diagnostics.customer}
            />
          ) : null}

          {activeTab === 'seo' ? (
            <AnalyticsSeoTab
              seo={data.seo}
              diagnostic={data.diagnostics.seo}
            />
          ) : null}

          {activeTab === 'sales' ? (
            <AnalyticsSalesTab
              sales={data.sales}
              diagnostic={data.diagnostics.sales}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
