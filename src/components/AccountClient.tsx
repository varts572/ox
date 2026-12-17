'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AppIcon } from '@/components/AppIcon';

export interface AccountProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'customer' | 'agen' | 'admin';
  promoOptIn: boolean;
  surveyCount: number;
  favoriteCount: number;
  savedFilterCount: number;
}

export interface AccountClientProps {
  profile: AccountProfile;
}

export function AccountClient({ profile }: AccountClientProps) {
  const router = useRouter();

  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [promoOptIn, setPromoOptIn] = useState(profile.promoOptIn);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setFieldErrors({});

    try {
      const response = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone,
          promoOptIn,
          currentPassword: currentPassword || undefined,
          newPassword: newPassword || undefined,
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        if (payload?.fieldErrors && typeof payload.fieldErrors === 'object') {
          setFieldErrors(payload.fieldErrors);
        }
        setErrorMsg(payload?.error || 'Gagal menyimpan perubahan profil.');
        return;
      }

      setSuccessMsg(payload?.message || 'Perubahan profil berhasil disimpan.');
      setCurrentPassword('');
      setNewPassword('');
      router.refresh();
    } catch {
      setErrorMsg('Terjadi gangguan jaringan. Silakan coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/');
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  const roleBadgeLabel =
    profile.role === 'admin'
      ? 'Administrator'
      : profile.role === 'agen'
        ? 'Agen Properti'
        : 'Pelanggan';

  return (
    <div className="max-w-[960px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-5 lg:pt-8 space-y-6">
      {/* Header Profil */}
      <header className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-brand-primary text-ink-inverse flex items-center justify-center shrink-0">
            <AppIcon name="user" size={26} />
          </div>
          <div className="min-w-0">
            <span className="inline-flex items-center px-2.5 py-1 rounded-sm bg-brand-secondary-soft text-brand-secondary-text text-[12px] font-bold">
              {roleBadgeLabel}
            </span>
            <h1 className="mt-1 text-[24px] sm:text-[28px] font-extrabold text-ink-primary truncate">
              {name || profile.name}
            </h1>
            <p className="text-[15px] text-ink-muted truncate">{profile.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {profile.role === 'admin' ? (
            <Link
              href="/admin"
              className="min-h-[48px] px-4 rounded-pill bg-brand-secondary text-white text-[14px] font-semibold inline-flex items-center gap-2"
            >
              <AppIcon name="dashboard" size={18} />
              <span>Buka Panel Admin</span>
            </Link>
          ) : null}

          {profile.role === 'agen' ? (
            <Link
              href="/agen"
              className="min-h-[48px] px-4 rounded-pill bg-brand-secondary text-white text-[14px] font-semibold inline-flex items-center gap-2"
            >
              <AppIcon name="dashboard" size={18} />
              <span>Buka Panel Agen</span>
            </Link>
          ) : null}

          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="min-h-[48px] px-4 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-[var(--danger-primary)] hover:text-[var(--danger-primary)] text-ink-primary text-[14px] font-semibold inline-flex items-center gap-2 transition-colors duration-150"
          >
            <AppIcon name="logout" size={18} />
            <span>{loggingOut ? 'Keluar...' : 'Keluar Akun'}</span>
          </button>
        </div>
      </header>

      {/* Pintasan Cepat: Survei Saya & Favorit */}
      <section aria-label="Pintasan Akun" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          href="/survei-saya"
          className="bg-surface rounded-[22px] border border-line-subtle hover:border-brand-secondary shadow-card p-5 flex items-center justify-between gap-4 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="w-12 h-12 rounded-2xl bg-brand-secondary-soft text-brand-secondary-text flex items-center justify-center shrink-0">
              <AppIcon name="calendar" size={24} />
            </span>
            <div className="min-w-0">
              <h2 className="text-[19px] font-bold text-ink-primary">
                Riwayat Survei Lokasi
              </h2>
              <p className="text-[14px] text-ink-secondary tabular-nums">
                {profile.surveyCount} jadwal survei tercatat
              </p>
            </div>
          </div>
          <AppIcon name="chevron-right" size={22} className="text-ink-muted" />
        </Link>

        <Link
          href="/favorit"
          className="bg-surface rounded-[22px] border border-line-subtle hover:border-brand-secondary shadow-card p-5 flex items-center justify-between gap-4 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="w-12 h-12 rounded-2xl bg-brand-secondary-soft text-brand-secondary-text flex items-center justify-center shrink-0">
              <AppIcon name="heart" size={24} />
            </span>
            <div className="min-w-0">
              <h2 className="text-[19px] font-bold text-ink-primary">
                Favorit &amp; Filter Tersimpan
              </h2>
              <p className="text-[14px] text-ink-secondary tabular-nums">
                {profile.favoriteCount} unit • {profile.savedFilterCount} filter
              </p>
            </div>
          </div>
          <AppIcon name="chevron-right" size={22} className="text-ink-muted" />
        </Link>
      </section>

      {/* Form Edit Profil & Sakelar Izin Promosi */}
      <section className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-6 sm:p-7 space-y-5">
        <div>
          <h2 className="text-[22px] font-bold text-ink-primary">
            Pengaturan Profil &amp; Izin Promosi
          </h2>
          <p className="mt-1 text-[15px] text-ink-secondary">
            Data ini juga digunakan untuk mengisi formulir jadwal survei secara otomatis.
          </p>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4" noValidate>
          {errorMsg ? (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-[var(--danger-soft)]/50 border border-[var(--danger-primary)] text-[var(--danger-primary)] text-[14px] font-semibold flex items-start gap-2"
            >
              <AppIcon name="alert-circle" size={18} className="mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          {successMsg ? (
            <div
              role="status"
              className="p-3.5 rounded-xl bg-wa-soft border border-wa/30 text-[var(--status-available-text)] text-[14px] font-semibold flex items-start gap-2"
            >
              <AppIcon name="check-circle" size={18} className="mt-0.5" />
              <span>{successMsg}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="account-name"
                className="block text-[16px] font-semibold text-ink-primary mb-1.5"
              >
                Nama Lengkap
              </label>
              <input
                id="account-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={`w-full min-h-[48px] px-4 rounded-sm bg-surface text-[16px] text-ink-primary focus:outline-none ${
                  fieldErrors.name
                    ? 'border-[2px] border-[var(--danger-primary)]'
                    : 'border-[1.5px] border-line-strong focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/20'
                }`}
              />
              {fieldErrors.name ? (
                <p
                  role="alert"
                  className="mt-1 text-[13px] font-semibold text-[var(--danger-primary)]"
                >
                  {fieldErrors.name}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="account-phone"
                className="block text-[16px] font-semibold text-ink-primary mb-1.5"
              >
                Nomor WhatsApp
              </label>
              <input
                id="account-phone"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Contoh: 081234567890"
                className={`w-full min-h-[48px] px-4 rounded-sm bg-surface text-[16px] tabular-nums text-ink-primary focus:outline-none ${
                  fieldErrors.phone
                    ? 'border-[2px] border-[var(--danger-primary)]'
                    : 'border-[1.5px] border-line-strong focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/20'
                }`}
              />
              {fieldErrors.phone ? (
                <p
                  role="alert"
                  className="mt-1 text-[13px] font-semibold text-[var(--danger-primary)]"
                >
                  {fieldErrors.phone}
                </p>
              ) : null}
            </div>
          </div>

          {/* Sakelar Izin Promosi */}
          <div className="p-4 sm:p-5 rounded-2xl bg-surface-subtle flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[16px] font-bold text-ink-primary">
                Izin Informasi Promo &amp; Listing Baru
              </p>
              <p className="text-[14px] text-ink-secondary mt-0.5">
                {promoOptIn
                  ? 'Aktif — Anda bersedia menerima info unit baru & promo pilihan PIK 1 & PIK 2.'
                  : 'Nonaktif — Kami tidak akan mengirimkan pesan promosi ke akun Anda.'}
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={promoOptIn}
              aria-label="Sakelar izin promosi"
              onClick={() => setPromoOptIn((prev) => !prev)}
              className={`relative w-[60px] h-[34px] rounded-pill shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
                promoOptIn ? 'bg-brand-primary' : 'bg-line-strong'
              }`}
            >
              <span
                className={`block w-[26px] h-[26px] rounded-full bg-white shadow-sm transition-transform duration-150 ${
                  promoOptIn ? 'translate-x-[30px]' : 'translate-x-[4px]'
                }`}
              />
            </button>
          </div>

          {/* Ganti Kata Sandi Opsional */}
          <div className="pt-3 border-t border-line-subtle space-y-3">
            <div>
              <p className="text-[16px] font-bold text-ink-primary">
                Ubah Kata Sandi <span className="font-normal text-ink-muted">(Opsional)</span>
              </p>
              <p className="text-[14px] text-ink-muted">
                Kosongkan jika tidak ingin mengganti sandi. Mengubah sandi akan mengeluarkan sesi di perangkat lain secara otomatis.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="account-current-pw"
                  className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                >
                  Kata Sandi Saat Ini
                </label>
                <div className="relative">
                  <input
                    id="account-current-pw"
                    type={showCurrentPw ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Isi bila ingin ganti sandi"
                    className={`w-full min-h-[48px] pl-4 pr-[132px] rounded-sm bg-surface text-[16px] text-ink-primary focus:outline-none ${
                      fieldErrors.currentPassword
                        ? 'border-[2px] border-[var(--danger-primary)]'
                        : 'border-[1.5px] border-line-strong focus:border-brand-secondary'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw((p) => !p)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] px-2.5 rounded-lg hover:bg-brand-secondary-soft text-[13px] font-semibold text-brand-secondary-text inline-flex items-center gap-1"
                  >
                    <AppIcon name={showCurrentPw ? 'eye-off' : 'eye'} size={16} />
                    <span>{showCurrentPw ? 'Sembunyikan' : 'Tampilkan'}</span>
                  </button>
                </div>
                {fieldErrors.currentPassword ? (
                  <p role="alert" className="mt-1 text-[13px] font-semibold text-[var(--danger-primary)]">
                    {fieldErrors.currentPassword}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="account-new-pw"
                  className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                >
                  Kata Sandi Baru (Min. 8 karakter)
                </label>
                <div className="relative">
                  <input
                    id="account-new-pw"
                    type={showNewPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className={`w-full min-h-[48px] pl-4 pr-[132px] rounded-sm bg-surface text-[16px] text-ink-primary focus:outline-none ${
                      fieldErrors.newPassword
                        ? 'border-[2px] border-[var(--danger-primary)]'
                        : 'border-[1.5px] border-line-strong focus:border-brand-secondary'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((p) => !p)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] px-2.5 rounded-lg hover:bg-brand-secondary-soft text-[13px] font-semibold text-brand-secondary-text inline-flex items-center gap-1"
                  >
                    <AppIcon name={showNewPw ? 'eye-off' : 'eye'} size={16} />
                    <span>{showNewPw ? 'Sembunyikan' : 'Tampilkan'}</span>
                  </button>
                </div>
                {fieldErrors.newPassword ? (
                  <p role="alert" className="mt-1 text-[13px] font-semibold text-[var(--danger-primary)]">
                    {fieldErrors.newPassword}
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[52px] px-6 rounded-pill bg-brand-primary hover:bg-brand-primary-hover disabled:bg-surface-subtle disabled:text-ink-muted disabled:cursor-not-allowed text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
          >
            <AppIcon name="check" size={20} />
            <span>{saving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
          </button>
        </form>
      </section>
    </div>
  );
}
