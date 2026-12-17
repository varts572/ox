import { NextRequest, NextResponse } from 'next/server';
import { recordAuditLog } from '@/lib/audit-log';
import { hashPassword } from '@/lib/auth';
import { requireApiRole } from '@/lib/guards';
import { generateTemporaryPassword } from '@/lib/password-reset';
import { prisma } from '@/lib/prisma';
import { adminResetUserPasswordSchema } from '@/lib/validators';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = await requireApiRole(['admin']);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!id?.trim()) {
    return NextResponse.json(
      { error: 'ID pengguna tidak valid.' },
      { status: 400 },
    );
  }

  let body: unknown = {};
  try {
    const raw = await request.text();
    if (raw.trim()) body = JSON.parse(raw);
  } catch {
    return NextResponse.json(
      { error: 'Format payload reset sandi tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = adminResetUserPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Kata sandi tidak valid.' },
      { status: 400 },
    );
  }

  try {
    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, role: true },
    });

    if (!target) {
      return NextResponse.json(
        { error: 'Akun pengguna tidak ditemukan.' },
        { status: 404 },
      );
    }

    const temporaryPassword =
      parsed.data.password ?? generateTemporaryPassword(12);
    const passwordHash = await hashPassword(temporaryPassword);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: target.id },
        data: {
          passwordHash,
          tokenVersion: { increment: 1 },
        },
      });
      await tx.passwordResetToken.deleteMany({
        where: { userId: target.id, usedAt: null },
      });
    });

    await recordAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      action: 'user.password_reset',
      targetType: 'User',
      targetId: target.id,
      summary: `Admin mereset kata sandi akun ${target.name} (${target.email}) dan mencabut sesi aktifnya.`,
      metadata: { targetRole: target.role, mode: parsed.data.password ? 'custom' : 'generated' },
    });

    return NextResponse.json(
      {
        data: {
          userId: target.id,
          userName: target.name,
          userEmail: target.email,
          temporaryPassword,
        },
        message: `Kata sandi "${target.name}" telah direset dan seluruh sesi lama dicabut.`,
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal mereset kata sandi pengguna.' },
      { status: 500 },
    );
  }
}
