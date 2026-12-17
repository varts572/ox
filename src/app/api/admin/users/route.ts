import { NextRequest, NextResponse } from 'next/server';
import { hashPassword } from '@/lib/auth';
import { adminAgentCreateSchema } from '@/lib/crm-validators';
import { requireApiRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';

const ALLOWED_ROLES = ['customer', 'agen', 'admin'] as const;

export async function GET(request: NextRequest) {
  const auth = await requireApiRole(['admin']);
  if (!auth.ok) return auth.response;

  const roleParam = request.nextUrl.searchParams.get('role')?.trim();
  const optInParam = request.nextUrl.searchParams.get('promoOptIn')?.trim();

  const where: { role?: string; promoOptIn?: boolean } = {};
  if (
    roleParam &&
    ALLOWED_ROLES.includes(roleParam as (typeof ALLOWED_ROLES)[number])
  ) {
    where.role = roleParam;
  }
  if (optInParam === 'true') where.promoOptIn = true;
  if (optInParam === 'false') where.promoOptIn = false;

  try {
    const rows = await prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        promoOptIn: true,
        createdAt: true,
        _count: {
          select: {
            customerSurveys: true,
            favorites: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 300,
    });

    return NextResponse.json(
      {
        data: rows.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          phone: u.phone,
          role: u.role,
          promoOptIn: u.promoOptIn,
          createdAt: u.createdAt.toISOString(),
          surveyCount: u._count.customerSurveys,
          favoriteCount: u._count.favorites,
        })),
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal memuat daftar pengguna.' },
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
      { error: 'Format payload akun agen tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = adminAgentCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Data akun agen belum valid.' },
      { status: 400 },
    );
  }

  try {
    const existing = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: 'Alamat email sudah terdaftar pada akun lain.' },
        { status: 409 },
      );
    }

    const hashedPassword = await hashPassword(parsed.data.password);

    const created = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone ?? null,
        passwordHash: hashedPassword,
        role: 'agen',
        promoOptIn: false,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        promoOptIn: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        data: {
          ...created,
          createdAt: created.createdAt.toISOString(),
          surveyCount: 0,
          favoriteCount: 0,
        },
        message: `Akun agen "${created.name}" berhasil dibuat.`,
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal membuat akun agen baru.' },
      { status: 500 },
    );
  }
}
