'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { AppIcon } from '@/components/AppIcon';
import { EmptyState } from '@/components/EmptyState';
import { StatusBadge } from '@/components/StatusBadge';
import { buildWhatsAppUrl, formatRupiahHuman } from '@/lib/format';
import type { SiteSettings } from '@/lib/settings';
import { formatIndonesianDate, SURVEY_STATUSES } from '@/lib/validators';

export interface MySurveyItem {
  id: string;
  surveyDate: string;
  surveyTime: string;
  status: string;
  customerName: string;
  customerPhone: string;
  notes: string | null;
  createdAt: string;
  agent: {
    name: string;
    phone: string | null;
  } | null;
  property: {
    id: string;
    title: string;
    slug: string;
    area: string;
    clusterName: string;
    category: string;
    price: number;
    images: string[];
  };
}

export interface MySurveysClientProps {
  surveys: MySurveyItem[];
  userName: string;
  settings: SiteSettings;
}

type StatusFilter = 'all' | (typeof SURVEY_STATUSES)[number];

const FILTER_TABS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'Semua Jadwal' },
  { value: 'Menunggu', label: 'Menunggu Konfirmasi' },
  { value: 'Dikonfirmasi', label: 'Survei Dikonfirmasi' },
  { value: 'Selesai', label: 'Survei Selesai' },
  { value: 'Dibatalkan', label: 'Dibatalkan' },
];

export function MySurveysClient({
  surveys,
  userName,
  settings,
}: MySurveysClientProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const counts = useMemo(() => {
    const map: Record<string, number> = {
      all: surveys.length,
      Menunggu: 0,
      Dikonfirmasi: 0,
      Selesai: 0,
      Dibatalkan: 0,
    };
    for (const item of surveys) {
      if (item.status in map) {
        map[item.status] += 1;
      }
    }
    return map;
  }, [surveys]);

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return surveys;
    return surveys.filter((item) => item.status === statusFilter);
  }, [statusFilter, surveys]);

  return (
    <div className="max-w-[1160px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-5 lg:pt-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-brand-secondary-text">
            Riwayat Kunjungan • {userName}
          </p>
          <h1 className="mt-1 text-[26px] sm:text-[32px] font-extrabold text-ink-primary leading-tight">
            Survei Lokasi Saya
          </h1>
          <p className="mt-1.5 text-[16px] text-ink-secondary">
            Pantau status konfirmasi seluruh jadwal kunjungan properti PIK 1 &amp; PIK 2 Anda.
          </p>
        </div>

        <Link
          href="/"
          className="min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[15px] font-semibold inline-flex items-center justify-center gap-2 shrink-0 transition-colors duration-150"
        >
          <AppIcon name="search" size={18} />
          <span>Jelajahi Katalog</span>
        </Link>
      </div>

      {/* Filter Status 4 Tahap + Semua */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {FILTER_TABS.map((tab) => {
          const active = statusFilter === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              aria-pressed={active}
              onClick={() => setStatusFilter(tab.value)}
              className={`min-h-[48px] px-4 rounded-pill border-[1.5px] text-[14px] font-semibold inline-flex items-center gap-2 shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
                active
                  ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                  : 'bg-surface border-line-subtle text-ink-primary hover:border-brand-secondary'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`min-w-[22px] h-[22px] px-1.5 rounded-full text-[12px] font-bold tabular-nums inline-flex items-center justify-center ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-surface-subtle text-ink-secondary'
                }`}
              >
                {counts[tab.value] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Daftar Riwayat Survei */}
      {filtered.length === 0 ? (
        <div className="py-8">
          <EmptyState
            icon="calendar"
            title={
              statusFilter === 'all'
                ? 'Belum Ada Jadwal Survei'
                : 'Belum Ada Survei di Status Ini'
            }
            description={
              statusFilter === 'all'
                ? 'Pilih unit properti yang Anda minati di katalog lalu ajukan jadwal kunjungan lokasi bersama konsultan kami.'
                : 'Coba lihat tab status lain atau tampilkan semua jadwal survei Anda.'
            }
            actionLabel={
              statusFilter === 'all' ? 'Buka Katalog Properti' : 'Tampilkan Semua Jadwal'
            }
            onAction={
              statusFilter === 'all'
                ? () => {
                    window.location.href = '/';
                  }
                : () => setStatusFilter('all')
            }
          />
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const cover = item.property.images[0] || '';
            const formattedDate = formatIndonesianDate(item.surveyDate);
            const waNumber = item.agent?.phone || settings.cs_wa_number;
            const waUrl = buildWhatsAppUrl(
              waNumber,
              [
                `Halo ${item.agent?.name ?? `CS ${settings.brand_name}`}, saya ingin menanyakan status jadwal survei saya:`,
                `• Unit: ${item.property.title} (${item.property.area})`,
                `• Tanggal: ${formattedDate}`,
                `• Jam: ${item.surveyTime}`,
              ].join('\n'),
            );

            return (
              <article
                key={item.id}
                className="bg-surface rounded-[22px] border border-line-subtle shadow-card p-4 sm:p-5 flex flex-col md:flex-row gap-4 sm:gap-5"
              >
                {/* Foto Unit */}
                <Link
                  href={`/properti/${item.property.slug}`}
                  className="relative w-full md:w-[220px] shrink-0 aspect-[16/10] rounded-[16px] overflow-hidden bg-surface-subtle block"
                >
                  {cover ? (
                    <Image
                      src={cover}
                      alt={item.property.title}
                      fill
                      sizes="(max-width: 767px) 100vw, 220px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-ink-muted">
                      <AppIcon name="home" size={28} />
                    </div>
                  )}
                </Link>

                {/* Detail Jadwal & Unit */}
                <div className="flex-1 min-w-0 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusBadge status={item.status} />
                      <span className="text-[13px] font-bold text-brand-secondary-text">
                        {item.property.area} • {item.property.category}
                      </span>
                    </div>

                    {/* Judul (20px bold) > Harga (17px semibold) */}
                    <h2 className="mt-2.5 text-[20px] lg:text-[21px] font-bold text-ink-primary leading-[1.3]">
                      <Link
                        href={`/properti/${item.property.slug}`}
                        className="hover:text-brand-secondary-text transition-colors duration-150"
                      >
                        {item.property.title}
                      </Link>
                    </h2>

                    <p className="mt-1 text-[17px] font-semibold text-brand-secondary-text tabular-nums">
                      {formatRupiahHuman(item.property.price)}
                    </p>

                    <div className="mt-3 p-3.5 rounded-xl bg-surface-subtle grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[14px]">
                      <div className="flex items-center gap-2">
                        <AppIcon
                          name="calendar"
                          size={18}
                          className="text-brand-secondary-text"
                        />
                        <span className="font-bold text-ink-primary">
                          {formattedDate}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <AppIcon
                          name="clock"
                          size={18}
                          className="text-brand-secondary-text"
                        />
                        <span className="font-bold text-ink-primary tabular-nums">
                          {item.surveyTime}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <AppIcon
                          name="user"
                          size={18}
                          className="text-brand-secondary-text"
                        />
                        <span className="font-semibold text-ink-secondary truncate">
                          {item.agent?.name ?? 'Konsultan Oxa Noble'}
                        </span>
                      </div>
                    </div>

                    {item.notes ? (
                      <p className="mt-2.5 text-[14px] text-ink-secondary">
                        <strong className="text-ink-primary">Catatan:</strong>{' '}
                        {item.notes}
                      </p>
                    ) : null}
                  </div>

                  {/* Aksi */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      href={`/properti/${item.property.slug}`}
                      className="min-h-[48px] px-4 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[14px] font-semibold inline-flex items-center gap-2 transition-colors duration-150"
                    >
                      <AppIcon name="eye" size={18} />
                      <span>Lihat Detail Unit</span>
                    </Link>

                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[48px] px-4 rounded-pill bg-wa hover:bg-wa-hover text-ink-inverse text-[14px] font-semibold inline-flex items-center gap-2 transition-colors duration-150"
                    >
                      <AppIcon name="whatsapp" size={18} />
                      <span>Hubungi via WhatsApp</span>
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
