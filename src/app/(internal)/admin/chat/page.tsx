import type { Metadata } from 'next';
import {
  AdminChatLogsClient,
  type AdminChatLogRow,
} from '@/components/AdminChatLogsClient';
import { requirePageRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';

export const metadata: Metadata = {
  title: 'Log Percakapan Chatbot — Admin',
};

export default async function AdminChatLogsPage() {
  await requirePageRole(['admin'], '/admin/chat');

  const [rows, totalMessages, noResultCount, escalatedCount, llmCount, fallbackCount] =
    await Promise.all([
      prisma.chatLog.findMany({
        include: {
          property: {
            select: { id: true, title: true, slug: true, area: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      prisma.chatLog.count(),
      prisma.chatLog.count({ where: { recommendedCount: 0 } }),
      prisma.chatLog.count({ where: { escalatedToWa: true } }),
      prisma.chatLog.count({ where: { aiSource: 'llm' } }),
      prisma.chatLog.count({ where: { aiSource: 'fallback' } }),
    ]);

  const initialLogs: AdminChatLogRow[] = rows.map((row) => ({
    id: row.id,
    sessionKey: row.sessionKey,
    propertyId: row.propertyId,
    userMessage: row.userMessage,
    detectedArea: row.detectedArea,
    detectedCategory: row.detectedCategory,
    escalatedToWa: row.escalatedToWa,
    recommendedCount: row.recommendedCount,
    aiSource: row.aiSource,
    createdAt: row.createdAt.toISOString(),
    property: row.property,
  }));

  return (
    <AdminChatLogsClient
      initialLogs={initialLogs}
      initialTotal={totalMessages}
      initialSummary={{
        totalMessages,
        noResultCount,
        escalatedCount,
        escalationRate:
          totalMessages > 0
            ? Math.round((escalatedCount / totalMessages) * 100)
            : 0,
        llmCount,
        fallbackCount,
      }}
    />
  );
}
