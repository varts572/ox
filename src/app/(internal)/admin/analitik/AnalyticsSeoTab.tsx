'use client';

import Link from 'next/link';
import { AppIcon } from '@/components/AppIcon';
import { StatusBadge } from '@/components/StatusBadge';
import type { PillarDiagnostic } from '@/lib/analytics-insights';
import type { SeoAuditSummary } from '@/lib/seo-audit';
import { DiagnosticCard } from './DiagnosticCard';

export interface AnalyticsSeoTabProps {
  seo: SeoAuditSummary;
  diagnostic: PillarDiagnostic;
}

export function AnalyticsSeoTab({ seo, diagnostic }: AnalyticsSeoTabProps) {
  return (
    <div className="space-y-6">
      {/* 4 Kartu Ringkasan SEO */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <article className="print-avoid-break bg-surface rounded-[22px] border border-line-subtle shadow-card p-5">
          <p className="text-[14px] font-bold text-ink-secondary">
            Skor Rata-Rata SEO
          </p>
          <p className="mt-2 text-[34px] font-extrabold text-ink-primary tabular-nums leading-none">
            {seo.averageScore}
            <span className="text-[16px] font-semibold text-ink-muted">/100</span>
          </p>
          <div className="mt-3">
            <StatusBadge status={diagnostic.status} />
          </div>
        </article>

        <article className="print-avoid-break bg-surface rounded-[22px] border border-line-subtle shadow-card p-5">
          <p className="text-[14px] font-bold text-ink-secondary">
            Unit SEO Sehat (&ge;80)
          </p>
          <p className="mt-2 text-[34px] font-extrabold text-[var(--status-available-text)] tabular-nums leading-none">
            {seo.healthyUnits}
          </p>
          <p className="mt-2 text-[13px] text-ink-muted tabular-nums">
            dari {seo.totalUnits} total unit
          </p>
        </article>

        <article className="print-avoid-break bg-surface rounded-[22px] border border-line-subtle shadow-card p-5">
          <p className="text-[14px] font-bold text-ink-secondary">
            Perlu Penyempurnaan (60–79)
          </p>
          <p className="mt-2 text-[34px] font-extrabold text-[var(--status-pending-text)] tabular-nums leading-none">
            {seo.needsWorkUnits}
          </p>
          <p className="mt-2 text-[13px] text-ink-muted">
            Lengkapi meta, deskripsi, atau foto
          </p>
        </article>

        <article className="print-avoid-break bg-surface rounded-[22px] border border-line-subtle shadow-card p-5">
          <p className="text-[14px] font-bold text-ink-secondary">
            Perlu Perbaikan Segera (&lt;60)
          </p>
          <p className="mt-2 text-[34px] font-extrabold text-[var(--danger-primary)] tabular-nums leading-none">
            {seo.criticalUnits}
          </p>
          <p className="mt-2 text-[13px] text-ink-muted">
            Prioritas utama optimasi Google
          </p>
        </article>
      </section>

      {/* Checklist Kesehatan Teknis SEO */}
      <section className="print-avoid-break bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="text-[20px] font-bold text-ink-primary">
            Checklist Kesehatan Teknis SEO
          </h3>
          <p className="text-[14px] text-ink-muted mt-0.5">
            Pemeriksaan otomatis kesiapan indeks Google, sitemap XML, dan pratinjau WhatsApp.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {seo.technicalChecklist.map((check) => (
            <div
              key={check.id}
              className="p-4 rounded-2xl bg-canvas border border-line-subtle flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-[16px] font-bold text-ink-primary">
                  {check.label}
                </p>
                <StatusBadge status={check.statusLabel} />
              </div>
              <p className="text-[14px] text-ink-secondary leading-relaxed">
                {check.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Tabel Unit yang Perlu Perbaikan SEO */}
      <section className="bg-surface rounded-[24px] border border-line-subtle shadow-card overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-line-subtle">
          <h3 className="text-[20px] font-bold text-ink-primary">
            Audit SEO per Unit (Diurutkan dari Skor Terendah)
          </h3>
          <p className="text-[14px] text-ink-muted mt-0.5">
            Klik tombol <strong>Perbaiki Unit</strong> untuk langsung membuka formulir edit unit di Kelola Properti.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left border-collapse">
            <thead>
              <tr className="bg-surface-subtle border-b border-line-subtle text-[13px] font-extrabold uppercase tracking-[0.05em] text-ink-secondary">
                <th className="p-4">Unit Properti</th>
                <th className="p-4">Skor SEO</th>
                <th className="p-4">Temuan Kekurangan Spesifik</th>
                <th className="p-4 text-right no-print">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle text-[14px]">
              {seo.units.map((unit) => {
                const scoreStatus =
                  unit.score >= 80
                    ? 'Sehat'
                    : unit.score >= 60
                      ? 'Perlu Perhatian'
                      : 'Kritis';
                return (
                  <tr key={unit.propertyId} className="hover:bg-canvas/60 align-top">
                    <td className="p-4 min-w-[230px]">
                      <p className="text-[15px] font-bold text-ink-primary">
                        {unit.title}
                      </p>
                      <p className="text-[13px] text-ink-muted mt-0.5 tabular-nums">
                        {unit.area} • {unit.category} • {unit.status} • {unit.propertyViews} views
                      </p>
                    </td>

                    <td className="p-4 whitespace-nowrap">
                      <p className="text-[20px] font-extrabold text-ink-primary tabular-nums">
                        {unit.score}/100
                      </p>
                      <div className="mt-1">
                        <StatusBadge status={scoreStatus} />
                      </div>
                    </td>

                    <td className="p-4">
                      {unit.issues.length === 0 ? (
                        <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--status-available-text)]">
                          <AppIcon name="check-circle" size={16} />
                          <span>Seluruh kriteria SEO sudah optimal</span>
                        </span>
                      ) : (
                        <ul className="space-y-1.5">
                          {unit.issues.map((issue, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2 text-[14px] text-ink-secondary"
                            >
                              <AppIcon
                                name="alert-circle"
                                size={16}
                                className="text-brand-secondary-text mt-0.5"
                              />
                              <span>{issue}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>

                    <td className="p-4 text-right whitespace-nowrap no-print">
                      <Link
                        href={unit.actionHref}
                        className="min-h-[48px] px-4 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[14px] font-semibold inline-flex items-center gap-1.5 transition-colors duration-150"
                      >
                        <AppIcon name="edit" size={16} />
                        <span>Perbaiki Unit</span>
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <DiagnosticCard title="Diagnosis Audit SEO" diagnostic={diagnostic} />
    </div>
  );
}
