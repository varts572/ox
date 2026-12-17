'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AppIcon } from '@/components/AppIcon';

export interface ResetPasswordClientProps {
  token: string;
}

export function ResetPasswordClient({ token }: ResetPasswordClientProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const hasToken = token.trim().length >= 20;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || !hasToken) return;

    setErrorMessage(null);

    if (password.length < 8) {
      setErrorMessage('Kata sandi baru minimal 8 karakter.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Konfirmasi kata sandi tidak sama dengan kata sandi baru.');
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const payload = await res.json();

      if (!res.ok) {
        setErrorMessage(
          payload?.error || 'Tautan reset tidak valid atau sudah kedaluwarsa.',
        );
        return;
      }

      setSuccessMessage(
        payload?.message ||
          'Kata sandi baru berhasil disimpan. Silakan masuk dengan kata sandi baru Anda.',
      );
      setPassword('');
      setConfirmPassword('');
    } catch {
      setErrorMessage('Terjadi gangguan jaringan. Silakan coba kembali.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[520px] mx-auto px-3.5 sm:px-6 pt-6 lg:pt-12">
      <div className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-6 sm:p-8 space-y-6">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-brand-secondary-soft text-brand-secondary-text text-[13px] font-bold">
            <AppIcon name="shield-check" size={16} />
            <span>Buat Kata Sandi Baru</span>
          </span>
          <h1 className="mt-3 text-[26px] sm:text-[30px] font-extrabold text-ink-primary leading-tight">
            Atur Ulang Kata Sandi
          </h1>
          <p className="mt-1.5 text-[16px] text-ink-secondary">
            Buat kata sandi baru minimal 8 karakter. Seluruh sesi login lama di perangkat lain akan otomatis keluar demi keamanan.
          </p>
        </div>

        {!hasToken ? (
          <div className="space-y-4">
            <div
              role="alert"
              className="p-4 rounded-2xl bg-[var(--danger-soft)]/50 border border-[var(--danger-primary)] text-[var(--danger-primary)] text-[15px] font-semibold flex items-start gap-2.5"
            >
              <AppIcon name="alert-circle" size={20} className="mt-0.5" />
              <span>
                Tautan reset kata sandi tidak lengkap atau tidak valid. Silakan minta tautan baru.
              </span>
            </div>

            <Link
              href="/lupa-sandi"
              className="w-full min-h-[52px] px-6 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2"
            >
              <AppIcon name="send" size={20} />
              <span>Minta Tautan Reset Baru</span>
            </Link>
          </div>
        ) : successMessage ? (
          <div className="space-y-5">
            <div
              role="status"
              className="p-4 rounded-2xl bg-wa-soft border border-wa/30 text-[var(--status-available-text)] text-[15px] font-semibold flex items-start gap-3"
            >
              <AppIcon name="check-circle" size={22} className="mt-0.5" />
              <span>{successMessage}</span>
            </div>

            <Link
              href="/masuk"
              className="w-full min-h-[52px] px-6 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2"
            >
              <AppIcon name="user" size={20} />
              <span>Masuk Sekarang</span>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {errorMessage ? (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-[var(--danger-soft)]/50 border border-[var(--danger-primary)] text-[var(--danger-primary)] text-[14px] font-semibold flex items-start gap-2"
              >
                <AppIcon name="alert-circle" size={18} className="mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            ) : null}

            <div>
              <label
                htmlFor="reset-password"
                className="block text-[16px] font-semibold text-ink-primary mb-1.5"
              >
                Kata Sandi Baru <span className="font-normal text-ink-muted">(Min. 8 karakter)</span>
              </label>
              <div className="relative">
                <input
                  id="reset-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi baru"
                  className="w-full min-h-[48px] pl-4 pr-[136px] rounded-sm bg-surface border-[1.5px] border-line-strong hover:border-brand-secondary focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/20 focus:outline-none text-[16px] text-ink-primary placeholder:text-ink-muted"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-pressed={showPassword}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] px-2.5 rounded-lg hover:bg-brand-secondary-soft text-[13px] font-semibold text-brand-secondary-text inline-flex items-center gap-1.5"
                >
                  <AppIcon name={showPassword ? 'eye-off' : 'eye'} size={18} />
                  <span>{showPassword ? 'Sembunyikan' : 'Tampilkan'}</span>
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="reset-confirm"
                className="block text-[16px] font-semibold text-ink-primary mb-1.5"
              >
                Ulangi Kata Sandi Baru
              </label>
              <div className="relative">
                <input
                  id="reset-confirm"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ketik ulang kata sandi baru"
                  className="w-full min-h-[48px] pl-4 pr-[136px] rounded-sm bg-surface border-[1.5px] border-line-strong hover:border-brand-secondary focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/20 focus:outline-none text-[16px] text-ink-primary placeholder:text-ink-muted"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-pressed={showConfirm}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] px-2.5 rounded-lg hover:bg-brand-secondary-soft text-[13px] font-semibold text-brand-secondary-text inline-flex items-center gap-1.5"
                >
                  <AppIcon name={showConfirm ? 'eye-off' : 'eye'} size={18} />
                  <span>{showConfirm ? 'Sembunyikan' : 'Tampilkan'}</span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[52px] px-6 rounded-pill bg-brand-primary hover:bg-brand-primary-hover disabled:bg-surface-subtle disabled:text-ink-muted text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
            >
              <AppIcon name="check-circle" size={20} />
              <span>
                {submitting ? 'Menyimpan Kata Sandi...' : 'Simpan Kata Sandi Baru'}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
