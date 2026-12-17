import { NextRequest, NextResponse } from 'next/server';
import { sendPasswordResetEmail } from '@/lib/mailer';
import { generateResetToken } from '@/lib/password-reset';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { getSiteSettings } from '@/lib/settings';
import { forgotPasswordSchema } from '@/lib/validators';

const IP_RATE_LIMIT = {
  limit: 5,
  windowMs: 15 * 60 * 1000,
};

const EMAIL_RATE_LIMIT = {
  limit: 3,
  windowMs: 15 * 60 * 1000,
};

const GENERIC_SUCCESS_MESSAGE =
  'Jika alamat email terdaftar di sistem kami, tautan untuk mengatur ulang kata sandi telah dikirimkan. Periksa kotak masuk atau folder spam Anda.';

function getSiteUrl(request: NextRequest): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (envUrl) return envUrl.replace(/\/$/, '');
  return request.nextUrl.origin.replace(/\/$/, '');
}

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const ipRate = await checkRateLimit(`auth:forgot:ip:${clientIp}`, IP_RATE_LIMIT);

  if (!ipRate.allowed) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((ipRate.resetAt - Date.now()) / 1000),
    );
    return NextResponse.json(
      {
        error:
          'Terlalu banyak permintaan reset kata sandi. Silakan tunggu beberapa menit lalu coba kembali.',
      },
      { status: 429, headers: { 'Retry-After': String(retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format permintaan tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Alamat email tidak valid.' },
      { status: 400 },
    );
  }

  const email = parsed.data.email;
  const emailRate = await checkRateLimit(
    `auth:forgot:email:${email}`,
    EMAIL_RATE_LIMIT,
  );

  // Tetap kembalikan pesan generik agar tidak membocorkan keberadaan email
  if (!emailRate.allowed) {
    return NextResponse.json(
      { message: GENERIC_SUCCESS_MESSAGE },
      { status: 200 },
    );
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true },
    });

    if (user) {
      const { rawToken, tokenHash, expiresAt } = generateResetToken();

      await prisma.$transaction(async (tx) => {
        await tx.passwordResetToken.deleteMany({
          where: { userId: user.id, usedAt: null },
        });
        await tx.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash,
            expiresAt,
          },
        });
      });

      const settings = await getSiteSettings();
      const resetUrl = `${getSiteUrl(request)}/reset-sandi?token=${encodeURIComponent(rawToken)}`;

      await sendPasswordResetEmail({
        toEmail: user.email,
        recipientName: user.name,
        resetUrl,
        brandName: settings.brand_name,
      });
    }

    return NextResponse.json(
      { message: GENERIC_SUCCESS_MESSAGE },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal memproses permintaan reset kata sandi.' },
      { status: 500 },
    );
  }
}
