import type { Prisma } from '@prisma/client';
import { NextRequest, NextResponse } from 'next/server';
import { requireApiRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
  const auth = await requireApiRole(['admin']);
  if (!auth.ok) return auth.response;

  const sp = request.nextUrl.searchParams;
  const onlyNoResult = sp.get('onlyNoResult') === 'true';
  const onlyEscalated = sp.get('onlyEscalated') === 'true';
  const aiSourceParam = sp.get('aiSource')?.trim();
  const q = sp.get('q')?.trim() ?? '';

  const pageRaw = Number(sp.get('page') ?? 1);
  const limitRaw = Number(sp.get('limit') ?? 20);
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
  const limit =
    Number.isFinite(limitRaw) && limitRaw >= 1
      ? Math.min(50, Math.floor(limitRaw))
      : 20;

  const where: Prisma.ChatLogWhereInput = {};
  if (onlyNoResult) where.recommendedCount = 0;
  if (onlyEscalated) where.escalatedToWa = true;
  if (aiSourceParam === 'llm' || aiSourceParam === 'fallback') {
    where.aiSource = aiSourceParam;
  }
  if (q) {
    where.userMessage = { contains: q, mode: 'insensitive' };
  }

  try {
    const [
      filteredTotal,
      rows,
      totalAll,
      noResultCount,
      escalatedCount,
      llmCount,
      fallbackCount,
    ] = await Promise.all([
      prisma.chatLog.count({ where }),
      prisma.chatLog.findMany({
        where,
        include: {
          property: {
            select: { id: true, title: true, slug: true, area: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.chatLog.count(),
      prisma.chatLog.count({ where: { recommendedCount: 0 } }),
      prisma.chatLog.count({ where: { escalatedToWa: true } }),
      prisma.chatLog.count({ where: { aiSource: 'llm' } }),
      prisma.chatLog.count({ where: { aiSource: 'fallback' } }),
    ]);

    return NextResponse.json(
      {
        data: rows.map((row) => ({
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
        })),
        summary: {
          totalMessages: totalAll,
          noResultCount,
          escalatedCount,
          escalationRate:
            totalAll > 0 ? Math.round((escalatedCount / totalAll) * 100) : 0,
          llmCount,
          fallbackCount,
        },
        meta: {
          total: filteredTotal,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(filteredTotal / limit)),
        },
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal memuat log percakapan chatbot.' },
      { status: 500 },
    );
  }
}
