'use client';

import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppIcon } from '@/components/AppIcon';
import { StatusBadge } from '@/components/StatusBadge';
import { formatRupiahShort } from '@/lib/format';
import type { CustomerAnalyticsData } from '@/lib/analytics-engine';
import type { PillarDiagnostic } from '@/lib/analytics-insights';
import { DiagnosticCard } from './DiagnosticCard';

export interface AnalyticsCustomerTabProps {
  customer: CustomerAnalyticsData;
  diagnostic: PillarDiagnostic;
}

export function AnalyticsCustomerTab({
  customer,
  diagnostic,
}: AnalyticsCustomerTabProps) {
  return (
    <div className="space-y-6">
      {/* Baris Atas: Minat Area + Prospek Hangat & Opt-In */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Minat Kawasan PIK 1 vs PIK 2 */}
        <article className="print-avoid-break lg:col-span-5 bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-[20px] font-bold text-ink-primary">
              Minat Kawasan: PIK 1 vs PIK 2
            </h3>
            <p className="text-[14px] text-ink-muted mt-0.5">
              Gabungan kunjungan detail unit, pencarian filter, Smart Finder, dan favorit.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-brand-primary text-ink-inverse">
              <p className="text-[13px] font-bold text-white/80">PIK 1</p>
              <p className="mt-1 text-[32px] font-extrabold tabular-nums leading-none">
                {customer.areaInterest.pik1Percent}%
              </p>
              <p className="mt-1.5 text-[13px] text-white/80 tabular-nums">
                {customer.areaInterest.pik1.toLocaleString('id-ID')} sinyal minat
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-brand-secondary text-white">
              <p className="text-[13px] font-bold text-white/90">PIK 2</p>
              <p className="mt-1 text-[32px] font-extrabold tabular-nums leading-none">
                {customer.areaInterest.pik2Percent}%
              </p>
              <p className="mt-1.5 text-[13px] text-white/90 tabular-nums">
                {customer.areaInterest.pik2.toLocaleString('id-ID')} sinyal minat
              </p>
            </div>
          </div>
        </article>

        {/* Prospek Hangat & Kesiapan Kontak Promo */}
        <article className="print-avoid-break lg:col-span-7 bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-[20px] font-bold text-ink-primary">
                Prospek Hangat &amp; Kontak Promo (Opt-In)
              </h3>
              <p className="text-[14px] text-ink-muted mt-0.5">
                Pelanggan aktif yang siap didekati secara sopan dan patuh izin promosi.
              </p>
            </div>
            <Link
              href="/admin/pengguna"
              className="no-print min-h-[48px] px-4 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[14px] font-semibold inline-flex items-center justify-center gap-2 shrink-0"
            >
              <AppIcon name="users" size={18} />
              <span>Kelola Kontak Promo</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-brand-secondary-soft border border-brand-secondary/30">
              <p className="text-[13px] font-bold text-brand-secondary-text">
                Prospek Hangat
              </p>
              <p className="mt-1 text-[30px] font-extrabold text-ink-primary tabular-nums leading-none">
                {customer.warmProspectsCount}
              </p>
              <p className="mt-1 text-[12px] text-ink-secondary">
                &ge;2 favorit, belum survei
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-surface-subtle">
              <p className="text-[13px] font-bold text-ink-secondary">
                Kontak Opt-In Promo
              </p>
              <p className="mt-1 text-[30px] font-extrabold text-ink-primary tabular-nums leading-none">
                {customer.promoOptInCount}
              </p>
              <p className="mt-1 text-[12px] text-ink-muted">
                Siap diunduh ke CSV
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-surface-subtle">
              <p className="text-[13px] font-bold text-ink-secondary">
                Total Akun Pelanggan
              </p>
              <p className="mt-1 text-[30px] font-extrabold text-ink-primary tabular-nums leading-none">
                {customer.totalCustomersCount}
              </p>
              <p className="mt-1 text-[12px] text-ink-muted">
                Terdaftar di platform
              </p>
            </div>
          </div>
        </article>
      </section>

      {/* Grafik Permintaan 6 Kategori vs Stok Tersedia */}
      <section className="print-avoid-break bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6">
        <div className="mb-4">
          <h3 className="text-[20px] font-bold text-ink-primary">
            Minat 6 Kategori Properti vs Stok Tersedia
          </h3>
          <p className="text-[14px] text-ink-muted mt-0.5">
            Bandingkan volume minat pencari dengan jumlah unit berstatus Tersedia pada masing-masing kategori.
          </p>
        </div>

        <div className="w-full h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={customer.categoryInterest}
              margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E1DCD2" vertical={false} />
              <XAxis
                dataKey="category"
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
              <Bar
                dataKey="demandCount"
                name="Sinyal Permintaan"
                fill="#1F1C18"
                radius={[6, 6, 0, 0]}
              />
              <Bar
                dataKey="availableStock"
                name="Stok Tersedia"
                fill="#A67C52"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Celah Stok vs Permintaan (Supply-Demand Gap) + Ringkasan Chatbot AI */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Tabel Supply-Demand Gap */}
        <article className="print-avoid-break xl:col-span-7 bg-surface rounded-[24px] border border-line-subtle shadow-card overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-line-subtle">
            <h3 className="text-[20px] font-bold text-ink-primary">
              Celah Stok vs Permintaan (Supply-Demand Gap)
            </h3>
            <p className="text-[14px] text-ink-muted mt-0.5">
              Identifikasi rentang budget yang paling banyak dicari namun stok unitnya menipis.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left border-collapse">
              <thead>
                <tr className="bg-surface-subtle border-b border-line-subtle text-[13px] font-extrabold uppercase tracking-[0.05em] text-ink-secondary">
                  <th className="p-4">Rentang Budget</th>
                  <th className="p-4 text-right">Permintaan</th>
                  <th className="p-4 text-right">Stok Tersedia</th>
                  <th className="p-4">Status Celah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle text-[15px]">
                {customer.supplyDemandGap.map((row) => (
                  <tr key={row.bucketId}>
                    <td className="p-4 font-bold text-ink-primary tabular-nums">
                      {row.label}
                    </td>
                    <td className="p-4 text-right font-semibold tabular-nums text-ink-primary">
                      {row.demandCount} ({row.demandPercent}%)
                    </td>
                    <td className="p-4 text-right font-bold tabular-nums text-brand-secondary-text">
                      {row.availableStock} unit
                    </td>
                    <td className="p-4">
                      <StatusBadge status={row.gapStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        {/* Ringkasan Chatbot AI & Eskalasi WA */}
        <article className="print-avoid-break xl:col-span-5 bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-[20px] font-bold text-ink-primary">
              Topik Chatbot AI &amp; Eskalasi WA
            </h3>
            <p className="text-[14px] text-ink-muted mt-0.5">
              Suara langsung calon pembeli dari percakapan Asisten AI.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3.5 rounded-xl bg-surface-subtle text-center">
              <p className="text-[12px] font-bold text-ink-muted">Pertanyaan</p>
              <p className="mt-1 text-[24px] font-extrabold text-ink-primary tabular-nums">
                {customer.chatSummary.totalMessages}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-brand-secondary-soft text-center">
              <p className="text-[12px] font-bold text-brand-secondary-text">
                Eskalasi WA
              </p>
              <p className="mt-1 text-[24px] font-extrabold text-ink-primary tabular-nums">
                {customer.chatSummary.escalationRate}%
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--status-cancelled-bg)]/60 text-center">
              <p className="text-[12px] font-bold text-[var(--status-cancelled-text)]">
                Nol Unit Cocok
              </p>
              <p className="mt-1 text-[24px] font-extrabold text-[var(--status-cancelled-text)] tabular-nums">
                {customer.chatSummary.unansweredCount}
              </p>
            </div>
          </div>

          {customer.chatSummary.topCategories.length > 0 ? (
            <div>
              <p className="text-[13px] font-bold uppercase tracking-[0.06em] text-ink-muted mb-2">
                Kategori Paling Sering Ditanyakan
              </p>
              <div className="flex flex-wrap gap-2">
                {customer.chatSummary.topCategories.map((cat) => (
                  <span
                    key={cat.label}
                    className="px-3 py-1.5 rounded-pill bg-brand-primary-soft text-brand-primary text-[13px] font-bold tabular-nums"
                  >
                    {cat.label} ({cat.count})
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {customer.chatSummary.sampleUnanswered.length > 0 ? (
            <div className="p-3.5 rounded-2xl bg-canvas border border-line-subtle space-y-2">
              <p className="text-[13px] font-bold text-ink-primary">
                Contoh Permintaan Tanpa Unit Cocok di Katalog:
              </p>
              <ul className="space-y-1.5 text-[14px] text-ink-secondary">
                {customer.chatSummary.sampleUnanswered.map((msg, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <AppIcon
                      name="chat"
                      size={16}
                      className="text-brand-secondary-text mt-0.5"
                    />
                    <span>&ldquo;{msg}&rdquo;</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </article>
      </section>

      {/* Modul 2 & 6A: Radar Pencarian Kosong + Daya Tarik Hotspot & Fasilitas */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Panel Radar Pencarian Kosong (Daftar Belanja Stok) */}
        <article className="print-avoid-break xl:col-span-7 bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-[20px] font-bold text-ink-primary">
                Radar Pencarian Kosong (Daftar Belanja Stok)
              </h3>
              <p className="text-[14px] text-ink-muted mt-0.5">
                Gabungan filter katalog/Smart Finder tanpa hasil (0 unit) dan pertanyaan Chatbot AI tanpa rekomendasi.
              </p>
            </div>
            {customer.zeroResultRadar ? (
              <span className="px-3 py-1 rounded-pill bg-[var(--status-pending-bg)] text-[var(--status-pending-text)] text-[12px] font-bold tabular-nums">
                {customer.zeroResultRadar.totalZeroResultEvents +
                  customer.zeroResultRadar.totalZeroResultChats}{' '}
                total permintaan
              </span>
            ) : null}
          </div>

          {!customer.zeroResultRadar ||
          customer.zeroResultRadar.items.length === 0 ? (
            <p className="p-6 rounded-2xl bg-canvas border border-dashed border-line-strong text-center text-[15px] text-ink-muted">
              Belum ada pencarian kosong tercatat pada periode ini — seluruh pencarian pelanggan telah menemukan unit di katalog.
            </p>
          ) : (
            <ul className="space-y-3">
              {customer.zeroResultRadar.items.map((item) => (
                <li
                  key={item.key}
                  className="p-4 rounded-2xl bg-canvas border border-line-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[16px] font-bold text-ink-primary">
                        {item.label}
                      </p>
                      {item.sources.map((src) => (
                        <span
                          key={src}
                          className="px-2 py-0.5 rounded-sm bg-brand-secondary-soft text-brand-secondary-text text-[11px] font-bold"
                        >
                          {src}
                        </span>
                      ))}
                    </div>
                    {item.examples.length > 0 ? (
                      <p className="text-[13px] text-ink-secondary">
                        Contoh: {item.examples.join(' • ')}
                      </p>
                    ) : null}
                  </div>

                  <span className="px-3.5 py-1.5 rounded-pill bg-brand-primary text-ink-inverse text-[13px] font-extrabold tabular-nums shrink-0 self-start sm:self-center">
                    {item.frequency}x dicari
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>

        {/* Kartu Daya Tarik Hotspot & Fasilitas Terkuat (Top 5) */}
        <article className="print-avoid-break xl:col-span-5 bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-[20px] font-bold text-ink-primary">
              Daya Tarik Hotspot &amp; Fasilitas Terkuat
            </h3>
            <p className="text-[14px] text-ink-muted mt-0.5">
              Top 5 faktor lokasi &amp; fasilitas yang paling berkorelasi dengan rasio klik WhatsApp CS.
            </p>
          </div>

          {!customer.attractionFactors ||
          customer.attractionFactors.length === 0 ? (
            <p className="p-6 rounded-2xl bg-canvas border border-dashed border-line-strong text-center text-[15px] text-ink-muted">
              Data kunjungan unit masih terlalu sedikit untuk mengukur korelasi fasilitas &amp; hotspot.
            </p>
          ) : (
            <ol className="space-y-2.5">
              {customer.attractionFactors.map((factor, idx) => (
                <li
                  key={`${factor.type}-${factor.label}`}
                  className="p-3.5 rounded-2xl bg-canvas border border-line-subtle flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-brand-primary text-ink-inverse text-[13px] font-extrabold tabular-nums flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[15px] font-bold text-ink-primary truncate">
                        {factor.label}
                      </p>
                      <p className="text-[12px] text-ink-muted tabular-nums">
                        {factor.category} • {factor.unitCount} unit • {factor.totalViews} views
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-pill bg-brand-secondary-soft text-brand-secondary-text text-[14px] font-extrabold tabular-nums shrink-0">
                    {factor.avgInquiryRate}%
                  </span>
                </li>
              ))}
            </ol>
          )}
        </article>
      </section>

      {/* Modul 5: Pemenang Perbandingan (Head-to-Head Compare Intelligence) */}
      {customer.compareIntelligence &&
      customer.compareIntelligence.length > 0 ? (
        <section className="print-avoid-break bg-surface rounded-[24px] border border-line-subtle shadow-card overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-line-subtle">
            <h3 className="text-[20px] font-bold text-ink-primary">
              Pemenang Perbandingan (Head-to-Head Compare)
            </h3>
            <p className="text-[14px] text-ink-muted mt-0.5">
              Unit yang sering masuk halaman Bandingkan vs rasio keberhasilannya menghasilkan klik WA CS atau jadwal survei.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left border-collapse">
              <thead>
                <tr className="bg-surface-subtle border-b border-line-subtle text-[13px] font-extrabold uppercase tracking-[0.05em] text-ink-secondary">
                  <th className="p-4">Unit Properti</th>
                  <th className="p-4 text-right">Masuk Banding</th>
                  <th className="p-4 text-right">WA / Survei</th>
                  <th className="p-4 text-right">Win Rate</th>
                  <th className="p-4 text-right">Selisih Harga/m² Lawan</th>
                  <th className="p-4 text-right no-print">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle text-[15px]">
                {customer.compareIntelligence.map((unit) => (
                  <tr
                    key={unit.propertyId}
                    className={
                      unit.frequentlyLoses
                        ? 'bg-[var(--status-cancelled-bg)]/30'
                        : 'hover:bg-canvas/60'
                    }
                  >
                    <td className="p-4">
                      <p className="font-bold text-ink-primary">{unit.title}</p>
                      <p className="text-[13px] text-ink-muted tabular-nums">
                        {unit.area} • {unit.category} • {formatRupiahShort(unit.price)}
                      </p>
                      {unit.frequentlyLoses ? (
                        <div className="mt-1">
                          <StatusBadge
                            status="Perlu Perhatian"
                            customLabel="Sering Kalah Saing"
                          />
                        </div>
                      ) : null}
                    </td>
                    <td className="p-4 text-right font-bold tabular-nums text-ink-primary">
                      {unit.appearances}x
                    </td>
                    <td className="p-4 text-right font-semibold tabular-nums text-ink-secondary">
                      {unit.waClicks} WA • {unit.surveys} Survei
                    </td>
                    <td className="p-4 text-right font-extrabold tabular-nums text-brand-secondary-text">
                      {unit.winRatePct}%
                    </td>
                    <td className="p-4 text-right font-bold tabular-nums">
                      {unit.vsOpponentsPriceDeltaPct !== null ? (
                        <span
                          className={
                            unit.vsOpponentsPriceDeltaPct > 10
                              ? 'text-[var(--danger-primary)]'
                              : unit.vsOpponentsPriceDeltaPct < 0
                                ? 'text-[var(--status-available-text)]'
                                : 'text-ink-secondary'
                          }
                        >
                          {unit.vsOpponentsPriceDeltaPct > 0 ? '+' : ''}
                          {unit.vsOpponentsPriceDeltaPct}%
                        </span>
                      ) : (
                        <span className="text-ink-muted">—</span>
                      )}
                    </td>
                    <td className="p-4 text-right whitespace-nowrap no-print">
                      <Link
                        href={unit.actionHref}
                        className="min-h-[44px] px-4 rounded-pill border border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[13px] font-semibold inline-flex items-center gap-1.5"
                      >
                        <AppIcon name="edit" size={15} />
                        <span>Evaluasi</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <DiagnosticCard
        title="Diagnosis Customer & Permintaan Pasar"
        diagnostic={diagnostic}
      />
    </div>
  );
}
