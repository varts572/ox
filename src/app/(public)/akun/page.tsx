import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AccountClient } from '@/components/AccountClient';
import { getSessionUser, type UserRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const metadata: Metadata = {
  title: 'Profil Akun Saya',
  description:
    'Kelola profil akun, izin promosi, unit favorit, dan riwayat survei lokasi Oxa Noble.',
};

export default async function AccountPage() {
  const session = await getSessionUser();
  if (!session) {
    redirect('/masuk?next=/akun');
  }

  const [dbUser, surveyCount, favoriteCount, savedFilterCount] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: session.id },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          promoOptIn: true,
        },
      }),
      prisma.survey.count({ where: { userId: session.id } }),
      prisma.favorite.count({ where: { userId: session.id } }),
      prisma.savedFilter.count({ where: { userId: session.id } }),
    ]);

  if (!dbUser) {
    redirect('/masuk');
  }

  const role: UserRole =
    dbUser.role === 'admin' || dbUser.role === 'agen' ? dbUser.role : 'customer';

  return (
    <AccountClient
      profile={{
        id: dbUser.id,
        name: dbUser.name,
        email: dbUser.email,
        phone: dbUser.phone ?? '',
        role,
        promoOptIn: dbUser.promoOptIn,
        surveyCount,
        favoriteCount,
        savedFilterCount,
      }}
    />
  );
}
