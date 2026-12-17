'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AppIcon } from '@/components/AppIcon';

export interface AuthLoginClientProps {
  nextPath: string;
}

export function AuthLoginClient({ nextPath }: AuthLoginClientProps) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const payload = await response.json();

      if (!response.ok) {
        setErrorMessage(
          payload?.error || 'Email atau kata sandi tidak sesuai.',
        );
        return;
      }

      const roleTarget: string = payload?.redirectTo || '/akun';
      const destination =
        nextPath && nextPath !== '/akun' ? nextPath : roleTarget;

      router.push(destination);
      router.refresh();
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
            <AppIcon name="user" size={16} />
            <span>Akun Oxa Noble</span>
          </span>
          <h1 className="mt-3 text-[26px] sm:text-[30px] font-extrabold text-ink-primary leading-tight">
            Masuk ke Akun Anda
          </h1>
          <p className="mt-1.5 text-[16px] text-ink-secondary">
            Gunakan email dan kata sandi untuk mengakses unit favorit, filter tersimpan, dan riwayat survei lokasi.
          </p>
        </div>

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
              htmlFor="login-email"
              className="block text-[16px] font-semibold text-ink-primary mb-1.5"
            >
              Alamat Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong hover:border-brand-secondary focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/20 focus:outline-none text-[16px] text-ink-primary placeholder:text-ink-muted"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="login-password"
                className="block text-[16px] font-semibold text-ink-primary"
              >
                Kata Sandi
              </label>
              <Link
                href="/lupa-sandi"
                className="text-[14px] font-bold text-brand-secondary-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary rounded"
              >
                Lupa Kata Sandi?
              </Link>
            </div>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi Anda"
                className="w-full min-h-[48px] pl-4 pr-[136px] rounded-sm bg-surface border-[1.5px] border-line-strong hover:border-brand-secondary focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/20 focus:outline-none text-[16px] text-ink-primary placeholder:text-ink-muted"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-pressed={showPassword}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] px-2.5 rounded-lg hover:bg-brand-secondary-soft text-[13px] font-semibold text-brand-secondary-text inline-flex items-center gap-1.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
              >
                <AppIcon name={showPassword ? 'eye-off' : 'eye'} size={18} />
                <span>{showPassword ? 'Sembunyikan' : 'Tampilkan'}</span>
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[52px] px-6 rounded-pill bg-brand-primary hover:bg-brand-primary-hover active:bg-brand-primary-active disabled:bg-surface-subtle disabled:text-ink-muted disabled:cursor-not-allowed text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
          >
            <AppIcon name="user" size={20} />
            <span>{submitting ? 'Memproses Masuk...' : 'Masuk Sekarang'}</span>
          </button>
        </form>

        <div className="pt-4 border-t border-line-subtle text-center space-y-3">
          <p className="text-[15px] text-ink-secondary">
            Belum memiliki akun Oxa Noble?
          </p>
          <Link
            href={
              nextPath && nextPath !== '/akun'
                ? `/daftar?next=${encodeURIComponent(nextPath)}`
                : '/daftar'
            }
            className="w-full min-h-[48px] px-5 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary hover:bg-brand-secondary-soft/40 text-ink-primary text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
          >
            <AppIcon name="plus" size={18} />
            <span>Daftar Akun Baru</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
