'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AppIcon } from '@/components/AppIcon';

export interface AuthRegisterClientProps {
  nextPath: string;
}

export function AuthRegisterClient({ nextPath }: AuthRegisterClientProps) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  // Aturan bisnis terkunci: opt-in promosi default FALSE (tidak dicentang otomatis)
  const [promoOptIn, setPromoOptIn] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    setFormError(null);
    setFieldErrors({});

    if (password !== confirmPassword) {
      setFieldErrors({
        confirmPassword: 'Konfirmasi kata sandi tidak sama dengan kata sandi.',
      });
      setFormError('Konfirmasi kata sandi belum cocok.');
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          phone,
          password,
          promoOptIn,
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        if (payload?.fieldErrors && typeof payload.fieldErrors === 'object') {
          setFieldErrors(payload.fieldErrors);
        }
        setFormError(
          payload?.error || 'Gagal membuat akun. Periksa kembali data Anda.',
        );
        return;
      }

      router.push(nextPath || '/akun');
      router.refresh();
    } catch {
      setFormError('Terjadi gangguan jaringan. Silakan coba kembali.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[560px] mx-auto px-3.5 sm:px-6 pt-6 lg:pt-10">
      <div className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-6 sm:p-8 space-y-6">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-brand-secondary-soft text-brand-secondary-text text-[13px] font-bold">
            <AppIcon name="sparkles" size={16} />
            <span>Pendaftaran Gratis</span>
          </span>
          <h1 className="mt-3 text-[26px] sm:text-[30px] font-extrabold text-ink-primary leading-tight">
            Daftar Akun Oxa Noble
          </h1>
          <p className="mt-1.5 text-[16px] text-ink-secondary">
            Simpan unit favorit, filter pencarian, dan pantau status jadwal survei Anda dengan mudah.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {formError ? (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-[var(--danger-soft)]/50 border border-[var(--danger-primary)] text-[var(--danger-primary)] text-[14px] font-semibold flex items-start gap-2"
            >
              <AppIcon name="alert-circle" size={18} className="mt-0.5" />
              <span>{formError}</span>
            </div>
          ) : null}

          <div>
            <label
              htmlFor="register-name"
              className="block text-[16px] font-semibold text-ink-primary mb-1.5"
            >
              Nama Lengkap
            </label>
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Bapak Budi Santoso"
              className={`w-full min-h-[48px] px-4 rounded-sm bg-surface text-[16px] text-ink-primary placeholder:text-ink-muted focus:outline-none ${
                fieldErrors.name
                  ? 'border-[2px] border-[var(--danger-primary)]'
                  : 'border-[1.5px] border-line-strong focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/20'
              }`}
            />
            {fieldErrors.name ? (
              <p
                role="alert"
                className="mt-1.5 text-[13px] font-semibold text-[var(--danger-primary)] flex items-center gap-1.5"
              >
                <AppIcon name="alert-circle" size={16} />
                <span>{fieldErrors.name}</span>
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="block text-[16px] font-semibold text-ink-primary mb-1.5"
            >
              Alamat Email
            </label>
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className={`w-full min-h-[48px] px-4 rounded-sm bg-surface text-[16px] text-ink-primary placeholder:text-ink-muted focus:outline-none ${
                fieldErrors.email
                  ? 'border-[2px] border-[var(--danger-primary)]'
                  : 'border-[1.5px] border-line-strong focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/20'
              }`}
            />
            {fieldErrors.email ? (
              <p
                role="alert"
                className="mt-1.5 text-[13px] font-semibold text-[var(--danger-primary)] flex items-center gap-1.5"
              >
                <AppIcon name="alert-circle" size={16} />
                <span>{fieldErrors.email}</span>
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="register-phone"
              className="block text-[16px] font-semibold text-ink-primary mb-1.5"
            >
              Nomor WhatsApp{' '}
              <span className="font-normal text-ink-muted">(Opsional)</span>
            </label>
            <input
              id="register-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Contoh: 081234567890"
              className={`w-full min-h-[48px] px-4 rounded-sm bg-surface text-[16px] tabular-nums text-ink-primary placeholder:text-ink-muted focus:outline-none ${
                fieldErrors.phone
                  ? 'border-[2px] border-[var(--danger-primary)]'
                  : 'border-[1.5px] border-line-strong focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/20'
              }`}
            />
            {fieldErrors.phone ? (
              <p
                role="alert"
                className="mt-1.5 text-[13px] font-semibold text-[var(--danger-primary)] flex items-center gap-1.5"
              >
                <AppIcon name="alert-circle" size={16} />
                <span>{fieldErrors.phone}</span>
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="register-password"
              className="block text-[16px] font-semibold text-ink-primary mb-1.5"
            >
              Kata Sandi <span className="font-normal text-ink-muted">(Minimal 8 karakter)</span>
            </label>
            <div className="relative">
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Buat kata sandi minimal 8 karakter"
                className={`w-full min-h-[48px] pl-4 pr-[136px] rounded-sm bg-surface text-[16px] text-ink-primary placeholder:text-ink-muted focus:outline-none ${
                  fieldErrors.password
                    ? 'border-[2px] border-[var(--danger-primary)]'
                    : 'border-[1.5px] border-line-strong focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/20'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-pressed={showPassword}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] px-2.5 rounded-lg hover:bg-brand-secondary-soft text-[13px] font-semibold text-brand-secondary-text inline-flex items-center gap-1.5 transition-colors duration-150"
              >
                <AppIcon name={showPassword ? 'eye-off' : 'eye'} size={18} />
                <span>{showPassword ? 'Sembunyikan' : 'Tampilkan'}</span>
              </button>
            </div>
            {fieldErrors.password ? (
              <p
                role="alert"
                className="mt-1.5 text-[13px] font-semibold text-[var(--danger-primary)] flex items-center gap-1.5"
              >
                <AppIcon name="alert-circle" size={16} />
                <span>{fieldErrors.password}</span>
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="register-confirm"
              className="block text-[16px] font-semibold text-ink-primary mb-1.5"
            >
              Ulangi Kata Sandi
            </label>
            <div className="relative">
              <input
                id="register-confirm"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ketik ulang kata sandi"
                className={`w-full min-h-[48px] pl-4 pr-[136px] rounded-sm bg-surface text-[16px] text-ink-primary placeholder:text-ink-muted focus:outline-none ${
                  fieldErrors.confirmPassword
                    ? 'border-[2px] border-[var(--danger-primary)]'
                    : 'border-[1.5px] border-line-strong focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/20'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-pressed={showConfirm}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] px-2.5 rounded-lg hover:bg-brand-secondary-soft text-[13px] font-semibold text-brand-secondary-text inline-flex items-center gap-1.5 transition-colors duration-150"
              >
                <AppIcon name={showConfirm ? 'eye-off' : 'eye'} size={18} />
                <span>{showConfirm ? 'Sembunyikan' : 'Tampilkan'}</span>
              </button>
            </div>
            {fieldErrors.confirmPassword ? (
              <p
                role="alert"
                className="mt-1.5 text-[13px] font-semibold text-[var(--danger-primary)] flex items-center gap-1.5"
              >
                <AppIcon name="alert-circle" size={16} />
                <span>{fieldErrors.confirmPassword}</span>
              </p>
            ) : null}
          </div>

          {/* Checkbox Opt-in Promosi — Default FALSE */}
          <label
            htmlFor="register-promo-optin"
            className="flex items-start gap-3 p-4 rounded-2xl bg-surface-subtle cursor-pointer select-none"
          >
            <input
              id="register-promo-optin"
              type="checkbox"
              checked={promoOptIn}
              onChange={(e) => setPromoOptIn(e.target.checked)}
              className="mt-1 w-5 h-5 rounded accent-[#1F1C18] shrink-0 cursor-pointer"
            />
            <span className="text-[14px] text-ink-secondary leading-relaxed">
              <strong className="text-ink-primary block">
                Saya bersedia menerima info unit baru &amp; penawaran khusus PIK 1 &amp; PIK 2
              </strong>
              Opsional — izin ini tidak dicentang otomatis dan dapat Anda ubah kapan saja di halaman Akun. Dengan mendaftar, Anda menyetujui{' '}
              <Link
                href="/kebijakan-privasi"
                target="_blank"
                className="font-bold text-brand-secondary-text underline"
              >
                Kebijakan Privasi
              </Link>{' '}
              dan{' '}
              <Link
                href="/syarat-ketentuan"
                target="_blank"
                className="font-bold text-brand-secondary-text underline"
              >
                Syarat &amp; Ketentuan
              </Link>
              .
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[52px] px-6 rounded-pill bg-brand-primary hover:bg-brand-primary-hover active:bg-brand-primary-active disabled:bg-surface-subtle disabled:text-ink-muted disabled:cursor-not-allowed text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
          >
            <AppIcon name="check-circle" size={20} />
            <span>{submitting ? 'Membuat Akun...' : 'Buat Akun Sekarang'}</span>
          </button>
        </form>

        <div className="pt-4 border-t border-line-subtle text-center space-y-3">
          <p className="text-[15px] text-ink-secondary">Sudah memiliki akun?</p>
          <Link
            href={
              nextPath && nextPath !== '/akun'
                ? `/masuk?next=${encodeURIComponent(nextPath)}`
                : '/masuk'
            }
            className="w-full min-h-[48px] px-5 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
          >
            <AppIcon name="user" size={18} />
            <span>Masuk ke Akun</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
