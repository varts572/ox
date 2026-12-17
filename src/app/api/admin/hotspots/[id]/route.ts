import { NextRequest, NextResponse } from 'next/server';
import { requireApiRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const auth = await requireApiRole(['admin']);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!id?.trim()) {
    return NextResponse.json(
      { error: 'ID hotspot tidak valid.' },
      { status: 400 },
    );
  }

  try {
    const deleted = await prisma.hotspot.deleteMany({ where: { id } });
    if (deleted.count === 0) {
      return NextResponse.json(
        { error: 'Hotspot tidak ditemukan.' },
        { status: 404 },
      );
    }
    return NextResponse.json(
      { message: 'Hotspot berhasil dihapus.' },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal menghapus hotspot.' },
      { status: 500 },
    );
  }
}
