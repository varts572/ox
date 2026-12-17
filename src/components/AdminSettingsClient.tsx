'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';
import { AppIcon } from '@/components/AppIcon';
import { BrandLogo } from '@/components/BrandLogo';
import { AUDIT_ACTIONS } from '@/lib/audit-log';
import { buildWhatsAppUrl } from '@/lib/format';
import type { SiteSettings } from '@/lib/settings';

export interface AuditLogRow {
  id: string;
  actorId: string | null;
  actorEmail: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  summary: string;
  createdAt: string;
}

export interface AdminSettingsClientProps {
  initialSettings: SiteSettings;
  initialAuditLogs: AuditLogRow[];
  initialAuditTotal: number;
}

const AUDIT_ACTION_LABELS: Record<string, string> = {
  'settings.wa_updated': 'Ubah Nomor WA',
  'settings.updated': 'Ubah Brand',
  'property.updated': 'Ubah Harga/Status Unit',
  'property.deleted': 'Hapus Properti',
  'user.password_reset': 'Reset Sandi User',
  'user.deleted': 'Hapus Akun',
  'promo.csv_exported': 'Unduh CSV Promo',
};

function formatWibDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(date);
}

export function AdminSettingsClient({
  initialSettings,
  initialAuditLogs,
  initialAuditTotal,
}: AdminSettingsClientProps) {
  const router = useRouter();
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<'brand' | 'audit'>('brand');

  const [brandName, setBrandName] = useState(initialSettings.brand_name);
  const [logoUrl, setLogoUrl] = useState(initialSettings.brand_logo_url);
  const [adminWa, setAdminWa] = useState(initialSettings.admin_wa_number);
  const [csWa, setCsWa] = useState(initialSettings.cs_wa_number);

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // State Riwayat Audit Keamanan
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>(initialAuditLogs);
  const [auditActionFilter, setAuditActionFilter] = useState<string>('all');
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotalPages, setAuditTotalPages] = useState(
    Math.max(1, Math.ceil(initialAuditTotal / 20)),
  );
  const [auditTotal, setAuditTotal] = useState(initialAuditTotal);
  const [auditLoading, setAuditLoading] = useState(false);

  const fetchAuditLogs = useCallback(
    async (nextAction: string, nextPage: number) => {
      setAuditLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(nextPage),
          limit: '20',
        });
        if (nextAction !== 'all') params.set('action', nextAction);

        const res = await fetch(`/api/admin/audit-logs?${params.toString()}`, {
          cache: 'no-store',
        });
        const payload = await res.json();
        if (res.ok && Array.isArray(payload.data)) {
          setAuditLogs(payload.data);
          setAuditPage(payload.meta?.page ?? nextPage);
          setAuditTotalPages(payload.meta?.totalPages ?? 1);
          setAuditTotal(payload.meta?.total ?? payload.data.length);
        }
      } finally {
        setAuditLoading(false);
      }
    },
    [],
  );

  const handleUploadLogo = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadingLogo(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'brand');

      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        body: fd,
      });
      const payload = await res.json();
      if (!res.ok || !payload?.data?.url) {
        throw new Error(payload?.error || 'Gagal mengunggah file logo.');
      }

      setLogoUrl(payload.data.url as string);
      setSuccessMsg(
        'Logo berhasil diunggah ke Cloud Storage. Klik "Simpan Pengaturan Brand" untuk menerapkan ke seluruh situs.',
      );
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : 'Gagal mengunggah logo.',
      );
    } finally {
      setUploadingLogo(false);
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brand_name: brandName,
          brand_logo_url: logoUrl,
          admin_wa_number: adminWa,
          cs_wa_number: csWa,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setErrorMsg(payload?.error || 'Gagal menyimpan pengaturan.');
        return;
      }

      if (payload.data) {
        setBrandName(payload.data.brand_name);
        setLogoUrl(payload.data.brand_logo_url);
        setAdminWa(payload.data.admin_wa_number);
        setCsWa(payload.data.cs_wa_number);
      }
      setSuccessMsg(
        payload.message || 'Pengaturan brand & WhatsApp berhasil disimpan.',
      );
      void fetchAuditLogs(auditActionFilter, 1);
      router.refresh();
    } catch {
      setErrorMsg('Gangguan koneksi saat menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl space-y-6">
      <header>
        <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-brand-secondary-text">
          Rebranding Dinamis, Kontak WhatsApp &amp; Audit Keamanan
        </p>
        <h1 className="mt-1 text-[26px] sm:text-[32px] font-extrabold text-ink-primary leading-tight">
          Pengaturan Brand &amp; Keamanan Sistem
        </h1>
        <p className="mt-1 text-[16px] text-ink-secondary">
          Kelola identitas brand, nomor WhatsApp resmi, serta pantau riwayat audit aktivitas sensitif admin.
        </p>
      </header>

      {/* Tab Switcher */}
      <div
        role="tablist"
        aria-label="Tab Pengaturan Admin"
        className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'brand'}
          onClick={() => setActiveTab('brand')}
          className={`min-h-[54px] px-5 rounded-2xl border-[1.5px] text-[15px] font-bold flex items-center justify-between gap-2 transition-colors duration-150 ${
            activeTab === 'brand'
              ? 'bg-brand-primary border-brand-primary text-ink-inverse shadow-card'
              : 'bg-surface border-line-strong text-ink-primary hover:border-brand-secondary'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <AppIcon name="settings" size={20} />
            <span>Pengaturan Brand &amp; WA</span>
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'audit'}
          onClick={() => {
            setActiveTab('audit');
            void fetchAuditLogs(auditActionFilter, auditPage);
          }}
          className={`min-h-[54px] px-5 rounded-2xl border-[1.5px] text-[15px] font-bold flex items-center justify-between gap-2 transition-colors duration-150 ${
            activeTab === 'audit'
              ? 'bg-brand-primary border-brand-primary text-ink-inverse shadow-card'
              : 'bg-surface border-line-strong text-ink-primary hover:border-brand-secondary'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <AppIcon name="shield-check" size={20} />
            <span>Riwayat Audit Keamanan</span>
          </span>
          <span className="tabular-nums text-[13px] opacity-85">
            {auditTotal} log
          </span>
        </button>
      </div>

      {activeTab === 'brand' ? (
        <div className="space-y-6">
          {/* Live Preview BrandLogo pada Permukaan Terang & Gelap */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-[22px] bg-surface border border-line-subtle shadow-card p-5">
              <p className="text-[12px] font-bold uppercase tracking-[0.06em] text-ink-muted mb-3">
                Pratinjau Navbar Terang
              </p>
              <BrandLogo
                variant="dark"
                brandName={brandName || 'OXA NOBLE'}
                logoUrl={logoUrl || null}
              />
            </div>

            <div className="rounded-[22px] bg-brand-primary border border-white/15 shadow-card p-5">
              <p className="text-[12px] font-bold uppercase tracking-[0.06em] text-white/70 mb-3">
                Pratinjau Floating Glass Pill (Beranda)
              </p>
              <BrandLogo
                variant="light"
                brandName={brandName || 'OXA NOBLE'}
                logoUrl={logoUrl || null}
              />
            </div>
          </section>

          <form
            onSubmit={handleSave}
            className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-6 sm:p-7 space-y-5"
          >
            {errorMsg ? (
              <div
                role="alert"
                className="p-4 rounded-xl bg-[var(--danger-soft)]/50 border border-[var(--danger-primary)] text-[14px] font-semibold text-[var(--danger-primary)] flex items-start gap-2"
              >
                <AppIcon name="alert-circle" size={18} className="mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            ) : null}

            {successMsg ? (
              <div
                role="status"
                className="p-4 rounded-xl bg-wa-soft border border-wa/35 text-[14px] font-semibold text-[var(--status-available-text)] flex items-start gap-2"
              >
                <AppIcon name="check-circle" size={18} className="mt-0.5" />
                <span>{successMsg}</span>
              </div>
            ) : null}

            <div>
              <label
                htmlFor="set-brand-name"
                className="block text-[16px] font-semibold text-ink-primary mb-1.5"
              >
                Nama Brand (Wordmark &amp; Judul Situs)
              </label>
              <input
                id="set-brand-name"
                type="text"
                required
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="OXA NOBLE"
                className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] text-ink-primary focus:border-brand-secondary focus:outline-none"
              />
            </div>

            {/* Upload Logo ke Cloud Storage */}
            <div className="p-4 sm:p-5 rounded-2xl bg-canvas border border-line-subtle space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-[16px] font-bold text-ink-primary">
                    Logo Kustom Perusahaan (Opsional)
                  </p>
                  <p className="text-[14px] text-ink-muted">
                    Format PNG transparan / WebP / JPG maksimal 5MB. Kosongkan untuk memakai wordmark arsitektural default.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={logoInputRef}
                    id="brand-logo-upload"
                    type="file"
                    accept="image/png,image/webp,image/jpeg"
                    onChange={handleUploadLogo}
                    className="sr-only"
                  />
                  <label
                    htmlFor="brand-logo-upload"
                    className={`min-h-[46px] px-4 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer ${
                      uploadingLogo ? 'opacity-60 pointer-events-none' : ''
                    }`}
                  >
                    <AppIcon name="upload" size={18} />
                    <span>{uploadingLogo ? 'Mengunggah...' : 'Unggah Logo'}</span>
                  </label>

                  {logoUrl ? (
                    <button
                      type="button"
                      onClick={() => setLogoUrl('')}
                      className="min-h-[46px] px-4 rounded-pill border border-line-strong bg-surface text-[14px] font-semibold text-ink-secondary"
                    >
                      Pakai Wordmark Default
                    </button>
                  ) : null}
                </div>
              </div>

              {logoUrl ? (
                <p className="text-[12px] font-mono text-ink-muted break-all">
                  URL aktif: {logoUrl}
                </p>
              ) : null}
            </div>

            {/* Nomor WhatsApp Admin & CS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="set-admin-wa"
                  className="block text-[16px] font-semibold text-ink-primary mb-1.5"
                >
                  Nomor WA Admin (Tombol Navbar)
                </label>
                <input
                  id="set-admin-wa"
                  type="tel"
                  required
                  value={adminWa}
                  onChange={(e) => setAdminWa(e.target.value)}
                  placeholder="628118880101"
                  className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] tabular-nums"
                />
                <a
                  href={buildWhatsAppUrl(adminWa)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1.5 inline-flex items-center gap-1 text-[13px] font-semibold text-wa hover:underline"
                >
                  <AppIcon name="whatsapp" size={15} />
                  <span>Uji link WA Admin</span>
                </a>
              </div>

              <div>
                <label
                  htmlFor="set-cs-wa"
                  className="block text-[16px] font-semibold text-ink-primary mb-1.5"
                >
                  Nomor WA CS (Detail Unit &amp; Chatbot AI)
                </label>
                <input
                  id="set-cs-wa"
                  type="tel"
                  required
                  value={csWa}
                  onChange={(e) => setCsWa(e.target.value)}
                  placeholder="628118880202"
                  className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] tabular-nums"
                />
                <a
                  href={buildWhatsAppUrl(csWa)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1.5 inline-flex items-center gap-1 text-[13px] font-semibold text-wa hover:underline"
                >
                  <AppIcon name="whatsapp" size={15} />
                  <span>Uji link WA CS</span>
                </a>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="min-h-[52px] px-7 rounded-pill bg-brand-primary hover:bg-brand-primary-hover disabled:bg-surface-subtle disabled:text-ink-muted text-ink-inverse text-[16px] font-semibold inline-flex items-center gap-2 transition-colors duration-150"
            >
              <AppIcon name="check" size={20} />
              <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan Brand'}</span>
            </button>
          </form>
        </div>
      ) : (
        /* TAB 2: RIWAYAT AUDIT KEAMANAN */
        <section className="space-y-4">
          <div className="bg-surface rounded-[20px] border border-line-subtle shadow-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {['all', ...AUDIT_ACTIONS].map((act) => {
                const active = auditActionFilter === act;
                return (
                  <button
                    key={act}
                    type="button"
                    onClick={() => {
                      setAuditActionFilter(act);
                      void fetchAuditLogs(act, 1);
                    }}
                    className={`min-h-[44px] px-3.5 rounded-pill border text-[13px] font-semibold transition-colors duration-150 ${
                      active
                        ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                        : 'bg-surface border-line-subtle text-ink-secondary hover:border-brand-secondary'
                    }`}
                  >
                    {act === 'all' ? 'Semua Aktivitas' : AUDIT_ACTION_LABELS[act] ?? act}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={auditLoading}
              onClick={() => void fetchAuditLogs(auditActionFilter, auditPage)}
              className="min-h-[44px] px-4 rounded-pill border border-line-strong bg-surface text-[13px] font-bold text-ink-primary shrink-0"
            >
              {auditLoading ? 'Memuat...' : 'Muat Ulang'}
            </button>
          </div>

          <div className="bg-surface rounded-[24px] border border-line-subtle shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left border-collapse">
                <thead>
                  <tr className="bg-surface-subtle border-b border-line-subtle text-[13px] font-extrabold uppercase tracking-[0.05em] text-ink-secondary">
                    <th className="p-4">Waktu (WIB)</th>
                    <th className="p-4">Pelaku</th>
                    <th className="p-4">Aksi</th>
                    <th className="p-4">Ringkasan Perubahan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle text-[14px]">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="p-10 text-center text-[15px] text-ink-muted"
                      >
                        Belum ada catatan audit keamanan pada filter ini.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-canvas/60">
                        <td className="p-4 whitespace-nowrap text-[13px] font-semibold text-ink-muted tabular-nums">
                          {formatWibDateTime(log.createdAt)}
                        </td>
                        <td className="p-4 whitespace-nowrap font-semibold text-ink-primary">
                          {log.actorEmail ?? 'Sistem'}
                        </td>
                        <td className="p-4 whitespace-nowrap">
                          <span className="inline-flex px-2.5 py-1 rounded-sm bg-brand-secondary-soft text-brand-secondary-text text-[12px] font-bold">
                            {AUDIT_ACTION_LABELS[log.action] ?? log.action}
                          </span>
                        </td>
                        <td className="p-4 text-ink-secondary leading-relaxed">
                          {log.summary}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {auditTotalPages > 1 ? (
              <div className="p-4 border-t border-line-subtle flex items-center justify-between gap-3">
                <p className="text-[13px] font-semibold text-ink-muted tabular-nums">
                  Halaman {auditPage} dari {auditTotalPages} ({auditTotal} catatan)
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={auditPage <= 1 || auditLoading}
                    onClick={() =>
                      void fetchAuditLogs(auditActionFilter, auditPage - 1)
                    }
                    className="min-h-[44px] px-4 rounded-pill border border-line-strong bg-surface disabled:opacity-45 text-[14px] font-semibold"
                  >
                    Sebelumnya
                  </button>
                  <button
                    type="button"
                    disabled={auditPage >= auditTotalPages || auditLoading}
                    onClick={() =>
                      void fetchAuditLogs(auditActionFilter, auditPage + 1)
                    }
                    className="min-h-[44px] px-4 rounded-pill border border-line-strong bg-surface disabled:opacity-45 text-[14px] font-semibold"
                  >
                    Berikutnya
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </section>
      )}
    </div>
  );
}
