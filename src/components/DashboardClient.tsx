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
import { AppIcon, type AppIconName } from '@/components/AppIcon';
import { StatusBadge } from '@/components/StatusBadge';
import type { DashboardData } from '@/lib/dashboard';
import { buildWhatsAppUrl } from '@/lib/format';
import { formatIndonesianDate } from '@/lib/validators';

export interface DashboardClientProps {
  panel: 'admin' | 'agen';
  userName: string;
  data: DashboardData;
}

const COLOR_PIK_1 = '#1F1C18';
const COLOR_PIK_2 = '#A67C52';

export function DashboardClient({
  panel,
  userName,
  data,
}: DashboardClientProps) {
  const isAdmin = panel === 'admin';

  const kpiCards: Array<{
    label: string;
    value: number;
    helper: string;
    icon: AppIconName;
    accent?: boolean;
  }> = [
    {
      label: 'Total Unit Tersedia',
      value: data.kpis.availableUnits,
      helper: isAdmin ? 'Seluruh inventaris aktif' : 'Unit di bawah pengelolaan Anda',
      icon: 'home',
    },
    {
      label: 'Leads Baru Minggu Ini',
      value: data.kpis.newLeadsThisWeek,
      helper: 'Masuk dalam 7 hari terakhir',
      icon: 'users',
      accent: true,
    },
    {
      label: 'Jadwal Survei Aktif',
      value: data.kpis.activeSurveys,
      helper: 'Menunggu & dikonfirmasi',
      icon: 'calendar',
    },
    {
      label: 'Unit Terjual Bulan Ini',
      value: data.kpis.soldUnitsThisMonth,
      helper: 'Status Terjual periode berjalan',
      icon: 'award',
      accent: true,
    },
  ];

  return (
    <div className="space-y-7">
      {/* Header Dashboard */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-brand-secondary-text">
            {isAdmin ? 'Ringkasan Operasional Oxa Noble' : 'Workspace Agen Properti'}
          </p>
          <h1 className="mt-1 text-[26px] sm:text-[32px] font-extrabold text-ink-primary leading-tight">
            Selamat Datang, {userName}
          </h1>
          <p className="mt-1 text-[16px] text-ink-secondary">
            {isAdmin
              ? 'Pantau performa inventaris PIK 1 & PIK 2, prospek CRM, serta jadwal survei aktif.'
              : 'Seluruh angka KPI, prospek, dan jadwal survei di bawah ini otomatis difilter khusus untuk akun Anda.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin ? (
            <Link
              href="/admin/properti"
              className="min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[15px] font-semibold inline-flex items-center gap-2 transition-colors duration-150"
            >
              <AppIcon name="plus" size={18} />
              <span>Kelola Properti</span>
            </Link>
          ) : null}

          <Link
            href={isAdmin ? '/admin/crm' : '/agen/crm'}
            className="min-h-[48px] px-5 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[15px] font-semibold inline-flex items-center gap-2 transition-colors duration-150"
          >
            <AppIcon name="kanban" size={18} />
            <span>Buka Kanban CRM</span>
          </Link>
        </div>
      </header>

      {/* 4 Kartu KPI (tabular-nums) */}
      <section
        aria-label="Indikator Kinerja Utama"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {kpiCards.map((card) => (
          <article
            key={card.label}
            className="bg-surface rounded-[22px] border border-line-subtle shadow-card p-5 flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-[14px] font-bold text-ink-secondary">
                {card.label}
              </p>
              <span
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  card.accent
                    ? 'bg-brand-secondary-soft text-brand-secondary-text'
                    : 'bg-brand-primary-soft text-brand-primary'
                }`}
              >
                <AppIcon name={card.icon} size={22} />
              </span>
            </div>

            <div>
              <p className="text-[36px] font-extrabold text-ink-primary tabular-nums leading-none">
                {card.value.toLocaleString('id-ID')}
              </p>
              <p className="mt-2 text-[13px] font-medium text-ink-muted">
                {card.helper}
              </p>
            </div>
          </article>
        ))}
      </section>

      {/* Khusus Admin: Metrik Traffic 30 Hari & Widget Kesehatan Bisnis + 3 Aksi Prioritas */}
      {isAdmin && data.adminAnalytics ? (
        <section
          aria-label="Kesehatan Bisnis & 3 Aksi Prioritas"
          className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-line-subtle">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <StatusBadge status={data.adminAnalytics.overallStatus} />
                <span className="text-[13px] font-bold uppercase tracking-[0.08em] text-brand-secondary-text tabular-nums">
                  Skor Kesehatan Bisnis: {data.adminAnalytics.overallScore}/100
                </span>
              </div>
              <h2 className="text-[22px] font-extrabold text-ink-primary leading-snug">
                Kesehatan Bisnis &amp; 3 Aksi Prioritas
              </h2>
              <p className="text-[15px] text-ink-secondary max-w-3xl">
                {data.adminAnalytics.situationSummary}
              </p>
            </div>

            <Link
              href="/admin/analitik"
              className="min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[15px] font-semibold inline-flex items-center justify-center gap-2 shrink-0 transition-colors duration-150"
            >
              <AppIcon name="chart" size={18} />
              <span>Buka Pusat Analitik Lengkap</span>
            </Link>
          </div>

          {/* Kunjungan & Klik WA CS 30 Hari Nyata dari AnalyticsEvent */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-surface-subtle">
              <p className="text-[13px] font-bold text-ink-muted">
                Kunjungan Unit (30 Hari)
              </p>
              <p className="mt-1 text-[28px] font-extrabold text-ink-primary tabular-nums leading-none">
                {data.adminAnalytics.propertyViews30d.toLocaleString('id-ID')}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-brand-secondary-soft">
              <p className="text-[13px] font-bold text-brand-secondary-text">
                Klik WA CS (30 Hari)
              </p>
              <p className="mt-1 text-[28px] font-extrabold text-ink-primary tabular-nums leading-none">
                {data.adminAnalytics.waCsClicks30d.toLocaleString('id-ID')}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-surface-subtle">
              <p className="text-[13px] font-bold text-ink-muted">
                Rasio Minat Unit (30 Hari)
              </p>
              <p className="mt-1 text-[28px] font-extrabold text-brand-secondary-text tabular-nums leading-none">
                {data.adminAnalytics.inquiryRate30d}%
              </p>
            </div>
          </div>

          {data.adminAnalytics.topActions.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {data.adminAnalytics.topActions.map((act, idx) => (
                <article
                  key={`${act.pillar}-${idx}`}
                  className="p-4 rounded-2xl bg-canvas border border-line-subtle flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <span
                      className={`inline-flex px-2.5 py-1 rounded-sm text-[12px] font-extrabold leading-none ${
                        act.priority === 'P0'
                          ? 'bg-[var(--status-cancelled-bg)] text-[var(--status-cancelled-text)]'
                          : act.priority === 'P1'
                            ? 'bg-[var(--status-pending-bg)] text-[var(--status-pending-text)]'
                            : 'bg-brand-primary-soft text-brand-primary'
                      }`}
                    >
                      {act.priority} • {act.pillar.toUpperCase()}
                    </span>
                    <h3 className="text-[16px] font-bold text-ink-primary leading-snug">
                      {act.title}
                    </h3>
                    <p className="text-[14px] text-ink-secondary line-clamp-2">
                      {act.explanation}
                    </p>
                  </div>

                  <Link
                    href={act.actionHref}
                    className="min-h-[44px] px-4 rounded-pill border border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[13px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors duration-150"
                  >
                    <span>{act.actionLabel}</span>
                    <AppIcon name="arrow-right" size={15} />
                  </Link>
                </article>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Grafik Recharts (Maksimal 2 Seri: #1F1C18 PIK 1 & #A67C52 PIK 2) */}
      <section
        aria-label="Analitik PIK 1 dan PIK 2"
        className="grid grid-cols-1 xl:grid-cols-2 gap-6"
      >
        {/* Chart 1: Inventaris per Kategori */}
        <article className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="text-[20px] font-bold text-ink-primary">
              Distribusi Unit per Kategori (PIK 1 vs PIK 2)
            </h2>
            <p className="text-[14px] text-ink-muted mt-0.5">
              Perbandingan 6 kategori properti antara koridor PIK 1 dan PIK 2.
            </p>
          </div>

          <div className="w-full h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.inventoryChart}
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
                  dataKey="pik1"
                  name="PIK 1"
                  fill={COLOR_PIK_1}
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="pik2"
                  name="PIK 2"
                  fill={COLOR_PIK_2}
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* Chart 2: Pipeline Prospek CRM */}
        <article className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="text-[20px] font-bold text-ink-primary">
              Pipeline Prospek CRM (PIK 1 vs PIK 2)
            </h2>
            <p className="text-[14px] text-ink-muted mt-0.5">
              Jumlah prospek aktif per tahapan konversi berdasarkan kawasan minat.
            </p>
          </div>

          <div className="w-full h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.pipelineChart}
                margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E1DCD2" vertical={false} />
                <XAxis
                  dataKey="stage"
                  tick={{ fill: '#433D36', fontSize: 11, fontWeight: 600 }}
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
                  dataKey="pik1"
                  name="PIK 1"
                  fill={COLOR_PIK_1}
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="pik2"
                  name="PIK 2 / Umum"
                  fill={COLOR_PIK_2}
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>
      </section>

      {/* Ringkasan Aktivitas Terbaru: Leads & Survei Mendatang */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Leads Terbaru */}
        <article className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-[20px] font-bold text-ink-primary">
              Prospek Terbaru
            </h2>
            <Link
              href={isAdmin ? '/admin/crm' : '/agen/crm'}
              className="text-[14px] font-bold text-brand-secondary-text hover:underline"
            >
              Lihat Semua →
            </Link>
          </div>

          {data.recentLeads.length === 0 ? (
            <p className="py-8 text-center text-[15px] text-ink-muted">
              Belum ada prospek tercatat saat ini.
            </p>
          ) : (
            <ul className="divide-y divide-line-subtle">
              {data.recentLeads.map((lead) => (
                <li
                  key={lead.id}
                  className="py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[15px] font-bold text-ink-primary truncate">
                      {lead.customerName}
                    </p>
                    <p className="text-[13px] text-ink-muted truncate">
                      {lead.source}
                      {lead.propertyTitle ? ` • ${lead.propertyTitle}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2.5 py-1 rounded-sm bg-brand-secondary-soft text-brand-secondary-text text-[12px] font-bold">
                      {lead.stage}
                    </span>
                    <a
                      href={buildWhatsAppUrl(lead.customerPhone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Chat WhatsApp ${lead.customerName}`}
                      className="w-10 h-10 rounded-full bg-wa hover:bg-wa-hover text-ink-inverse flex items-center justify-center"
                    >
                      <AppIcon name="whatsapp" size={18} />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </article>

        {/* Survei Aktif */}
        <article className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-[20px] font-bold text-ink-primary">
              Jadwal Survei Aktif
            </h2>
            <Link
              href={isAdmin ? '/admin/survei' : '/agen/survei'}
              className="text-[14px] font-bold text-brand-secondary-text hover:underline"
            >
              Kelola Survei →
            </Link>
          </div>

          {data.upcomingSurveys.length === 0 ? (
            <p className="py-8 text-center text-[15px] text-ink-muted">
              Belum ada jadwal survei aktif saat ini.
            </p>
          ) : (
            <ul className="divide-y divide-line-subtle">
              {data.upcomingSurveys.map((sv) => (
                <li
                  key={sv.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-[15px] font-bold text-ink-primary truncate">
                      {sv.customerName} — {sv.propertyTitle}
                    </p>
                    <p className="text-[13px] text-ink-muted tabular-nums">
                      {formatIndonesianDate(sv.surveyDate)} • {sv.surveyTime} ({sv.propertyArea})
                    </p>
                  </div>
                  <StatusBadge status={sv.status} className="self-start sm:self-center" />
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>
    </div>
  );
}
