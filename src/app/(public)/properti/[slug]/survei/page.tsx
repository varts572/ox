import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SurveySchedulerClient } from '@/components/SurveySchedulerClient';
import { getSessionUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getPropertyBySlug } from '@/lib/property-detail';
import { getSiteSettings } from '@/lib/settings';
import { getTodayJakartaYmd } from '@/lib/validators';

interface PropertySurveyPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PropertySurveyPageProps): Promise<Metadata> {
  const { slug } = await params;
  const property = await getPropertyBySlug(slug);

  if (!property) {
    return { title: 'Jadwalkan Survei' };
  }

  return {
    title: `Jadwalkan Survei — ${property.title}`,
    description: `Pilih tanggal dan jam kunjungan lokasi untuk ${property.title} di ${property.clusterName}, ${property.area}.`,
  };
}

export default async function PropertySurveyPage({
  params,
}: PropertySurveyPageProps) {
  const { slug } = await params;

  const [property, settings, sessionUser] = await Promise.all([
    getPropertyBySlug(slug),
    getSiteSettings(),
    getSessionUser(),
  ]);

  if (!property) {
    notFound();
  }

  let initialUser = {
    name: '',
    phone: '',
    isLoggedIn: false,
  };

  if (sessionUser) {
    const dbUser = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: { name: true, phone: true },
    });

    initialUser = {
      name: dbUser?.name ?? sessionUser.name,
      phone: dbUser?.phone ?? '',
      isLoggedIn: true,
    };
  }

  return (
    <SurveySchedulerClient
      property={property}
      settings={settings}
      todayYmd={getTodayJakartaYmd()}
      initialUser={initialUser}
    />
  );
}
