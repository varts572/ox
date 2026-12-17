import { NextRequest, NextResponse } from 'next/server';
import { requireApiRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
  const auth = await requireApiRole(['admin']);
  if (!auth.ok) return auth.response;

  const sp = request.nextUrl.searchParams;
  const actionFilter = sp.get('action')?.trim() || '';
  const pageRaw = Number(sp.get('page') ?? 1);
  const limitRaw = Number(sp.get('limit') ?? 20);
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
  const limit =
    Number.isFinite(limitRaw) && limitRaw >= 1
      ? Math.min(50, Math.floor(limitRaw))
      : 20;

  const where = actionFilter && actionFilter !== 'all' ? { action: actionFilter } : {};

  try {
    const [total, rows] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return NextResponse.json(
      {
        data: rows.map((row) => ({
          id: row.id,
          actorId: row.actorId,
          actorEmail: row.actorEmail,
          action: row.action,
          targetType: row.targetType,
          targetId: row.targetId,
          summary: row.summary,
          metadata: row.metadata,
          createdAt: row.createdAt.toISOString(),
        })),
        meta: {
          total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal memuat riwayat audit keamanan.' },
      { status: 500 },
    );
  }
}
