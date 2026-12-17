import type { Metadata } from 'next';
import {
  AdminPropertiesClient,
  type AdminPropertyRow,
} from '@/components/AdminPropertiesClient';
import { parseExtraSpecs, serializeProperty } from '@/lib/format';
import { requirePageRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';

export const metadata: Metadata = {
  title: 'Kelola Properti — Admin',
};

interface AdminPropertiesPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminPropertiesPage({
  searchParams,
}: AdminPropertiesPageProps) {
  await requirePageRole(['admin'], '/admin/properti');

  const [rawParams, propertyRows, agents, hotspots] = await Promise.all([
    searchParams,
    prisma.property.findMany({
      include: {
        agent: {
          select: { id: true, name: true, email: true },
        },
        hotspots: {
          select: { hotspotId: true },
        },
        _count: {
          select: { leads: true, surveys: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.user.findMany({
      where: { role: { in: ['agen', 'admin'] } },
      select: { id: true, name: true, email: true },
      orderBy: { name: 'asc' },
    }),
    prisma.hotspot.findMany({
      orderBy: [{ area: 'asc' }, { name: 'asc' }],
    }),
  ]);

  const rawEdit = Array.isArray(rawParams.edit)
    ? rawParams.edit[0]
    : rawParams.edit;
  const initialEditId = rawEdit?.trim() || undefined;

  const initialProperties: AdminPropertyRow[] = propertyRows.map((row) => {
    const s = serializeProperty(row);
    return {
      ...s,
      metaTitle: row.metaTitle ?? null,
      metaDescription: row.metaDescription ?? null,
      extraSpecs: parseExtraSpecs(row.extraSpecs),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      agent: row.agent,
      hotspotIds: row.hotspots.map((h) => h.hotspotId),
      leadCount: row._count.leads,
      surveyCount: row._count.surveys,
    };
  });

  return (
    <AdminPropertiesClient
      initialProperties={initialProperties}
      agents={agents}
      hotspots={hotspots}
      initialEditId={initialEditId}
    />
  );
}
