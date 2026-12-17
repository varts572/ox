import type { Metadata } from 'next';
import { ResetPasswordClient } from '@/components/ResetPasswordClient';

export const metadata: Metadata = {
  title: 'Atur Ulang Kata Sandi',
  description:
    'Buat kata sandi baru untuk akun Oxa Noble PIK 1 & PIK 2 Anda.',
};

interface ResetPasswordPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
  const rawParams = await searchParams;
  const rawToken = Array.isArray(rawParams.token)
    ? rawParams.token[0]
    : rawParams.token;

  return <ResetPasswordClient token={rawToken?.trim() ?? ''} />;
}
