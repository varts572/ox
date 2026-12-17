import type { Metadata } from 'next';
import {
  CrmSurveysClient,
  type CrmSurveyRow,
} from '@/components/CrmSurveysClient';
import { requirePageRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';
import { getTodayJakartaYmd } from '@/lib/validators';

export const metadata: Metadata = {
  title: 'Jadwal Survei Saya — Agen',
};

export default async function AgenSurveysPage() {
  const user = await requirePageRole(['agen'], '/agen/survei');

  const [surveyRows, properties] = await Promise.all([
    prisma.survey.findMany({
      where: { agentId: user.id },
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
      panel="agen"
      todayYmd={getTodayJakartaYmd()}
      initialSurveys={initialSurveys}
      properties={properties}
      agents={[{ id: user.id, name: user.name }]}
    />
  );
}
