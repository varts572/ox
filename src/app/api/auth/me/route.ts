import { NextRequest, NextResponse } from 'next/server';
import {
  createSessionToken,
  getSessionUser,
  hashPassword,
  setSessionCookie,
  verifyPassword,
  type UserRole,
} from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { profileUpdateSchema } from '@/lib/validators';

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ data: null }, { status: 200 });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.id },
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

    if (!user) {
      return NextResponse.json({ data: null }, { status: 200 });
    }

    return NextResponse.json(
      {
        data: {
          ...user,
          createdAt: user.createdAt.toISOString(),
        },
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal memuat profil akun.' },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json(
      { error: 'Silakan masuk terlebih dahulu.' },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format pembaruan profil tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || 'Periksa kembali isian profil Anda.',
        fieldErrors,
      },
      { status: 400 },
    );
  }

  try {
    const passwordChangeRequested = Boolean(parsed.data.newPassword);
    let nextPasswordHash: string | undefined;

    if (passwordChangeRequested) {
      const existing = await prisma.user.findUnique({
        where: { id: session.id },
        select: { passwordHash: true },
      });
      if (!existing) {
        return NextResponse.json(
          { error: 'Akun tidak ditemukan.' },
          { status: 404 },
        );
      }

      const validCurrent = await verifyPassword(
        parsed.data.currentPassword ?? '',
        existing.passwordHash,
      );
      if (!validCurrent) {
        return NextResponse.json(
          {
            error: 'Kata sandi saat ini tidak sesuai.',
            fieldErrors: { currentPassword: 'Kata sandi saat ini tidak sesuai.' },
          },
          { status: 400 },
        );
      }

      nextPasswordHash = await hashPassword(parsed.data.newPassword!);
    }

    // Allowlist kolom: hanya name, phone, promoOptIn, dan passwordHash + tokenVersion increment bila ganti sandi
    const updated = await prisma.$transaction(async (tx) => {
      return tx.user.update({
        where: { id: session.id },
        data: {
          name: parsed.data.name,
          phone: parsed.data.phone ?? null,
          promoOptIn: parsed.data.promoOptIn,
          ...(nextPasswordHash
            ? {
                passwordHash: nextPasswordHash,
                tokenVersion: { increment: 1 },
              }
            : {}),
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          promoOptIn: true,
          tokenVersion: true,
          createdAt: true,
        },
      });
    });

    const role: UserRole =
      updated.role === 'admin' || updated.role === 'agen'
        ? updated.role
        : 'customer';

    const refreshedToken = await createSessionToken({
      id: updated.id,
      name: updated.name,
      email: updated.email,
      role,
      tokenVersion: updated.tokenVersion,
    });
    await setSessionCookie(refreshedToken);

    return NextResponse.json(
      {
        data: {
          id: updated.id,
          name: updated.name,
          email: updated.email,
          phone: updated.phone,
          role: updated.role,
          promoOptIn: updated.promoOptIn,
          createdAt: updated.createdAt.toISOString(),
        },
        message: passwordChangeRequested
          ? 'Profil & kata sandi berhasil diperbarui. Sesi perangkat lain telah dicabut.'
          : 'Pengaturan profil berhasil disimpan.',
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal menyimpan perubahan profil.' },
      { status: 500 },
    );
  }
}
