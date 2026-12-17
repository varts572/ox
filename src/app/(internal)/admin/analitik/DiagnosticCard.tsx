'use client';

import Link from 'next/link';
import { AppIcon } from '@/components/AppIcon';
import { StatusBadge } from '@/components/StatusBadge';
import type {
  DiagnosticImprovement,
  DiagnosticPriority,
  PillarDiagnostic,
} from '@/lib/analytics-insights';

export interface DiagnosticCardProps {
  title: string;
  diagnostic: PillarDiagnostic;
}

function getPriorityBadgeStyle(priority: DiagnosticPriority): {
  classes: string;
  label: string;
} {
  switch (priority) {
    case 'P0':
      return {
        classes:
          'bg-[var(--status-cancelled-bg)] text-[var(--status-cancelled-text)] border border-[var(--danger-primary)]/25',
        label: 'P0 — Mendesak',
      };
    case 'P1':
      return {
        classes:
          'bg-[var(--status-pending-bg)] text-[var(--status-pending-text)] border border-brand-secondary/35',
        label: 'P1 — Prioritas',
      };
    case 'P2':
      return {
        classes:
          'bg-brand-primary-soft text-brand-primary border border-brand-primary-border',
        label: 'P2 — Optimasi',
      };
  }
}

export function ImprovementActionList({
  items,
  emptyText = 'Belum ada temuan perbaikan mendesak pada pilar ini. Pertahankan performa saat ini.',
}: {
  items: DiagnosticImprovement[];
  emptyText?: string;
}) {
  if (items.length === 0) {
    return (
      <div className="p-4 rounded-2xl bg-[var(--status-available-bg)]/55 border border-[var(--status-available-text)]/20 flex items-center gap-3 text-[15px] font-semibold text-[var(--status-available-text)]">
        <AppIcon name="check-circle" size={20} />
        <span>{emptyText}</span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const badge = getPriorityBadgeStyle(item.priority);
        return (
          <article
            key={`${item.pillar}-${item.priority}-${idx}`}
            className="print-avoid-break rounded-2xl bg-canvas border border-line-subtle p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          >
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-sm text-[12px] font-extrabold leading-none ${badge.classes}`}
                >
                  {badge.label}
                </span>
                <h4 className="text-[17px] font-bold text-ink-primary leading-snug">
                  {item.title}
                </h4>
              </div>

              <p className="text-[15px] text-ink-secondary leading-[1.55]">
                <strong className="text-ink-primary">Situasi:</strong>{' '}
                {item.explanation}
              </p>

              <p className="text-[15px] text-ink-secondary leading-[1.55]">
                <strong className="text-brand-secondary-text">Langkah Perbaikan:</strong>{' '}
                {item.recommendation}
              </p>
            </div>

            <Link
              href={item.actionHref}
              className="no-print min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[14px] font-semibold inline-flex items-center justify-center gap-2 shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
            >
              <span>{item.actionLabel}</span>
              <AppIcon name="arrow-right" size={16} />
            </Link>
          </article>
        );
      })}
    </div>
  );
}

export function DiagnosticCard({ title, diagnostic }: DiagnosticCardProps) {
  return (
    <section
      aria-label={`Diagnosis ${title}`}
      className="print-avoid-break bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-7 space-y-6"
    >
      {/* Header Diagnosis: Skor Pilar + StatusBadge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-line-subtle">
        <div className="space-y-1">
          <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-brand-secondary-text">
            Kartu Diagnosis Otomatis
          </p>
          <h3 className="text-[22px] font-extrabold text-ink-primary leading-snug">
            {title}
          </h3>
        </div>

        <div className="flex items-center gap-3.5 shrink-0">
          <div className="px-4 py-2 rounded-2xl bg-surface-subtle text-center">
            <span className="block text-[11px] font-bold uppercase tracking-[0.06em] text-ink-muted">
              Skor Pilar
            </span>
            <span className="text-[24px] font-extrabold text-ink-primary tabular-nums leading-tight">
              {diagnostic.score}
              <span className="text-[14px] font-semibold text-ink-muted">/100</span>
            </span>
          </div>
          <StatusBadge status={diagnostic.status} />
        </div>
      </div>

      {/* Blok 1 & 2: Situasi Saat Ini + Sudah Berjalan Baik */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 p-4 sm:p-5 rounded-2xl bg-brand-secondary-soft/75 border border-brand-secondary/25 space-y-2">
          <div className="flex items-center gap-2 text-brand-secondary-text">
            <AppIcon name="compass" size={20} />
            <h4 className="text-[16px] font-extrabold text-ink-primary">
              1. Situasi Saat Ini
            </h4>
          </div>
          <p className="text-[16px] text-ink-primary leading-[1.6]">
            {diagnostic.situationSummary}
          </p>
        </div>

        <div className="lg:col-span-6 p-4 sm:p-5 rounded-2xl bg-surface-subtle/75 space-y-2.5">
          <div className="flex items-center gap-2 text-[var(--status-available-text)]">
            <AppIcon name="check-circle" size={20} />
            <h4 className="text-[16px] font-extrabold text-ink-primary">
              2. Sudah Berjalan Baik
            </h4>
          </div>
          <ul className="space-y-2">
            {diagnostic.strengths.map((point, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-[15px] text-ink-secondary leading-[1.55]"
              >
                <AppIcon
                  name="check"
                  size={18}
                  className="text-[var(--status-available-text)] mt-0.5"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Blok 3: Perlu Di-improve (Prioritas P0 -> P2) */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <AppIcon
            name="sliders"
            size={20}
            className="text-brand-secondary-text"
          />
          <h4 className="text-[17px] font-extrabold text-ink-primary">
            3. Perlu Di-improve (Urutan Prioritas)
          </h4>
        </div>

        <ImprovementActionList items={diagnostic.improvements} />
      </div>
    </section>
  );
}
