'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { AppIcon } from '@/components/AppIcon';
import { StatusBadge } from '@/components/StatusBadge';
import { buildWhatsAppUrl } from '@/lib/format';
import { buildSurveyConfirmationWaMessage } from '@/lib/survey-slots';
import {
  formatIndonesianDate,
  SURVEY_STATUSES,
  SURVEY_TIME_SLOTS,
  type SurveyStatus,
  type SurveyTimeSlot,
} from '@/lib/validators';

export interface CrmSurveyRow {
  id: string;
  propertyId: string;
  agentId: string | null;
  customerName: string;
  customerPhone: string;
  surveyDate: string;
  surveyTime: string;
  status: string;
  notes: string | null;
  createdAt: string;
  property: {
    id: string;
    title: string;
    slug: string;
    area: string;
    category: string;
    price: number;
  };
  agent: {
    id: string;
    name: string;
  } | null;
}

export interface CrmSurveysClientProps {
  panel: 'admin' | 'agen';
  todayYmd: string;
  initialSurveys: CrmSurveyRow[];
  properties: Array<{ id: string; title: string; area: string; category: string }>;
  agents: Array<{ id: string; name: string }>;
}

export function CrmSurveysClient({
  panel,
  todayYmd,
  initialSurveys,
  properties,
  agents,
}: CrmSurveysClientProps) {
  const isAdmin = panel === 'admin';

  const [surveys, setSurveys] = useState<CrmSurveyRow[]>(initialSurveys);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form Tambah Survei Manual
  const [createOpen, setCreateOpen] = useState(false);
  const [propertyId, setPropertyId] = useState(properties[0]?.id ?? '');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [surveyDate, setSurveyDate] = useState(todayYmd);
  const [surveyTime, setSurveyTime] = useState<SurveyTimeSlot>('11:00 WIB');
  const [status, setStatus] = useState<SurveyStatus>('Dikonfirmasi');
  const [agentId, setAgentId] = useState(agents[0]?.id ?? '');
  const [notes, setNotes] = useState('');
  const [creating, setCreating] = useState(false);

  const filteredSurveys = useMemo(() => {
    const q = search.trim().toLowerCase();
    return surveys.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (!q) return true;
      return (
        row.customerName.toLowerCase().includes(q) ||
        row.customerPhone.includes(q) ||
        row.property.title.toLowerCase().includes(q)
      );
    });
  }, [search, statusFilter, surveys]);

  const handleUpdateSurvey = async (
    id: string,
    payload: { status?: SurveyStatus; agentId?: string | null },
  ) => {
    setBusyId(id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/crm/surveys/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await res.json();
      if (!res.ok) {
        setErrorMsg(result?.error || 'Gagal memperbarui jadwal survei.');
        return;
      }

      const updated = result.data as CrmSurveyRow;
      setSurveys((prev) => prev.map((s) => (s.id === id ? updated : s)));
      setNotice(`Jadwal survei "${updated.customerName}" diperbarui.`);
    } catch {
      setErrorMsg('Gangguan koneksi saat memperbarui survei.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateManualSurvey = async (event: React.FormEvent) => {
    event.preventDefault();
    if (creating) return;

    setCreating(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/crm/surveys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId,
          customerName,
          customerPhone,
          surveyDate,
          surveyTime,
          status,
          agentId: isAdmin ? agentId || null : null,
          notes: notes || null,
        }),
      });
      const result = await res.json();
      if (!res.ok) {
        setErrorMsg(result?.error || 'Gagal menyimpan survei manual.');
        return;
      }

      setSurveys((prev) => [result.data as CrmSurveyRow, ...prev]);
      setCustomerName('');
      setCustomerPhone('');
      setNotes('');
      setCreateOpen(false);
      setNotice(
        result.message || 'Survei manual ditambahkan & disinkronkan ke CRM.',
      );
    } catch {
      setErrorMsg('Gangguan koneksi saat membuat survei manual.');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteSurvey = async (row: CrmSurveyRow) => {
    if (!isAdmin) return;
    if (
      !window.confirm(
        `Hapus jadwal survei "${row.customerName}" pada ${formatIndonesianDate(row.surveyDate)}?`,
      )
    ) {
      return;
    }

    setBusyId(row.id);
    try {
      const res = await fetch(`/api/crm/surveys/${row.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setSurveys((prev) => prev.filter((item) => item.id !== row.id));
        setNotice('Jadwal survei dihapus.');
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-brand-secondary-text">
            Manajemen Kunjungan Lokasi
          </p>
          <h1 className="mt-1 text-[26px] sm:text-[32px] font-extrabold text-ink-primary leading-tight">
            Jadwal Survei {isAdmin ? 'Semua Unit' : 'Saya'} ({surveys.length})
          </h1>
          <p className="mt-1 text-[16px] text-ink-secondary">
            Konfirmasi jadwal dari pelanggan web maupun catat jadwal survei manual dari WhatsApp.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setErrorMsg(null);
            setCreateOpen(true);
          }}
          className="min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[15px] font-semibold inline-flex items-center justify-center gap-2 shrink-0"
        >
          <AppIcon name="plus" size={20} />
          <span>Input Survei Manual</span>
        </button>
      </header>

      {notice ? (
        <div
          role="status"
          className="rounded-xl bg-wa-soft border border-wa/35 px-4 py-3 flex items-center justify-between gap-3 text-[14px] font-semibold text-[var(--status-available-text)]"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Tutup pesan"
            className="min-w-[36px] min-h-[36px] rounded-full hover:bg-wa/15 flex items-center justify-center"
          >
            <AppIcon name="close" size={16} />
          </button>
        </div>
      ) : null}

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl bg-[var(--danger-soft)]/50 border border-[var(--danger-primary)] px-4 py-3 text-[14px] font-semibold text-[var(--danger-primary)]"
        >
          {errorMsg}
        </div>
      ) : null}

      {/* Modal Input Survei Manual */}
      {createOpen ? (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <button
            type="button"
            aria-label="Tutup form survei manual"
            onClick={() => setCreateOpen(false)}
            className="fixed inset-0 bg-[#171512]/55 backdrop-blur-[2px]"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Input Survei Manual"
            className="relative z-10 w-full sm:max-w-lg max-h-[90dvh] bg-surface rounded-t-[24px] sm:rounded-[24px] shadow-floating flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-line-subtle flex items-center justify-between">
              <h2 className="text-[20px] font-bold text-ink-primary">
                Input Jadwal Survei Manual
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="min-h-[44px] px-3.5 rounded-pill border border-line-strong text-[14px] font-semibold"
              >
                Tutup
              </button>
            </div>

            <form
              onSubmit={handleCreateManualSurvey}
              className="p-5 overflow-y-auto space-y-4 pb-[calc(20px+env(safe-area-inset-bottom))]"
            >
              <div>
                <label
                  htmlFor="sv-prop"
                  className="block text-[15px] font-semibold text-ink-primary mb-1"
                >
                  Unit Properti
                </label>
                <select
                  id="sv-prop"
                  required
                  value={propertyId}
                  onChange={(e) => setPropertyId(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-sm bg-surface border-[1.5px] border-line-strong text-[15px]"
                >
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.area})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="sv-name"
                    className="block text-[15px] font-semibold text-ink-primary mb-1"
                  >
                    Nama Pelanggan
                  </label>
                  <input
                    id="sv-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Bapak / Ibu..."
                    className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sv-phone"
                    className="block text-[15px] font-semibold text-ink-primary mb-1"
                  >
                    Nomor WhatsApp
                  </label>
                  <input
                    id="sv-phone"
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="081234567890"
                    className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="sv-date"
                    className="block text-[15px] font-semibold text-ink-primary mb-1"
                  >
                    Tanggal Survei
                  </label>
                  <input
                    id="sv-date"
                    type="date"
                    required
                    value={surveyDate}
                    onChange={(e) => setSurveyDate(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sv-time"
                    className="block text-[15px] font-semibold text-ink-primary mb-1"
                  >
                    Jam Survei
                  </label>
                  <select
                    id="sv-time"
                    value={surveyTime}
                    onChange={(e) =>
                      setSurveyTime(e.target.value as SurveyTimeSlot)
                    }
                    className="w-full min-h-[48px] px-3.5 rounded-sm bg-surface border-[1.5px] border-line-strong text-[15px]"
                  >
                    {SURVEY_TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="sv-status"
                    className="block text-[15px] font-semibold text-ink-primary mb-1"
                  >
                    Status Awal
                  </label>
                  <select
                    id="sv-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as SurveyStatus)}
                    className="w-full min-h-[48px] px-3.5 rounded-sm bg-surface border-[1.5px] border-line-strong text-[15px]"
                  >
                    {SURVEY_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                {isAdmin ? (
                  <div>
                    <label
                      htmlFor="sv-agent"
                      className="block text-[15px] font-semibold text-ink-primary mb-1"
                    >
                      Agen Pendamping
                    </label>
                    <select
                      id="sv-agent"
                      value={agentId}
                      onChange={(e) => setAgentId(e.target.value)}
                      className="w-full min-h-[48px] px-3.5 rounded-sm bg-surface border-[1.5px] border-line-strong text-[15px]"
                    >
                      <option value="">Ikuti PIC Unit</option>
                      {agents.map((ag) => (
                        <option key={ag.id} value={ag.id}>
                          {ag.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="sv-notes"
                  className="block text-[15px] font-semibold text-ink-primary mb-1"
                >
                  Catatan (Opsional)
                </label>
                <textarea
                  id="sv-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Titik temu, jumlah rombongan, dll."
                  className="w-full px-4 py-3 rounded-sm bg-surface border-[1.5px] border-line-strong text-[15px]"
                />
              </div>

              <button
                type="submit"
                disabled={creating}
                className="w-full min-h-[50px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2"
              >
                <AppIcon name="calendar" size={18} />
                <span>{creating ? 'Menyimpan...' : 'Simpan Jadwal Survei'}</span>
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {/* Filter Toolbar */}
      <div className="bg-surface rounded-[20px] border border-line-subtle shadow-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <AppIcon
            name="search"
            size={18}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari pelanggan atau nama unit..."
            className="w-full min-h-[46px] pl-10 pr-4 rounded-sm bg-canvas border border-line-strong text-[15px]"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {['all', ...SURVEY_STATUSES].map((st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`min-h-[42px] px-3.5 rounded-pill border text-[13px] font-semibold shrink-0 ${
                  active
                    ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                    : 'bg-surface border-line-subtle text-ink-secondary hover:border-brand-secondary'
                }`}
              >
                {st === 'all' ? 'Semua Status' : st}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tabel Jadwal Survei */}
      <section className="bg-surface rounded-[24px] border border-line-subtle shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left border-collapse">
            <thead>
              <tr className="bg-surface-subtle border-b border-line-subtle text-[13px] font-extrabold uppercase tracking-[0.05em] text-ink-secondary">
                <th className="p-4">Pelanggan</th>
                <th className="p-4">Unit Properti</th>
                <th className="p-4">Tanggal &amp; Jam</th>
                <th className="p-4">Agen PIC</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle text-[14px]">
              {filteredSurveys.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="p-10 text-center text-[15px] text-ink-muted"
                  >
                    Belum ada jadwal survei yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                filteredSurveys.map((row) => {
                  const isBusy = busyId === row.id;
                  const waUrl = buildWhatsAppUrl(
                    row.customerPhone,
                    buildSurveyConfirmationWaMessage({
                      customerName: row.customerName,
                      propertyTitle: row.property.title,
                      surveyDateIso: row.surveyDate,
                      surveyTime: row.surveyTime,
                      status: row.status,
                    }),
                  );
                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-canvas/60 transition-colors duration-150"
                    >
                      <td className="p-4">
                        <p className="font-bold text-ink-primary">
                          {row.customerName}
                        </p>
                        <p className="text-[12px] text-ink-muted tabular-nums">
                          {row.customerPhone}
                        </p>
                        {row.notes ? (
                          <p className="mt-1 text-[12px] text-ink-secondary line-clamp-2 max-w-[220px]">
                            {row.notes}
                          </p>
                        ) : null}
                      </td>

                      <td className="p-4">
                        <Link
                          href={`/properti/${row.property.slug}`}
                          target="_blank"
                          className="font-bold text-ink-primary hover:text-brand-secondary-text line-clamp-1"
                        >
                          {row.property.title}
                        </Link>
                        <p className="text-[12px] font-semibold text-brand-secondary-text">
                          {row.property.area} • {row.property.category}
                        </p>
                      </td>

                      <td className="p-4 whitespace-nowrap">
                        <p className="font-bold text-ink-primary">
                          {formatIndonesianDate(row.surveyDate)}
                        </p>
                        <p className="text-[13px] font-semibold text-brand-secondary-text tabular-nums">
                          {row.surveyTime}
                        </p>
                      </td>

                      <td className="p-4 whitespace-nowrap">
                        {isAdmin ? (
                          <select
                            aria-label={`Agen PIC survei ${row.customerName}`}
                            disabled={isBusy}
                            value={row.agentId ?? ''}
                            onChange={(e) =>
                              void handleUpdateSurvey(row.id, {
                                agentId: e.target.value || null,
                              })
                            }
                            className="min-h-[40px] px-2.5 rounded-lg bg-canvas border border-line-strong text-[13px] font-semibold"
                          >
                            <option value="">Belum ditugaskan</option>
                            {agents.map((ag) => (
                              <option key={ag.id} value={ag.id}>
                                {ag.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="font-semibold text-ink-primary">
                            {row.agent?.name ?? 'Anda'}
                          </span>
                        )}
                      </td>

                      <td className="p-4 whitespace-nowrap">
                        <div className="space-y-1.5">
                          <StatusBadge status={row.status} />
                          <select
                            aria-label={`Ubah status survei ${row.customerName}`}
                            disabled={isBusy}
                            value={row.status}
                            onChange={(e) =>
                              void handleUpdateSurvey(row.id, {
                                status: e.target.value as SurveyStatus,
                              })
                            }
                            className="block min-h-[36px] px-2.5 rounded-lg bg-surface border border-line-strong text-[12px] font-bold"
                          >
                            {SURVEY_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                Set: {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>

                      <td className="p-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-2">
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[44px] px-4 rounded-pill bg-wa hover:bg-wa-hover text-ink-inverse text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors duration-150"
                          >
                            <AppIcon name="whatsapp" size={16} />
                            <span>Kirim Konfirmasi / Pengingat WA</span>
                          </a>
                          {isAdmin ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteSurvey(row)}
                              aria-label={`Hapus survei ${row.customerName}`}
                              className="min-h-[40px] px-3 rounded-pill border border-line-strong hover:border-[var(--danger-primary)] hover:text-[var(--danger-primary)] text-ink-secondary text-[13px] font-semibold inline-flex items-center gap-1"
                            >
                              <AppIcon name="trash" size={15} />
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
