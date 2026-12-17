import { NextRequest, NextResponse } from 'next/server';
import { clearSessionCookie, hashPassword } from '@/lib/auth';
import { hashResetToken, isResetTokenValid } from '@/lib/password-reset';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { resetPasswordSchema } from '@/lib/validators';

const RESET_RATE_LIMIT = {
  limit: 8,
  windowMs: 15 * 60 * 1000,
};

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const rate = await checkRateLimit(`auth:reset:${clientIp}`, RESET_RATE_LIMIT);

  if (!rate.allowed) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((rate.resetAt - Date.now()) / 1000),
    );
    return NextResponse.json(
      {
        error:
          'Terlalu banyak percobaan reset kata sandi. Silakan tunggu beberapa menit.',
      },
      { status: 429, headers: { 'Retry-After': String(retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format data reset tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          'Tautan reset atau kata sandi baru tidak valid.',
      },
      { status: 400 },
    );
  }

  try {
    const tokenHash = hashResetToken(parsed.data.token);
    const tokenRecord = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        usedAt: true,
      },
    });

    if (!isResetTokenValid(tokenRecord)) {
      return NextResponse.json(
        {
          error:
            'Tautan reset kata sandi tidak valid atau sudah kedaluwarsa. Silakan minta tautan baru.',
        },
        { status: 400 },
      );
    }

    const newPasswordHash = await hashPassword(parsed.data.password);
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: tokenRecord!.userId },
        data: {
          passwordHash: newPasswordHash,
          tokenVersion: { increment: 1 },
        },
      });

      await tx.passwordResetToken.update({
        where: { id: tokenRecord!.id },
        data: { usedAt: now },
      });

      await tx.passwordResetToken.deleteMany({
        where: {
          userId: tokenRecord!.userId,
          id: { not: tokenRecord!.id },
          usedAt: null,
        },
      });
    });

    await clearSessionCookie();

    return NextResponse.json(
      {
        message:
          'Kata sandi Anda berhasil diperbarui. Silakan masuk kembali menggunakan kata sandi baru.',
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal mengatur ulang kata sandi. Silakan coba kembali.' },
      { status: 500 },
    );
  }
}
