import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthRegisterClient } from '@/components/AuthRegisterClient';
import { getSessionUser } from '@/lib/auth';
import { sanitizeRedirectPath } from '@/lib/validators';

export const metadata: Metadata = {
  title: 'Daftar Akun Baru',
  description:
    'Buat akun Oxa Noble PIK 1 & PIK 2 untuk menyimpan unit favorit, filter pencarian, dan jadwal survei.',
};

interface RegisterPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function RegisterPage({
  searchParams,
}: RegisterPageProps) {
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

  return <AuthRegisterClient nextPath={safeNext} />;
}
