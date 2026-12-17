import type { Metadata } from 'next';
import {
  CrmSurveysClient,
  type CrmSurveyRow,
} from '@/components/CrmSurveysClient';
import { requirePageRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';
import { getTodayJakartaYmd } from '@/lib/validators';

export const metadata: Metadata = {
  title: 'Jadwal Survei — Admin',
};

export default async function AdminSurveysPage() {
  await requirePageRole(['admin'], '/admin/survei');

  const [surveyRows, properties, agents] = await Promise.all([
    prisma.survey.findMany({
      include: {
        property: {
          select: {
            id: true,
            title: true,
            slug: true,
            area: true,
            category: true,
            price: true,
          },
        },
        agent: { select: { id: true, name: true } },
      },
      orderBy: [{ surveyDate: 'desc' }, { createdAt: 'desc' }],
      take: 200,
    }),
    prisma.property.findMany({
      where: { status: 'Tersedia' },
      select: { id: true, title: true, area: true, category: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.user.findMany({
      where: { role: { in: ['agen', 'admin'] } },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  const initialSurveys: CrmSurveyRow[] = surveyRows.map((row) => ({
    id: row.id,
    propertyId: row.propertyId,
    agentId: row.agentId,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    surveyDate: row.surveyDate.toISOString(),
    surveyTime: row.surveyTime,
    status: row.status,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    property: { ...row.property, price: Number(row.property.price) },
    agent: row.agent,
  }));

  return (
    <CrmSurveysClient
      panel="admin"
      todayYmd={getTodayJakartaYmd()}
      initialSurveys={initialSurveys}
      properties={properties}
      agents={agents}
    />
  );
}
