'use client';

import Link from 'next/link';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppIcon, type AppIconName } from '@/components/AppIcon';
import { EmptyState } from '@/components/EmptyState';
import { StatusBadge } from '@/components/StatusBadge';
import type { TrafficAnalyticsData } from '@/lib/analytics-engine';
import type { PillarDiagnostic } from '@/lib/analytics-insights';
import { WIB_DAYS, WIB_TIME_BLOCKS } from '@/lib/analytics-intelligence';
import { formatRupiahHuman, formatRupiahShort } from '@/lib/format';
import { DiagnosticCard } from './DiagnosticCard';

export interface AnalyticsTrafficTabProps {
  traffic: TrafficAnalyticsData;
  diagnostic: PillarDiagnostic;
}

function DeltaPill({ value }: { value: number | null }) {
  if (value === null) {
    return (
      <span className="text-[12px] font-semibold text-ink-muted">
        Pembanding periode belum tersedia
      </span>
    );
  }
  const positive = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-1 text-[13px] font-bold tabular-nums ${
        positive
          ? 'text-[var(--status-available-text)]'
          : 'text-[var(--danger-primary)]'
      }`}
    >
      <AppIcon name={positive ? 'trending-up' : 'trending-down'} size={15} />
      <span>
        {positive ? '+' : ''}
        {value}% vs periode lalu
      </span>
    </span>
  );
}

export function AnalyticsTrafficTab({
  traffic,
  diagnostic,
}: AnalyticsTrafficTabProps) {
  const kpis: Array<{
    label: string;
    value: string;
    icon: AppIconName;
    delta: number | null;
    subtext?: string;
  }> = [
    {
      label: 'Total Views',
      value: traffic.totalViews.toLocaleString('id-ID'),
      icon: 'eye',
      delta: traffic.comparison.viewsChangePercent,
      subtext: `${traffic.totalPropertyViews.toLocaleString('id-ID')} kunjungan detail unit`,
    },
    {
      label: 'Pengunjung Unik',
      value: traffic.uniqueVisitors.toLocaleString('id-ID'),
      icon: 'users',
      delta: traffic.comparison.uniqueVisitorsChangePercent,
      subtext: 'Estimasi hash anonim harian',
    },
    {
      label: 'Klik WA CS',
      value: traffic.totalWaCsClicks.toLocaleString('id-ID'),
      icon: 'whatsapp',
      delta: traffic.comparison.waClicksChangePercent,
      subtext: `+ ${traffic.totalWaAdminClicks} klik WA Admin navbar`,
    },
    {
      label: 'Rasio Minat (Inquiry)',
      value: `${traffic.overallInquiryRate}%`,
      icon: 'trending-up',
      delta: null,
      subtext: 'Klik WA CS dibagi kunjungan unit',
    },
  ];

  return (
    <div className="space-y-6">
      {/* 4 KPI Traffic */}
      <section
        aria-label="Ringkasan Kunjungan"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {kpis.map((kpi) => (
          <article
            key={kpi.label}
            className="print-avoid-break bg-surface rounded-[22px] border border-line-subtle shadow-card p-5 flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[14px] font-bold text-ink-secondary">
                {kpi.label}
              </p>
              <span className="w-10 h-10 rounded-xl bg-brand-secondary-soft text-brand-secondary-text flex items-center justify-center shrink-0">
                <AppIcon name={kpi.icon} size={20} />
              </span>
            </div>
            <div>
              <p className="text-[32px] font-extrabold text-ink-primary tabular-nums leading-none">
                {kpi.value}
              </p>
              {kpi.subtext ? (
                <p className="mt-1.5 text-[13px] font-medium text-ink-muted tabular-nums">
                  {kpi.subtext}
                </p>
              ) : null}
              <div className="mt-2">
                <DeltaPill value={kpi.delta} />
              </div>
            </div>
          </article>
        ))}
      </section>

      {/* Grafik Tren Harian (Views vs Klik WA) */}
      <section className="print-avoid-break bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6">
        <div className="mb-4">
          <h3 className="text-[20px] font-bold text-ink-primary">
            Tren Harian Kunjungan vs Klik WhatsApp
          </h3>
          <p className="text-[14px] text-ink-muted mt-0.5">
            Pantau efektivitas promosi harian dari total tayangan halaman menuju aksi klik WhatsApp.
          </p>
        </div>

        {traffic.dailyTrend.length === 0 ? (
          <EmptyState
            icon="chart"
            title="Belum Ada Tren Kunjungan"
            description="Data harian akan tampil otomatis setelah pengunjung mulai menelusuri katalog properti."
          />
        ) : (
          <div className="w-full h-[310px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={traffic.dailyTrend}
                margin={{ top: 8, right: 16, left: -12, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="oxnbViewsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1F1C18" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#1F1C18" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="oxnbWaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#A67C52" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#A67C52" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E1DCD2" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#433D36', fontSize: 12, fontWeight: 600 }}
                  axisLine={{ stroke: '#E1DCD2' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#625A50', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E1DCD2',
                    borderRadius: '14px',
                    fontSize: '13px',
                    fontWeight: 600,
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: '13px', fontWeight: 600, paddingTop: '8px' }}
                />
                <Area
                  type="monotone"
                  dataKey="views"
                  name="Total Views"
                  stroke="#1F1C18"
                  strokeWidth={2.25}
                  fill="url(#oxnbViewsFill)"
                />
                <Area
                  type="monotone"
                  dataKey="waClicks"
                  name="Klik WhatsApp"
                  stroke="#A67C52"
                  strokeWidth={2.25}
                  fill="url(#oxnbWaFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Sumber Kunjungan & Pembagian Perangkat */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <article className="print-avoid-break lg:col-span-7 bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-[20px] font-bold text-ink-primary">
              Sumber Kunjungan (Akuisisi)
            </h3>
            <p className="text-[14px] text-ink-muted mt-0.5">
              Pembagian traffic berdasarkan mesin pencari, kampanye media sosial/UTM, direct, dan rujukan.
            </p>
          </div>

          <div className="space-y-3.5">
            {traffic.sources.map((src) => (
              <div key={src.key} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[15px]">
                  <span className="font-semibold text-ink-primary">
                    {src.label}
                  </span>
                  <span className="font-bold text-ink-primary tabular-nums">
                    {src.count.toLocaleString('id-ID')} ({src.percent}%)
                  </span>
                </div>
                <div className="h-3 w-full rounded-pill bg-surface-subtle overflow-hidden">
                  <div
                    style={{ width: `${Math.min(100, src.percent)}%` }}
                    className={`h-full rounded-pill ${
                      src.key === 'organic'
                        ? 'bg-brand-primary'
                        : src.key === 'social'
                          ? 'bg-brand-secondary'
                          : 'bg-ink-muted/70'
                    }`}
                  />
                </div>
              </div>
            ))}
          </div>
        </article>

        <article className="print-avoid-break lg:col-span-5 bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <h3 className="text-[20px] font-bold text-ink-primary">
              Perangkat Pengunjung
            </h3>
            <p className="text-[14px] text-ink-muted mt-0.5">
              Perbandingan akses melalui Ponsel (Android/iOS) vs Komputer Desktop.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-brand-primary text-ink-inverse space-y-1">
              <div className="flex items-center gap-2 text-[#E3C19C]">
                <AppIcon name="phone" size={18} />
                <span className="text-[13px] font-bold">Ponsel (Mobile)</span>
              </div>
              <p className="text-[30px] font-extrabold tabular-nums leading-tight">
                {traffic.devices.mobilePercent}%
              </p>
              <p className="text-[13px] text-white/80 tabular-nums">
                {traffic.devices.mobile.toLocaleString('id-ID')} tayangan
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-surface-subtle text-ink-primary space-y-1">
              <div className="flex items-center gap-2 text-brand-secondary-text">
                <AppIcon name="dashboard" size={18} />
                <span className="text-[13px] font-bold">Desktop PC</span>
              </div>
              <p className="text-[30px] font-extrabold tabular-nums leading-tight">
                {traffic.devices.desktopPercent}%
              </p>
              <p className="text-[13px] text-ink-muted tabular-nums">
                {traffic.devices.desktop.toLocaleString('id-ID')} tayangan
              </p>
            </div>
          </div>

          <p className="text-[14px] text-ink-secondary">
            Seluruh halaman publik memakai tombol minimal 48px dan Bottom Dock agar nyaman untuk pengunjung ponsel usia 45–65+.
          </p>
        </article>
      </section>

      {/* Tabel Performa per Unit */}
      <section className="bg-surface rounded-[24px] border border-line-subtle shadow-card overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-line-subtle">
          <h3 className="text-[20px] font-bold text-ink-primary">
            Performa per Unit Properti
          </h3>
          <p className="text-[14px] text-ink-muted mt-0.5">
            Unit dengan tanda <strong>Perlu Perhatian</strong> memiliki kunjungan tinggi (&ge;15) namun klik WA CS masih rendah.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left border-collapse">
            <thead>
              <tr className="bg-surface-subtle border-b border-line-subtle text-[13px] font-extrabold uppercase tracking-[0.05em] text-ink-secondary">
                <th className="p-4">Unit Properti</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Views</th>
                <th className="p-4 text-right">Klik WA CS</th>
                <th className="p-4 text-right">Favorit</th>
                <th className="p-4 text-right">Rasio Minat</th>
                <th className="p-4 text-right no-print">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle text-[15px]">
              {traffic.unitPerformance.map((unit) => (
                <tr
                  key={unit.propertyId}
                  className={
                    unit.highViewLowInquiry
                      ? 'bg-[var(--status-pending-bg)]/35'
                      : 'hover:bg-canvas/60'
                  }
                >
                  <td className="p-4">
                    <p className="font-bold text-ink-primary">{unit.title}</p>
                    <p className="text-[13px] text-ink-muted tabular-nums">
                      {unit.area} • {unit.category} • {formatRupiahShort(unit.price)}
                    </p>
                    {unit.highViewLowInquiry ? (
                      <div className="mt-1.5">
                        <StatusBadge
                          status="Perlu Perhatian"
                          customLabel="Traffic Tinggi, Klik WA Rendah"
                        />
                      </div>
                    ) : null}
                  </td>
                  <td className="p-4 whitespace-nowrap">
                    <StatusBadge status={unit.status} />
                  </td>
                  <td className="p-4 text-right font-bold tabular-nums text-ink-primary">
                    {unit.views.toLocaleString('id-ID')}
                  </td>
                  <td className="p-4 text-right font-bold tabular-nums text-ink-primary">
                    {unit.waClicks.toLocaleString('id-ID')}
                  </td>
                  <td className="p-4 text-right font-semibold tabular-nums text-ink-secondary">
                    {unit.favoritesCount.toLocaleString('id-ID')}
                  </td>
                  <td className="p-4 text-right font-bold tabular-nums text-brand-secondary-text">
                    {unit.inquiryRate}%
                  </td>
                  <td className="p-4 text-right whitespace-nowrap no-print">
                    <Link
                      href={unit.actionHref}
                      className="min-h-[44px] px-4 rounded-pill border border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[13px] font-semibold inline-flex items-center gap-1.5"
                    >
                      <AppIcon name="edit" size={15} />
                      <span>Tinjau Unit</span>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modul 3: Atribusi Kanal -> Lead -> Survei -> Closing (Campaign ROI) */}
      {traffic.campaignRoi && traffic.campaignRoi.length > 0 ? (
        <section className="print-avoid-break bg-surface rounded-[24px] border border-line-subtle shadow-card overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-line-subtle">
            <h3 className="text-[20px] font-bold text-ink-primary">
              Atribusi Kanal &rarr; Lead &rarr; Closing (Campaign ROI)
            </h3>
            <p className="text-[14px] text-ink-muted mt-0.5">
              Bandingkan kunjungan, prospek masuk, jadwal survei, hingga nilai transaksi Closed per sumber traffic.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left border-collapse">
              <thead>
                <tr className="bg-surface-subtle border-b border-line-subtle text-[13px] font-extrabold uppercase tracking-[0.05em] text-ink-secondary">
                  <th className="p-4">Kanal Traffic</th>
                  <th className="p-4 text-right">Views</th>
                  <th className="p-4 text-right">Leads</th>
                  <th className="p-4 text-right">Survei</th>
                  <th className="p-4 text-right">Closed</th>
                  <th className="p-4 text-right">Nilai Closed</th>
                  <th className="p-4 text-right">Lead &rarr; Close</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle text-[15px]">
                {traffic.campaignRoi.map((row) => (
                  <tr
                    key={row.channelKey}
                    className={
                      row.isVanityTraffic
                        ? 'bg-[var(--status-pending-bg)]/30'
                        : 'hover:bg-canvas/60'
                    }
                  >
                    <td className="p-4">
                      <p className="font-bold text-ink-primary">{row.label}</p>
                      {row.isVanityTraffic ? (
                        <div className="mt-1">
                          <StatusBadge
                            status="Perlu Perhatian"
                            customLabel="Vanity Traffic (0 Closing)"
                          />
                        </div>
                      ) : null}
                    </td>
                    <td className="p-4 text-right font-semibold tabular-nums text-ink-primary">
                      {row.views.toLocaleString('id-ID')}
                    </td>
                    <td className="p-4 text-right font-semibold tabular-nums text-ink-primary">
                      {row.leads.toLocaleString('id-ID')}
                    </td>
                    <td className="p-4 text-right font-semibold tabular-nums text-ink-secondary">
                      {row.surveys.toLocaleString('id-ID')}
                    </td>
                    <td className="p-4 text-right font-extrabold tabular-nums text-[var(--status-available-text)]">
                      {row.closedCount}
                    </td>
                    <td className="p-4 text-right font-bold tabular-nums text-ink-primary">
                      {row.closedValue > 0 ? formatRupiahHuman(row.closedValue) : 'Rp 0'}
                    </td>
                    <td className="p-4 text-right font-bold tabular-nums text-brand-secondary-text">
                      {row.leadToCloseRate}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* Modul 4A: Pola Jam Sibuk (WIB) — Heatmap Grid 7 Hari x 4 Blok Jam */}
      {traffic.peakHoursWib ? (
        <section className="print-avoid-break bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-[20px] font-bold text-ink-primary">
                Pola Jam Sibuk Pengunjung (Waktu Indonesia Barat / WIB)
              </h3>
              <p className="text-[14px] text-ink-muted mt-0.5">
                Distribusi kunjungan unit &amp; klik WA CS per hari dan blok jam untuk menentukan jam siaga CS &amp; broadcast promo.
              </p>
            </div>
            {traffic.peakHoursWib.peakActivity ? (
              <span className="px-3.5 py-2 rounded-xl bg-brand-secondary-soft text-brand-secondary-text text-[13px] font-bold tabular-nums shrink-0">
                Puncak: {traffic.peakHoursWib.peakActivity.day} •{' '}
                {traffic.peakHoursWib.peakActivity.blockLabel} (
                {traffic.peakHoursWib.peakActivity.total} aksi)
              </span>
            ) : null}
          </div>

          {(() => {
            const cells = traffic.peakHoursWib.cells;
            const maxTotal = Math.max(1, ...cells.map((c) => c.total));
            const cellByKey = new Map(
              cells.map((c) => [`${c.day}::${c.blockId}`, c]),
            );

            return (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-separate border-spacing-1.5 text-center">
                  <thead>
                    <tr>
                      <th className="p-2 text-left text-[13px] font-bold text-ink-secondary">
                        Blok Jam (WIB)
                      </th>
                      {WIB_DAYS.map((day) => (
                        <th
                          key={day}
                          className="p-2 text-[13px] font-extrabold text-ink-primary"
                        >
                          {day}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {WIB_TIME_BLOCKS.map((block) => (
                      <tr key={block.id}>
                        <td className="p-2 text-left text-[13px] font-bold text-ink-secondary whitespace-nowrap">
                          {block.label}
                        </td>
                        {WIB_DAYS.map((day) => {
                          const cell = cellByKey.get(`${day}::${block.id}`);
                          const total = cell?.total ?? 0;
                          const ratio = total / maxTotal;
                          const cellBg =
                            total === 0
                              ? 'bg-canvas text-ink-muted'
                              : ratio >= 0.75
                                ? 'bg-brand-primary text-ink-inverse'
                                : ratio >= 0.45
                                  ? 'bg-brand-secondary text-white'
                                  : 'bg-brand-secondary-soft text-ink-primary';

                          return (
                            <td
                              key={`${day}-${block.id}`}
                              title={`${day} ${block.label}: ${cell?.views ?? 0} views, ${cell?.waClicks ?? 0} klik WA`}
                              className={`p-2.5 rounded-xl tabular-nums ${cellBg}`}
                            >
                              <p className="text-[15px] font-extrabold leading-none">
                                {total}
                              </p>
                              <p className="mt-1 text-[11px] font-semibold opacity-85">
                                {cell?.waClicks ?? 0} WA
                              </p>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })()}
        </section>
      ) : null}

      {/* Kartu Diagnosis Pilar Traffic */}
      <DiagnosticCard
        title="Diagnosis Traffic & Kunjungan"
        diagnostic={diagnostic}
      />
    </div>
  );
}
