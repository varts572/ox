import type { Metadata } from 'next';
import {
  CrmKanbanClient,
  type CrmLeadItem,
} from '@/components/CrmKanbanClient';
import { requirePageRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';

export const metadata: Metadata = {
  title: 'Kanban CRM Saya — Agen',
};

export default async function AgenCrmPage() {
  const user = await requirePageRole(['agen'], '/agen/crm');

  const [leadRows, properties] = await Promise.all([
    prisma.lead.findMany({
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
      orderBy: { updatedAt: 'desc' },
      take: 200,
    }),
    prisma.property.findMany({
      where: { status: 'Tersedia' },
      select: { id: true, title: true, area: true, category: true },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const initialLeads: CrmLeadItem[] = leadRows.map((row) => ({
    id: row.id,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    propertyId: row.propertyId,
    agentId: row.agentId,
    source: row.source,
    topic: row.topic,
    notes: row.notes,
    stage: row.stage,
    lostReason: row.lostReason,
    dealValue: row.dealValue !== null ? Number(row.dealValue) : null,
    stageUpdatedAt: row.stageUpdatedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    property: row.property
      ? { ...row.property, price: Number(row.property.price) }
      : null,
    agent: row.agent,
  }));

  return (
    <CrmKanbanClient
      panel="agen"
      initialLeads={initialLeads}
      properties={properties}
      agents={[{ id: user.id, name: user.name }]}
    />
  );
}
