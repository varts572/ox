import type { Prisma } from '@prisma/client';
import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { savedFilterCreateSchema } from '@/lib/validators';

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json(
      { error: 'Silakan masuk terlebih dahulu.' },
      { status: 401 },
    );
  }

  try {
    const rows = await prisma.savedFilter.findMany({
      where: { userId: session.id },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    return NextResponse.json(
      {
        data: rows.map((row) => ({
          id: row.id,
          name: row.name,
          criteria: row.criteria,
          createdAt: row.createdAt.toISOString(),
        })),
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal memuat filter tersimpan.' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json(
      { error: 'Silakan masuk untuk menyimpan filter pencarian.' },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format filter tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = savedFilterCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Data filter tidak valid.' },
      { status: 400 },
    );
  }

  try {
    const created = await prisma.savedFilter.create({
      data: {
        userId: session.id,
        name: parsed.data.name,
        criteria: parsed.data.criteria as Prisma.InputJsonValue,
      },
    });

    return NextResponse.json(
      {
        data: {
          id: created.id,
          name: created.name,
          criteria: created.criteria,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal menyimpan filter pencarian.' },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json(
      { error: 'Silakan masuk terlebih dahulu.' },
      { status: 401 },
    );
  }

  let filterId = request.nextUrl.searchParams.get('id')?.trim() ?? '';
  if (!filterId) {
    try {
      const body = await request.json();
      if (body && typeof body.id === 'string') {
        filterId = body.id.trim();
      }
    } catch {
      // Abaikan body kosong
    }
  }

  if (!filterId) {
    return NextResponse.json(
      { error: 'Parameter id filter wajib diisi.' },
      { status: 400 },
    );
  }

  try {
    // Scoped ke userId untuk mencegah IDOR
    const deleted = await prisma.savedFilter.deleteMany({
      where: {
        id: filterId,
        userId: session.id,
      },
    });

    if (deleted.count === 0) {
      return NextResponse.json(
        { error: 'Filter tersimpan tidak ditemukan.' },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { message: 'Filter tersimpan berhasil dihapus.' },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal menghapus filter tersimpan.' },
      { status: 500 },
    );
  }
}
