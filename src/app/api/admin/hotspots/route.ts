import { NextRequest, NextResponse } from 'next/server';
import { adminHotspotCreateSchema } from '@/lib/crm-validators';
import { requireApiRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';

export async function GET() {
  const auth = await requireApiRole(['admin']);
  if (!auth.ok) return auth.response;

  try {
    const rows = await prisma.hotspot.findMany({
      include: {
        _count: {
          select: { properties: true },
        },
      },
      orderBy: [{ area: 'asc' }, { category: 'asc' }, { name: 'asc' }],
    });

    return NextResponse.json(
      {
        data: rows.map((row) => ({
          id: row.id,
          name: row.name,
          category: row.category,
          area: row.area,
          latitude: row.latitude,
          longitude: row.longitude,
          propertyCount: row._count.properties,
        })),
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal memuat daftar hotspot.' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiRole(['admin']);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format hotspot tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = adminHotspotCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Data hotspot belum valid.' },
      { status: 400 },
    );
  }

  try {
    const existing = await prisma.hotspot.findUnique({
      where: {
        name_area: {
          name: parsed.data.name,
          area: parsed.data.area,
        },
      },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: 'Hotspot dengan nama dan kawasan tersebut sudah terdaftar.' },
        { status: 409 },
      );
    }

    const created = await prisma.hotspot.create({
      data: parsed.data,
    });

    return NextResponse.json(
      {
        data: {
          ...created,
          propertyCount: 0,
        },
        message: 'Hotspot terverifikasi berhasil ditambahkan.',
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal menambahkan hotspot baru.' },
      { status: 500 },
    );
  }
}
