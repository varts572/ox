import type { Metadata } from 'next';
import {
  AdminSettingsClient,
  type AuditLogRow,
} from '@/components/AdminSettingsClient';
import { requirePageRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';
import { getSiteSettings } from '@/lib/settings';

export const metadata: Metadata = {
  title: 'Pengaturan Brand & Audit Keamanan — Admin',
};

export default async function AdminSettingsPage() {
  await requirePageRole(['admin'], '/admin/pengaturan');

  const [settings, totalLogs, logRows] = await Promise.all([
    getSiteSettings(),
    prisma.auditLog.count(),
    prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
  ]);

  const initialAuditLogs: AuditLogRow[] = logRows.map((row) => ({
    id: row.id,
    actorId: row.actorId,
    actorEmail: row.actorEmail,
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    summary: row.summary,
    createdAt: row.createdAt.toISOString(),
  }));

  return (
    <AdminSettingsClient
      initialSettings={settings}
      initialAuditLogs={initialAuditLogs}
      initialAuditTotal={totalLogs}
    />
  );
}
