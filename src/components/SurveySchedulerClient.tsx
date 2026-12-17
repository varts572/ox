'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppIcon } from '@/components/AppIcon';
import { StatusBadge } from '@/components/StatusBadge';
import { buildWhatsAppUrl, formatRupiahHuman } from '@/lib/format';
import type { PropertyDetailData } from '@/lib/property-detail';
import type { SiteSettings } from '@/lib/settings';
import { getStoredUtm } from '@/lib/track';
import {
  formatIndonesianDate,
  SURVEY_TIME_SLOTS,
  type SurveyTimeSlot,
  ymdToUtcMidnight,
} from '@/lib/validators';

export interface SurveySchedulerClientProps {
  property: PropertyDetailData;
  settings: SiteSettings;
  todayYmd: string;
  initialUser: {
    name: string;
    phone: string;
    isLoggedIn: boolean;
  };
}

const WEEKDAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function pad2(num: number): string {
  return String(num).padStart(2, '0');
}

function buildYmd(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

function parseYmdParts(ymd: string): { year: number; monthIndex: number; day: number } {
  const [y, m, d] = ymd.split('-').map(Number);
  return { year: y, monthIndex: m - 1, day: d };
}

function addMonths(year: number, monthIndex: number, offset: number): {
  year: number;
  monthIndex: number;
} {
  const date = new Date(Date.UTC(year, monthIndex + offset, 1));
  return {
    year: date.getUTCFullYear(),
    monthIndex: date.getUTCMonth(),
  };
}

function addDaysYmd(ymd: string, days: number): string {
  const { year, monthIndex, day } = parseYmdParts(ymd);
  const date = new Date(Date.UTC(year, monthIndex, day + days));
  return buildYmd(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

export function SurveySchedulerClient({
  property,
  settings,
  todayYmd,
  initialUser,
}: SurveySchedulerClientProps) {
  const todayParts = useMemo(() => parseYmdParts(todayYmd), [todayYmd]);
  const defaultSelectedYmd = useMemo(() => addDaysYmd(todayYmd, 1), [todayYmd]);
  const defaultParts = useMemo(
    () => parseYmdParts(defaultSelectedYmd),
    [defaultSelectedYmd],
  );

  const [viewYear, setViewYear] = useState(defaultParts.year);
  const [viewMonthIndex, setViewMonthIndex] = useState(defaultParts.monthIndex);
  const [selectedDate, setSelectedDate] = useState<string>(defaultSelectedYmd);
  const [selectedTime, setSelectedTime] = useState<SurveyTimeSlot>('11:00 WIB');
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [customerName, setCustomerName] = useState(initialUser.name);
  const [customerPhone, setCustomerPhone] = useState(initialUser.phone);
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submittedSurvey, setSubmittedSurvey] = useState<{
    id: string;
    surveyDate: string;
    surveyTime: string;
    status: string;
    message: string;
  } | null>(null);

  const isSold = property.status === 'Terjual';

  const loadSlotAvailability = useCallback(
    async (dateYmd: string) => {
      if (isSold) return;
      setLoadingSlots(true);
      try {
        const res = await fetch(
          `/api/surveys/availability?propertyId=${encodeURIComponent(property.id)}&date=${encodeURIComponent(dateYmd)}`,
          { cache: 'no-store' },
        );
        const payload = await res.json();
        if (res.ok && Array.isArray(payload?.data?.bookedSlots)) {
          const booked = payload.data.bookedSlots as string[];
          setBookedSlots(booked);
          setSelectedTime((current) => {
            if (!booked.includes(current)) return current;
            const firstOpen = SURVEY_TIME_SLOTS.find((s) => !booked.includes(s));
            return firstOpen ?? current;
          });
        }
      } catch {
        setBookedSlots([]);
      } finally {
        setLoadingSlots(false);
      }
    },
    [isSold, property.id],
  );

  useEffect(() => {
    void loadSlotAvailability(selectedDate);
  }, [loadSlotAvailability, selectedDate]);

  const allSlotsFull =
    bookedSlots.length >= SURVEY_TIME_SLOTS.length;
  const coverImage = property.images[0] || '';

  const minMonthKey = todayParts.year * 12 + todayParts.monthIndex;
  const maxMonthTarget = addMonths(todayParts.year, todayParts.monthIndex, 3);
  const maxMonthKey = maxMonthTarget.year * 12 + maxMonthTarget.monthIndex;
  const currentMonthKey = viewYear * 12 + viewMonthIndex;

  const canGoPrevMonth = currentMonthKey > minMonthKey;
  const canGoNextMonth = currentMonthKey < maxMonthKey;

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(viewYear, viewMonthIndex, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonthIndex + 1, 0)).getUTCDate();

    const cells: Array<{ ymd: string; day: number; disabled: boolean } | null> = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const ymd = buildYmd(viewYear, viewMonthIndex, day);
      cells.push({
        ymd,
        day,
        disabled: ymd < todayYmd,
      });
    }
    return cells;
  }, [todayYmd, viewMonthIndex, viewYear]);

  const formattedSelectedDate = useMemo(
    () => formatIndonesianDate(ymdToUtcMidnight(selectedDate)),
    [selectedDate],
  );

  const confirmationWaUrl = useMemo(() => {
    const dateLabel = submittedSurvey
      ? formatIndonesianDate(submittedSurvey.surveyDate)
      : formattedSelectedDate;
    const timeLabel = submittedSurvey?.surveyTime ?? selectedTime;

    const text = [
      `Halo CS ${settings.brand_name}, saya baru saja menjadwalkan survei lokasi melalui website:`,
      `• Unit: ${property.title} (${property.area})`,
      `• Tanggal: ${dateLabel}`,
      `• Jam: ${timeLabel}`,
      `• Nama: ${customerName}`,
      '',
      'Mohon konfirmasi jadwal kunjungan saya. Terima kasih.',
    ].join('\n');

    return buildWhatsAppUrl(settings.cs_wa_number, text);
  }, [
    customerName,
    formattedSelectedDate,
    property.area,
    property.title,
    selectedTime,
    settings.brand_name,
    settings.cs_wa_number,
    submittedSurvey,
  ]);

  const handlePrevMonth = () => {
    if (!canGoPrevMonth) return;
    const next = addMonths(viewYear, viewMonthIndex, -1);
    setViewYear(next.year);
    setViewMonthIndex(next.monthIndex);
  };

  const handleNextMonth = () => {
    if (!canGoNextMonth) return;
    const next = addMonths(viewYear, viewMonthIndex, 1);
    setViewYear(next.year);
    setViewMonthIndex(next.monthIndex);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || isSold) return;

    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    try {
      const response = await fetch('/api/surveys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId: property.id,
          customerName,
          customerPhone,
          surveyDate: selectedDate,
          surveyTime: selectedTime,
          notes,
          ...getStoredUtm(),
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        if (response.status === 409) {
          void loadSlotAvailability(selectedDate);
        }
        if (payload?.fieldErrors && typeof payload.fieldErrors === 'object') {
          setFieldErrors(payload.fieldErrors);
        }
        setFormError(
          payload?.error || 'Gagal menyimpan jadwal survei. Periksa kembali isian Anda.',
        );
        return;
      }

      setSubmittedSurvey({
        id: payload.data.id,
        surveyDate: payload.data.surveyDate,
        surveyTime: payload.data.surveyTime,
        status: payload.data.status,
        message: payload.message,
      });
    } catch {
      setFormError('Terjadi gangguan jaringan. Silakan coba beberapa saat lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 lg:pt-7">
      {/* Navigasi Kembali */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/properti/${property.slug}`}
          className="min-h-[48px] px-4 rounded-pill bg-surface border-[1.5px] border-line-strong hover:border-brand-secondary text-ink-primary text-[15px] font-semibold inline-flex items-center gap-2 shadow-card transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
        >
          <AppIcon name="arrow-left" size={20} />
          <span>Kembali ke Detail Unit</span>
        </Link>

        {initialUser.isLoggedIn ? (
          <Link
            href="/survei-saya"
            className="min-h-[48px] px-4 rounded-pill bg-brand-secondary-soft text-brand-secondary-text text-[14px] font-semibold inline-flex items-center gap-2 hover:bg-brand-secondary/20 transition-colors duration-150"
          >
            <AppIcon name="calendar" size={18} />
            <span>Lihat Riwayat Survei Saya</span>
          </Link>
        ) : null}
      </div>

      {/* Header Halaman */}
      <div className="mb-6">
        <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-brand-secondary-text">
          Penjadwalan Kunjungan Lokasi
        </p>
        <h1 className="mt-1 text-[26px] sm:text-[32px] font-extrabold text-ink-primary leading-[1.2]">
          Jadwalkan Survei Properti
        </h1>
        <p className="mt-2 text-[16px] sm:text-[17px] text-ink-secondary max-w-[65ch]">
          Pilih tanggal dan jam yang paling nyaman bagi Anda. Konsultan kami akan mendampingi kunjungan langsung di kawasan {property.area}.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* KOLOM KIRI: KALENDER, JAM & FORM KONTAK (7 COLS) */}
        <section className="lg:col-span-7 space-y-6 order-2 lg:order-1">
          {isSold ? (
            <div className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-6 sm:p-8 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-surface-subtle text-ink-secondary mx-auto flex items-center justify-center">
                <AppIcon name="shield-check" size={28} />
              </div>
              <h2 className="text-[22px] font-bold text-ink-primary">
                Unit Properti Sudah Terjual
              </h2>
              <p className="text-[16px] text-ink-secondary max-w-md mx-auto">
                Penjadwalan survei untuk unit ini telah ditutup. Silakan jelajahi unit serupa lainnya yang masih tersedia di {property.area}.
              </p>
              <Link
                href={`/?area=${encodeURIComponent(property.area)}&category=${encodeURIComponent(property.category)}`}
                className="min-h-[48px] px-6 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2"
              >
                <AppIcon name="search" size={20} />
                <span>Cari Unit Serupa</span>
              </Link>
            </div>
          ) : submittedSurvey ? (
            <div className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-6 sm:p-8 space-y-5">
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 rounded-2xl bg-wa-soft text-wa flex items-center justify-center shrink-0">
                  <AppIcon name="check-circle" size={28} />
                </div>
                <div className="min-w-0">
                  <StatusBadge status={submittedSurvey.status} />
                  <h2 className="mt-2.5 text-[23px] font-extrabold text-ink-primary leading-snug">
                    Jadwal Survei Berhasil Diajukan
                  </h2>
                  <p className="mt-1.5 text-[16px] text-ink-secondary leading-relaxed">
                    {submittedSurvey.message}
                  </p>
                </div>
              </div>

              <dl className="p-4 rounded-2xl bg-surface-subtle grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-[15px]">
                <div>
                  <dt className="text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                    Tanggal Kunjungan
                  </dt>
                  <dd className="mt-0.5 font-bold text-ink-primary">
                    {formatIndonesianDate(submittedSurvey.surveyDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                    Jam Kunjungan
                  </dt>
                  <dd className="mt-0.5 font-bold text-ink-primary tabular-nums">
                    {submittedSurvey.surveyTime}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                    Nama Pengunjung
                  </dt>
                  <dd className="mt-0.5 font-bold text-ink-primary">
                    {customerName}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                    Nomor WhatsApp
                  </dt>
                  <dd className="mt-0.5 font-bold text-ink-primary tabular-nums">
                    {customerPhone}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <a
                  href={confirmationWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-h-[52px] px-5 rounded-pill bg-wa hover:bg-wa-hover text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
                >
                  <AppIcon name="whatsapp" size={20} />
                  <span>Konfirmasi via WhatsApp CS</span>
                </a>

                {initialUser.isLoggedIn ? (
                  <Link
                    href="/survei-saya"
                    className="min-h-[52px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
                  >
                    <AppIcon name="calendar" size={20} />
                    <span>Riwayat Survei Saya</span>
                  </Link>
                ) : (
                  <Link
                    href={`/properti/${property.slug}`}
                    className="min-h-[52px] px-5 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
                  >
                    <AppIcon name="arrow-left" size={18} />
                    <span>Kembali ke Unit</span>
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
              {formError ? (
                <div
                  role="alert"
                  className="p-4 rounded-2xl bg-[var(--danger-soft)]/50 border border-[var(--danger-primary)] text-[var(--danger-primary)] text-[15px] font-semibold flex items-start gap-2.5"
                >
                  <AppIcon name="alert-circle" size={20} className="mt-0.5" />
                  <span>{formError}</span>
                </div>
              ) : null}

              {/* LANGKAH 1: KALENDER GRID SEL >= 48x48px */}
              <div className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-3.5 sm:p-6">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div>
                    <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-brand-secondary-text">
                      Langkah 1 dari 3
                    </p>
                    <h2 className="text-[20px] font-bold text-ink-primary">
                      Pilih Tanggal Survei
                    </h2>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!canGoPrevMonth}
                      onClick={handlePrevMonth}
                      aria-label="Bulan sebelumnya"
                      className="w-12 h-12 rounded-xl border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary disabled:bg-surface-subtle disabled:text-ink-muted disabled:border-line-subtle disabled:cursor-not-allowed flex items-center justify-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
                    >
                      <AppIcon name="chevron-left" size={20} />
                    </button>
                    <button
                      type="button"
                      disabled={!canGoNextMonth}
                      onClick={handleNextMonth}
                      aria-label="Bulan berikutnya"
                      className="w-12 h-12 rounded-xl border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary disabled:bg-surface-subtle disabled:text-ink-muted disabled:border-line-subtle disabled:cursor-not-allowed flex items-center justify-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
                    >
                      <AppIcon name="chevron-right" size={20} />
                    </button>
                  </div>
                </div>

                <p className="mb-3 text-[17px] font-bold text-ink-primary text-center">
                  {MONTH_NAMES_ID[viewMonthIndex]} {viewYear}
                </p>

                {/* Nama Hari */}
                <div className="grid grid-cols-7 gap-1 mb-1.5 text-center">
                  {WEEKDAY_LABELS.map((label) => (
                    <span
                      key={label}
                      className="py-1 text-[13px] font-bold text-ink-muted"
                    >
                      {label}
                    </span>
                  ))}
                </div>

                {/* Grid Tanggal (Sel >= 48px tinggi, lebar penuh kolom responsif) */}
                <div
                  role="grid"
                  aria-label={`Kalender ${MONTH_NAMES_ID[viewMonthIndex]} ${viewYear}`}
                  className="grid grid-cols-7 gap-1 sm:gap-1.5"
                >
                  {calendarCells.map((cell, idx) => {
                    if (!cell) {
                      return <span key={`empty-${idx}`} aria-hidden="true" />;
                    }

                    const active = cell.ymd === selectedDate;
                    const isToday = cell.ymd === todayYmd;

                    return (
                      <button
                        key={cell.ymd}
                        type="button"
                        disabled={cell.disabled}
                        aria-pressed={active}
                        aria-label={`${cell.day} ${MONTH_NAMES_ID[viewMonthIndex]} ${viewYear}${cell.disabled ? ' (sudah lewat)' : ''}`}
                        onClick={() => setSelectedDate(cell.ymd)}
                        className={`min-h-[48px] sm:min-w-[48px] w-full rounded-xl text-[15px] font-bold tabular-nums flex flex-col items-center justify-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
                          cell.disabled
                            ? 'bg-canvas text-ink-muted/45 cursor-not-allowed line-through'
                            : active
                              ? 'bg-brand-primary text-ink-inverse shadow-card'
                              : isToday
                                ? 'bg-brand-secondary-soft text-brand-secondary-text border-[1.5px] border-brand-secondary hover:bg-brand-secondary/20'
                                : 'bg-surface border border-line-subtle text-ink-primary hover:border-brand-secondary hover:bg-brand-secondary-soft/40'
                        }`}
                      >
                        <span>{cell.day}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4 p-3.5 rounded-xl bg-surface-subtle flex items-center gap-2.5 text-[15px]">
                  <AppIcon
                    name="calendar"
                    size={20}
                    className="text-brand-secondary-text"
                  />
                  <span className="text-ink-secondary">
                    Tanggal dipilih:{' '}
                    <strong className="text-ink-primary">
                      {formattedSelectedDate}
                    </strong>
                  </span>
                </div>

                {fieldErrors.surveyDate ? (
                  <p
                    role="alert"
                    className="mt-2 text-[14px] font-semibold text-[var(--danger-primary)] flex items-center gap-1.5"
                  >
                    <AppIcon name="alert-circle" size={16} />
                    <span>{fieldErrors.surveyDate}</span>
                  </p>
                ) : null}
              </div>

              {/* LANGKAH 2: PILIH JAM SURVEI */}
              <div className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6">
                <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-brand-secondary-text">
                  Langkah 2 dari 3
                </p>
                <h2 className="text-[20px] font-bold text-ink-primary">
                  Pilih Jam Kunjungan
                </h2>

                {loadingSlots ? (
                  <p className="mt-2 text-[13px] font-semibold text-ink-muted">
                    Memeriksa ketersediaan jam kunjungan...
                  </p>
                ) : null}

                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {SURVEY_TIME_SLOTS.map((slot) => {
                    const booked = bookedSlots.includes(slot);
                    const active = !booked && selectedTime === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={booked}
                        aria-pressed={active}
                        aria-label={booked ? `${slot} — Sudah Dipesan` : slot}
                        onClick={() => !booked && setSelectedTime(slot)}
                        className={`min-h-[54px] px-3 py-2 rounded-2xl border-[1.5px] text-[15px] font-bold tabular-nums flex flex-col items-center justify-center gap-0.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
                          booked
                            ? 'bg-surface-subtle border-line-subtle text-ink-muted cursor-not-allowed opacity-75'
                            : active
                              ? 'bg-brand-primary border-brand-primary text-ink-inverse shadow-card'
                              : 'bg-surface border-line-strong text-ink-primary hover:border-brand-secondary hover:bg-brand-secondary-soft/40'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <AppIcon name={booked ? 'x-circle' : 'clock'} size={17} />
                          <span className={booked ? 'line-through' : ''}>{slot}</span>
                        </span>
                        {booked ? (
                          <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--status-cancelled-text)]">
                            Sudah Dipesan
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                {allSlotsFull ? (
                  <p
                    role="alert"
                    className="mt-3 p-3 rounded-xl bg-[var(--status-pending-bg)] text-[var(--status-pending-text)] text-[14px] font-semibold flex items-center gap-2"
                  >
                    <AppIcon name="alert-circle" size={18} />
                    <span>
                      Seluruh slot kunjungan pada tanggal ini sudah penuh. Silakan pilih tanggal lain di kalender.
                    </span>
                  </p>
                ) : null}

                {fieldErrors.surveyTime ? (
                  <p
                    role="alert"
                    className="mt-2 text-[14px] font-semibold text-[var(--danger-primary)] flex items-center gap-1.5"
                  >
                    <AppIcon name="alert-circle" size={16} />
                    <span>{fieldErrors.surveyTime}</span>
                  </p>
                ) : null}
              </div>

              {/* LANGKAH 3: DATA KONTAK */}
              <div className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6 space-y-4">
                <div>
                  <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-brand-secondary-text">
                    Langkah 3 dari 3
                  </p>
                  <h2 className="text-[20px] font-bold text-ink-primary">
                    Data Pengunjung
                  </h2>
                  {initialUser.isLoggedIn ? (
                    <p className="mt-1 text-[14px] text-ink-muted">
                      Nama dan nomor WhatsApp diisi otomatis dari akun Anda, dan tetap dapat diubah bila perlu.
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="survey-name"
                    className="block text-[16px] font-semibold text-ink-primary mb-1.5"
                  >
                    Nama Lengkap
                  </label>
                  <input
                    id="survey-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Contoh: Bapak Budi Santoso"
                    className={`w-full min-h-[48px] px-4 rounded-sm bg-surface text-[16px] text-ink-primary placeholder:text-ink-muted focus:outline-none ${
                      fieldErrors.customerName
                        ? 'border-[2px] border-[var(--danger-primary)]'
                        : 'border-[1.5px] border-line-strong focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/20'
                    }`}
                  />
                  {fieldErrors.customerName ? (
                    <p
                      role="alert"
                      className="mt-1.5 text-[14px] font-semibold text-[var(--danger-primary)] flex items-center gap-1.5"
                    >
                      <AppIcon name="alert-circle" size={16} />
                      <span>{fieldErrors.customerName}</span>
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="survey-phone"
                    className="block text-[16px] font-semibold text-ink-primary mb-1.5"
                  >
                    Nomor WhatsApp Aktif
                  </label>
                  <input
                    id="survey-phone"
                    type="tel"
                    inputMode="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className={`w-full min-h-[48px] px-4 rounded-sm bg-surface text-[16px] tabular-nums text-ink-primary placeholder:text-ink-muted focus:outline-none ${
                      fieldErrors.customerPhone
                        ? 'border-[2px] border-[var(--danger-primary)]'
                        : 'border-[1.5px] border-line-strong focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/20'
                    }`}
                  />
                  {fieldErrors.customerPhone ? (
                    <p
                      role="alert"
                      className="mt-1.5 text-[14px] font-semibold text-[var(--danger-primary)] flex items-center gap-1.5"
                    >
                      <AppIcon name="alert-circle" size={16} />
                      <span>{fieldErrors.customerPhone}</span>
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="survey-notes"
                    className="block text-[16px] font-semibold text-ink-primary mb-1.5"
                  >
                    Catatan Tambahan{' '}
                    <span className="font-normal text-ink-muted">(Opsional)</span>
                  </label>
                  <textarea
                    id="survey-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Misal: Ingin melihat akses parkir dan lingkungan sekitar cluster."
                    className="w-full px-4 py-3 rounded-sm bg-surface border-[1.5px] border-line-strong focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/20 focus:outline-none text-[16px] text-ink-primary placeholder:text-ink-muted"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || allSlotsFull || bookedSlots.includes(selectedTime)}
                  className="w-full min-h-[52px] px-6 rounded-pill bg-brand-primary hover:bg-brand-primary-hover active:bg-brand-primary-active disabled:bg-surface-subtle disabled:text-ink-muted disabled:cursor-not-allowed text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
                >
                  <AppIcon name="calendar" size={20} />
                  <span>
                    {submitting
                      ? 'Menyimpan Jadwal Survei...'
                      : 'Konfirmasi Jadwal Survei'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </section>

        {/* KOLOM KANAN: KARTU RINGKASAN UNIT (5 COLS) */}
        <aside className="lg:col-span-5 lg:sticky lg:top-[96px] order-1 lg:order-2">
          <div className="bg-surface rounded-[24px] border border-line-subtle shadow-card overflow-hidden">
            <div className="relative aspect-[16/10] w-full bg-surface-subtle">
              {coverImage ? (
                <Image
                  src={coverImage}
                  alt={property.title}
                  fill
                  sizes="(max-width: 1023px) 100vw, 500px"
                  className="object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-ink-muted">
                  <AppIcon name="home" size={32} />
                </div>
              )}
              <div className="absolute top-3 left-3 flex items-center gap-2">
                <StatusBadge status={property.status} />
                <span className="px-2.5 py-1.5 rounded-sm bg-[#1F1C18]/85 text-white text-[12px] font-bold leading-none">
                  {property.area}
                </span>
              </div>
            </div>

            <div className="p-5 space-y-3">
              <p className="text-[13px] font-bold text-brand-secondary-text">
                {property.category} • {property.clusterName}
              </p>

              {/* Judul (20px bold) > Harga (17px semibold) */}
              <h2 className="text-[20px] lg:text-[21px] font-bold text-ink-primary leading-[1.3]">
                {property.title}
              </h2>

              <p className="text-[17px] lg:text-[18px] font-semibold text-brand-secondary-text tabular-nums">
                {formatRupiahHuman(property.price)}
              </p>

              <div className="p-3.5 rounded-xl bg-surface-subtle space-y-2 text-[14px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-ink-muted font-medium">Tanggal Dipilih</span>
                  <span className="font-bold text-ink-primary text-right">
                    {formattedSelectedDate}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-ink-muted font-medium">Jam Kunjungan</span>
                  <span className="font-bold text-ink-primary tabular-nums">
                    {selectedTime}
                  </span>
                </div>
              </div>

              {property.agent ? (
                <div className="pt-2 border-t border-line-subtle flex items-center gap-3">
                  <span className="w-10 h-10 rounded-full bg-brand-primary text-ink-inverse flex items-center justify-center shrink-0">
                    <AppIcon name="user" size={18} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold text-ink-muted">
                      Pendamping Survei (PIC)
                    </p>
                    <p className="text-[15px] font-bold text-ink-primary truncate">
                      {property.agent.name}
                    </p>
                  </div>
                </div>
              ) : null}

              <div className="pt-1 flex items-start gap-2 text-[13px] text-ink-muted">
                <AppIcon
                  name="shield-check"
                  size={18}
                  className="text-brand-secondary-text mt-0.5"
                />
                <span>
                  Alamat detail unit dan titik temu cluster akan dikirimkan konsultan setelah jadwal dikonfirmasi.
                </span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
