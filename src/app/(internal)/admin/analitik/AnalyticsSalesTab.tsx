'use client';

import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppIcon } from '@/components/AppIcon';
import { EmptyState } from '@/components/EmptyState';
import { StatusBadge } from '@/components/StatusBadge';
import { formatSlaDuration } from '@/lib/analytics-intelligence';
import type { SalesAnalyticsData } from '@/lib/analytics-engine';
import type { PillarDiagnostic } from '@/lib/analytics-insights';
import { buildWhatsAppUrl, formatRupiahHuman } from '@/lib/format';
import { DiagnosticCard } from './DiagnosticCard';

export interface AnalyticsSalesTabProps {
  sales: SalesAnalyticsData;
  diagnostic: PillarDiagnostic;
}

export function AnalyticsSalesTab({
  sales,
  diagnostic,
}: AnalyticsSalesTabProps) {
  const maxFunnel = Math.max(
    1,
    ...sales.funnel.map((step) => step.count),
  );

  return (
    <div className="space-y-6">
      {/* 4 Kartu KPI Penjualan */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <article className="print-avoid-break bg-surface rounded-[22px] border border-line-subtle shadow-card p-5">
          <p className="text-[14px] font-bold text-ink-secondary">
            Realisasi Transaksi Closed
          </p>
          <p className="mt-2 text-[26px] font-extrabold text-[var(--status-available-text)] tabular-nums leading-tight">
            {formatRupiahHuman(sales.closedDealValue)}
          </p>
          <p className="mt-1.5 text-[13px] font-semibold text-ink-muted tabular-nums">
            {sales.closedCount} unit terjual (Closed)
          </p>
        </article>

        <article className="print-avoid-break bg-surface rounded-[22px] border border-line-subtle shadow-card p-5">
          <p className="text-[14px] font-bold text-ink-secondary">
            Estimasi Pipeline Aktif
          </p>
          <p className="mt-2 text-[26px] font-extrabold text-brand-secondary-text tabular-nums leading-tight">
            {formatRupiahHuman(sales.activePipelineValue)}
          </p>
          <p className="mt-1.5 text-[13px] text-ink-muted">
            Tahap Survey Scheduled &amp; Negotiation
          </p>
        </article>

        <article className="print-avoid-break bg-surface rounded-[22px] border border-line-subtle shadow-card p-5">
          <p className="text-[14px] font-bold text-ink-secondary">
            Rata-Rata Waktu Closing
          </p>
          <p className="mt-2 text-[32px] font-extrabold text-ink-primary tabular-nums leading-none">
            {sales.avgDaysToClose !== null ? `${sales.avgDaysToClose} Hari` : '—'}
          </p>
          <p className="mt-1.5 text-[13px] text-ink-muted">
            Dari prospek masuk hingga Closed
          </p>
        </article>

        <article
          className={`print-avoid-break rounded-[22px] border shadow-card p-5 ${
            sales.staleLeads.length > 0
              ? 'bg-[var(--status-cancelled-bg)]/45 border-[var(--danger-primary)]/40'
              : 'bg-surface border-line-subtle'
          }`}
        >
          <p className="text-[14px] font-bold text-ink-secondary">
            Lead Mangkrak (&gt; 24 Jam)
          </p>
          <p
            className={`mt-2 text-[32px] font-extrabold tabular-nums leading-none ${
              sales.staleLeads.length > 0
                ? 'text-[var(--danger-primary)]'
                : 'text-[var(--status-available-text)]'
            }`}
          >
            {sales.staleLeads.length}
          </p>
          <p className="mt-1.5 text-[13px] text-ink-secondary">
            Masih tertahan di tahap New Lead
          </p>
        </article>
      </section>

      {/* Peringatan Lead Mangkrak (> 24 Jam) */}
      {sales.staleLeads.length > 0 ? (
        <section className="print-avoid-break rounded-[24px] bg-[var(--status-cancelled-bg)]/35 border border-[var(--danger-primary)]/35 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AppIcon
                name="alert-circle"
                size={24}
                className="text-[var(--danger-primary)] mt-0.5"
              />
              <div>
                <h3 className="text-[20px] font-extrabold text-ink-primary">
                  Tindak Lanjuti Segera: {sales.staleLeads.length} Prospek Baru Menunggu &gt; 24 Jam
                </h3>
                <p className="text-[15px] text-ink-secondary mt-0.5">
                  Respon cepat di bawah 24 jam meningkatkan peluang jadwal survei secara signifikan.
                </p>
              </div>
            </div>
            <Link
              href="/admin/crm"
              className="no-print min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[14px] font-semibold inline-flex items-center justify-center gap-2 shrink-0"
            >
              <AppIcon name="kanban" size={18} />
              <span>Buka Kanban CRM</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sales.staleLeads.map((lead) => (
              <div
                key={lead.id}
                className="p-4 rounded-2xl bg-surface border border-line-subtle flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-[16px] font-bold text-ink-primary truncate">
                    {lead.customerName}
                  </p>
                  <p className="text-[13px] text-ink-secondary truncate">
                    {lead.propertyTitle || 'Pertanyaan Umum'} • PIC:{' '}
                    <strong>{lead.agentName || 'Belum ditugaskan'}</strong>
                  </p>
                  <p className="mt-1 text-[13px] font-bold text-[var(--danger-primary)] tabular-nums">
                    Menunggu {lead.hoursWaiting} jam
                  </p>
                </div>

                <a
                  href={buildWhatsAppUrl(
                    lead.customerPhone,
                    `Halo ${lead.customerName}, saya dari tim Oxa Noble menindaklanjuti minat properti Anda.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="no-print min-h-[44px] px-4 rounded-pill bg-wa hover:bg-wa-hover text-ink-inverse text-[14px] font-semibold inline-flex items-center gap-1.5 shrink-0"
                >
                  <AppIcon name="whatsapp" size={18} />
                  <span>Hubungi</span>
                </a>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Full Sales Funnel & Alasan Lost */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Corong Penjualan (Full Funnel) */}
        <article className="print-avoid-break xl:col-span-7 bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-[20px] font-bold text-ink-primary">
                Corong Penjualan (Full Sales Funnel)
              </h3>
              <p className="text-[14px] text-ink-muted mt-0.5">
                Alur konversi dari kunjungan halaman detail unit hingga transaksi Closed.
              </p>
            </div>
            {sales.biggestDropOff ? (
              <span className="px-3 py-1.5 rounded-sm bg-[var(--status-pending-bg)] text-[var(--status-pending-text)] text-[12px] font-bold">
                Kebocoran terbesar: {sales.biggestDropOff.fromStage} &rarr;{' '}
                {sales.biggestDropOff.toStage} (-{sales.biggestDropOff.dropPercent}%)
              </span>
            ) : null}
          </div>

          <div className="space-y-3">
            {sales.funnel.map((step, idx) => {
              const widthPct = Math.max(
                step.count > 0 ? 8 : 2,
                Math.round((step.count / maxFunnel) * 100),
              );
              const isDropTarget =
                sales.biggestDropOff?.toStage === step.stage;

              return (
                <div key={step.stage} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[14px]">
                    <span className="font-bold text-ink-primary">
                      {idx + 1}. {step.stage}
                    </span>
                    <span className="tabular-nums font-bold text-ink-primary">
                      {step.count.toLocaleString('id-ID')}
                      {step.conversionFromPrevPercent !== null ? (
                        <span
                          className={`ml-2 text-[12px] font-bold ${
                            isDropTarget
                              ? 'text-[var(--danger-primary)]'
                              : 'text-ink-muted'
                          }`}
                        >
                          ({step.conversionFromPrevPercent}% lolos)
                        </span>
                      ) : null}
                    </span>
                  </div>

                  <div className="h-3.5 w-full rounded-pill bg-surface-subtle overflow-hidden">
                    <div
                      style={{ width: `${widthPct}%` }}
                      className={`h-full rounded-pill ${
                        step.stage === 'Closed'
                          ? 'bg-wa'
                          : isDropTarget
                            ? 'bg-brand-secondary'
                            : 'bg-brand-primary'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        {/* Grafik Alasan Lost */}
        <article className="print-avoid-break xl:col-span-5 bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-[20px] font-bold text-ink-primary">
              Distribusi Alasan Batal (Lost)
            </h3>
            <p className="text-[14px] text-ink-muted mt-0.5">
              Total {sales.lostCount} prospek batal pada periode terpilih.
            </p>
          </div>

          {sales.lostReasons.length === 0 ? (
            <EmptyState
              icon="check-circle"
              title="Belum Ada Data Alasan Lost"
              description="Alasan batal akan terakumulasi otomatis saat tim memindahkan prospek ke tahap Lost di Kanban CRM."
            />
          ) : (
            <div className="w-full h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={sales.lostReasons}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E1DCD2" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fill: '#625A50', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="reason"
                    width={140}
                    tick={{ fill: '#171512', fontSize: 12, fontWeight: 600 }}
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
                  <Bar
                    dataKey="count"
                    name="Jumlah Kasus"
                    fill="#A67C52"
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>
      </section>

      {/* Tabel Performa per Agen */}
      <section className="print-avoid-break bg-surface rounded-[24px] border border-line-subtle shadow-card overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-line-subtle">
          <h3 className="text-[20px] font-bold text-ink-primary">
            Performa Penjualan per Agen
          </h3>
          <p className="text-[14px] text-ink-muted mt-0.5">
            Ringkasan jumlah prospek, survei selesai, transaksi Closed, dan rasio closing tiap agen.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left border-collapse">
            <thead>
              <tr className="bg-surface-subtle border-b border-line-subtle text-[13px] font-extrabold uppercase tracking-[0.05em] text-ink-secondary">
                <th className="p-4">Nama Agen</th>
                <th className="p-4 text-right">Total Leads</th>
                <th className="p-4 text-right">Survei Selesai</th>
                <th className="p-4 text-right">Closed</th>
                <th className="p-4 text-right">Nilai Transaksi Closed</th>
                <th className="p-4 text-right">Rasio Closing</th>
                <th className="p-4 text-right">Rata-rata Respons (SLA)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle text-[15px]">
              {sales.agentPerformance.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="p-8 text-center text-ink-muted"
                  >
                    Belum ada akun agen yang terdaftar.
                  </td>
                </tr>
              ) : (
                sales.agentPerformance.map((ag) => (
                  <tr key={ag.agentId} className="hover:bg-canvas/60">
                    <td className="p-4 font-bold text-ink-primary">
                      {ag.agentName}
                    </td>
                    <td className="p-4 text-right font-semibold tabular-nums text-ink-primary">
                      {ag.totalLeads}
                    </td>
                    <td className="p-4 text-right font-semibold tabular-nums text-ink-secondary">
                      {ag.completedSurveys}
                    </td>
                    <td className="p-4 text-right font-extrabold tabular-nums text-[var(--status-available-text)]">
                      {ag.closedCount}
                    </td>
                    <td className="p-4 text-right font-bold tabular-nums text-ink-primary">
                      {ag.closedDealValue > 0
                        ? formatRupiahHuman(ag.closedDealValue)
                        : 'Rp 0'}
                    </td>
                    <td className="p-4 text-right font-bold tabular-nums text-brand-secondary-text">
                      {ag.closingRate}%
                    </td>
                    <td className="p-4 text-right font-bold tabular-nums whitespace-nowrap">
                      {ag.avgFirstResponseMinutes !== null &&
                      ag.avgFirstResponseMinutes !== undefined ? (
                        <span
                          className={
                            ag.avgFirstResponseMinutes > 240
                              ? 'px-2.5 py-1 rounded-sm bg-[var(--status-cancelled-bg)] text-[var(--status-cancelled-text)]'
                              : 'text-[var(--status-available-text)]'
                          }
                        >
                          {formatSlaDuration(ag.avgFirstResponseMinutes)}
                        </span>
                      ) : (
                        <span className="text-ink-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modul 1: Umur Stok & Harga/m² Kompetitif (Days on Market & Pricing) */}
      {sales.inventoryPricing && sales.inventoryPricing.items.length > 0 ? (
        <section className="print-avoid-break bg-surface rounded-[24px] border border-line-subtle shadow-card overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-line-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-[20px] font-bold text-ink-primary">
                Umur Stok &amp; Harga/m² Kompetitif (Days on Market)
              </h3>
              <p className="text-[14px] text-ink-muted mt-0.5">
                Sorotan unit mandek (&ge;45 hari dengan 0 survei / &le;1 lead) dan harga/m² &gt; +15% di atas rata-rata area+kategori.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[13px] font-bold tabular-nums">
              <span className="px-3 py-1.5 rounded-pill bg-surface-subtle text-ink-primary">
                Rata-rata: {sales.inventoryPricing.avgDaysOnMarket} hari
              </span>
              <span className="px-3 py-1.5 rounded-pill bg-[var(--status-pending-bg)] text-[var(--status-pending-text)]">
                Mandek: {sales.inventoryPricing.stagnantCount} unit
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left border-collapse">
              <thead>
                <tr className="bg-surface-subtle border-b border-line-subtle text-[13px] font-extrabold uppercase tracking-[0.05em] text-ink-secondary">
                  <th className="p-4">Unit Tersedia</th>
                  <th className="p-4 text-right">Umur Tayang</th>
                  <th className="p-4 text-right">Harga / m²</th>
                  <th className="p-4 text-right">vs Pasar</th>
                  <th className="p-4 text-right">Lead / Survei</th>
                  <th className="p-4 text-right no-print">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle text-[15px]">
                {sales.inventoryPricing.items.map((item) => (
                  <tr
                    key={item.propertyId}
                    className={
                      item.isStagnant && item.isOverpriced
                        ? 'bg-[var(--status-cancelled-bg)]/35'
                        : item.isStagnant
                          ? 'bg-[var(--status-pending-bg)]/30'
                          : 'hover:bg-canvas/60'
                    }
                  >
                    <td className="p-4">
                      <p className="font-bold text-ink-primary">{item.title}</p>
                      <p className="text-[13px] text-ink-muted">
                        {item.area} • {item.category} • {item.clusterName}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {item.isStagnant ? (
                          <StatusBadge
                            status="Perlu Perhatian"
                            customLabel="Stok Mandek ≥45 Hari"
                          />
                        ) : null}
                        {item.isOverpriced ? (
                          <StatusBadge
                            status="Kritis"
                            customLabel={`Harga/m² +${item.pricePerSqmDeltaPct}%`}
                          />
                        ) : null}
                      </div>
                    </td>
                    <td className="p-4 text-right font-bold tabular-nums text-ink-primary whitespace-nowrap">
                      {item.daysOnMarket} hari
                    </td>
                    <td className="p-4 text-right tabular-nums whitespace-nowrap">
                      <p className="font-bold text-ink-primary">
                        Rp {item.pricePerSqm.toLocaleString('id-ID')}/m²
                      </p>
                      <p className="text-[12px] text-ink-muted">
                        Rata-rata: Rp {item.peerAvgPricePerSqm.toLocaleString('id-ID')}/m² ({item.basisLabel})
                      </p>
                    </td>
                    <td className="p-4 text-right font-extrabold tabular-nums whitespace-nowrap">
                      <span
                        className={
                          item.isOverpriced
                            ? 'text-[var(--danger-primary)]'
                            : item.pricePerSqmDeltaPct < 0
                              ? 'text-[var(--status-available-text)]'
                              : 'text-ink-secondary'
                        }
                      >
                        {item.pricePerSqmDeltaPct > 0 ? '+' : ''}
                        {item.pricePerSqmDeltaPct}%
                      </span>
                    </td>
                    <td className="p-4 text-right font-semibold tabular-nums text-ink-secondary whitespace-nowrap">
                      {item.leadCount} lead • {item.surveyCount} survei
                    </td>
                    <td className="p-4 text-right whitespace-nowrap no-print">
                      <Link
                        href={item.actionHref}
                        className="min-h-[44px] px-4 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[13px] font-semibold inline-flex items-center gap-1.5"
                      >
                        <AppIcon name="edit" size={15} />
                        <span>Evaluasi Unit</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* Modul 4B: Efektivitas & Show-Up Rate Survei per Slot Jam */}
      {sales.surveyShowUp ? (
        <section className="print-avoid-break bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-[20px] font-bold text-ink-primary">
                Efektivitas &amp; Show-Up Rate Survei per Slot Jam
              </h3>
              <p className="text-[14px] text-ink-muted mt-0.5">
                Rasio kehadiran survei selesai vs dibatalkan serta kelanjutannya menuju Negosiasi / Closed.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[13px] font-bold tabular-nums">
              <span className="px-3 py-1.5 rounded-pill bg-[var(--status-available-bg)] text-[var(--status-available-text)]">
                Show-Up Total:{' '}
                {sales.surveyShowUp.overallShowUpRatePct !== null
                  ? `${sales.surveyShowUp.overallShowUpRatePct}%`
                  : '—'}
              </span>
              <span className="px-3 py-1.5 rounded-pill bg-brand-secondary-soft text-brand-secondary-text">
                Lanjut Nego/Closed:{' '}
                {sales.surveyShowUp.overallPostSurveyConversionPct !== null
                  ? `${sales.surveyShowUp.overallPostSurveyConversionPct}%`
                  : '—'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {sales.surveyShowUp.slots.map((slot) => (
              <article
                key={slot.slot}
                className="p-4 rounded-2xl bg-canvas border border-line-subtle space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[16px] font-extrabold text-ink-primary tabular-nums">
                    <AppIcon name="clock" size={18} className="text-brand-secondary-text" />
                    <span>{slot.slot}</span>
                  </span>
                  <span className="text-[12px] font-bold text-ink-muted tabular-nums">
                    {slot.total} jadwal
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[13px] tabular-nums">
                  <div className="p-2.5 rounded-xl bg-surface">
                    <p className="text-[11px] font-semibold text-ink-muted">Show-Up Rate</p>
                    <p className="mt-0.5 text-[18px] font-extrabold text-ink-primary">
                      {slot.showUpRatePct !== null ? `${slot.showUpRatePct}%` : '—'}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-surface">
                    <p className="text-[11px] font-semibold text-ink-muted">Lanjut Deal</p>
                    <p className="mt-0.5 text-[18px] font-extrabold text-brand-secondary-text">
                      {slot.postSurveyConversionPct !== null
                        ? `${slot.postSurveyConversionPct}%`
                        : '—'}
                    </p>
                  </div>
                </div>

                <p className="text-[12px] font-semibold text-ink-secondary tabular-nums">
                  Selesai: {slot.completed} • Batal: {slot.cancelled} ({slot.cancelRatePct}%) • Aktif: {slot.active}
                </p>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <DiagnosticCard title="Diagnosis Penjualan & CRM" diagnostic={diagnostic} />
    </div>
  );
}
