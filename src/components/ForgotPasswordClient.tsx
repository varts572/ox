'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AppIcon } from '@/components/AppIcon';

export function ForgotPasswordClient() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const payload = await res.json();

      if (!res.ok) {
        setErrorMessage(
          payload?.error || 'Gagal mengirim permintaan reset kata sandi.',
        );
        return;
      }

      setSubmittedMessage(
        payload?.message ||
          'Jika email terdaftar, tautan reset kata sandi telah dikirimkan.',
      );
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
            <span>Pemulihan Akun</span>
          </span>
          <h1 className="mt-3 text-[26px] sm:text-[30px] font-extrabold text-ink-primary leading-tight">
            Lupa Kata Sandi
          </h1>
          <p className="mt-1.5 text-[16px] text-ink-secondary">
            Masukkan alamat email akun Anda. Kami akan mengirimkan tautan aman untuk membuat kata sandi baru (berlaku 60 menit).
          </p>
        </div>

        {submittedMessage ? (
          <div className="space-y-5">
            <div
              role="status"
              className="p-4 rounded-2xl bg-wa-soft border border-wa/30 text-[var(--status-available-text)] text-[15px] font-semibold flex items-start gap-3"
            >
              <AppIcon name="check-circle" size={22} className="mt-0.5" />
              <span className="leading-relaxed">{submittedMessage}</span>
            </div>

            <Link
              href="/masuk"
              className="w-full min-h-[52px] px-6 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
            >
              <AppIcon name="arrow-left" size={20} />
              <span>Kembali ke Halaman Masuk</span>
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
                htmlFor="forgot-email"
                className="block text-[16px] font-semibold text-ink-primary mb-1.5"
              >
                Alamat Email Terdaftar
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong hover:border-brand-secondary focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/20 focus:outline-none text-[16px] text-ink-primary placeholder:text-ink-muted"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[52px] px-6 rounded-pill bg-brand-primary hover:bg-brand-primary-hover active:bg-brand-primary-active disabled:bg-surface-subtle disabled:text-ink-muted disabled:cursor-not-allowed text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
            >
              <AppIcon name="send" size={20} />
              <span>
                {submitting ? 'Mengirim Tautan...' : 'Kirim Tautan Reset Sandi'}
              </span>
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-line-subtle text-center">
          <Link
            href="/masuk"
            className="min-h-[48px] px-4 rounded-pill text-[15px] font-semibold text-brand-secondary-text hover:underline inline-flex items-center justify-center gap-1.5"
          >
            <AppIcon name="arrow-left" size={18} />
            <span>Kembali ke Halaman Masuk</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
