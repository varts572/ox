import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import {
  MySurveysClient,
  type MySurveyItem,
} from '@/components/MySurveysClient';
import { getSessionUser } from '@/lib/auth';
import { serializeProperty } from '@/lib/format';
import { prisma } from '@/lib/prisma';
import { getSiteSettings } from '@/lib/settings';

export const metadata: Metadata = {
  title: 'Riwayat Survei Lokasi Saya',
  description:
    'Pantau status jadwal survei lokasi properti PIK 1 dan PIK 2 Anda di Oxa Noble.',
};

export default async function MySurveysPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect('/masuk?next=/survei-saya');
  }

  const [settings, rows] = await Promise.all([
    getSiteSettings(),
    prisma.survey.findMany({
      where: { userId: user.id },
      include: {
        property: {
          select: {
            id: true,
            title: true,
            slug: true,
            area: true,
            clusterName: true,
            category: true,
            price: true,
            images: true,
          },
        },
        agent: {
          select: {
            name: true,
            phone: true,
          },
        },
      },
      orderBy: [{ surveyDate: 'desc' }, { createdAt: 'desc' }],
      take: 50,
    }),
  ]);

  const surveys: MySurveyItem[] = rows.map((row) => {
    const prop = serializeProperty(row.property);
    return {
      id: row.id,
      surveyDate: row.surveyDate.toISOString(),
      surveyTime: row.surveyTime,
      status: row.status,
      customerName: row.customerName,
      customerPhone: row.customerPhone,
      notes: row.notes,
      createdAt: row.createdAt.toISOString(),
      agent: row.agent,
      property: {
        id: prop.id,
        title: prop.title,
        slug: prop.slug,
        area: prop.area,
        clusterName: prop.clusterName,
        category: prop.category,
        price: prop.price,
        images: prop.images,
      },
    };
  });

  return (
    <MySurveysClient
      surveys={surveys}
      userName={user.name}
      settings={settings}
    />
  );
}
