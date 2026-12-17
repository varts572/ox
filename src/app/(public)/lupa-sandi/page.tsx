import type { Metadata } from 'next';
import { ForgotPasswordClient } from '@/components/ForgotPasswordClient';

export const metadata: Metadata = {
  title: 'Lupa Kata Sandi',
  description:
    'Atur ulang kata sandi akun Oxa Noble PIK 1 & PIK 2 Anda melalui email terdaftar.',
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordClient />;
}
