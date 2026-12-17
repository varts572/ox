import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthLoginClient } from '@/components/AuthLoginClient';
import { getSessionUser } from '@/lib/auth';
import { sanitizeRedirectPath } from '@/lib/validators';

export const metadata: Metadata = {
  title: 'Masuk Akun',
  description:
    'Masuk ke akun Oxa Noble PIK 1 & PIK 2 untuk mengelola favorit, filter tersimpan, dan jadwal survei lokasi.',
};

interface LoginPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const [session, rawParams] = await Promise.all([
    getSessionUser(),
    searchParams,
  ]);

  const rawNext = Array.isArray(rawParams.next)
    ? rawParams.next[0]
    : rawParams.next;
  const safeNext = sanitizeRedirectPath(rawNext, '/akun');

  if (session) {
    redirect(safeNext);
  }

  return <AuthLoginClient nextPath={safeNext} />;
}
