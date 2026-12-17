import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { serializeProperty } from '@/lib/format';
import { prisma } from '@/lib/prisma';
import { favoritePayloadSchema } from '@/lib/validators';

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json(
      { error: 'Silakan masuk terlebih dahulu.' },
      { status: 401 },
    );
  }

  try {
    const rows = await prisma.favorite.findMany({
      where: { userId: session.id },
      include: { property: true },
      orderBy: { createdAt: 'desc' },
    });

    const data = rows.map((row) => {
      const prop = serializeProperty(row.property);
      return {
        favoriteId: row.id,
        savedAt: row.createdAt.toISOString(),
        property: {
          ...prop,
          createdAt: row.property.createdAt.toISOString(),
          updatedAt: row.property.updatedAt.toISOString(),
        },
      };
    });

    return NextResponse.json({ data }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Gagal memuat daftar unit favorit.' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json(
      { error: 'Silakan masuk untuk menyimpan favorit ke akun Anda.' },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format data tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = favoritePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'ID properti tidak valid.' },
      { status: 400 },
    );
  }

  try {
    const property = await prisma.property.findUnique({
      where: { id: parsed.data.propertyId },
      select: { id: true },
    });

    if (!property) {
      return NextResponse.json(
        { error: 'Unit properti tidak ditemukan.' },
        { status: 404 },
      );
    }

    const saved = await prisma.favorite.upsert({
      where: {
        userId_propertyId: {
          userId: session.id,
          propertyId: property.id,
        },
      },
      update: {},
      create: {
        userId: session.id,
        propertyId: property.id,
      },
      select: { id: true, propertyId: true, createdAt: true },
    });

    return NextResponse.json(
      {
        data: {
          id: saved.id,
          propertyId: saved.propertyId,
          createdAt: saved.createdAt.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal menyimpan unit favorit.' },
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

  let propertyId = request.nextUrl.searchParams.get('propertyId')?.trim() ?? '';
  if (!propertyId) {
    try {
      const body = await request.json();
      const parsed = favoritePayloadSchema.safeParse(body);
      if (parsed.success) propertyId = parsed.data.propertyId;
    } catch {
      // Abaikan jika body kosong
    }
  }

  if (!propertyId) {
    return NextResponse.json(
      { error: 'Parameter propertyId wajib diisi.' },
      { status: 400 },
    );
  }

  try {
    await prisma.favorite.deleteMany({
      where: {
        userId: session.id,
        propertyId,
      },
    });

    return NextResponse.json(
      { message: 'Unit dihapus dari daftar favorit.' },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal menghapus unit dari daftar favorit.' },
      { status: 500 },
    );
  }
}
