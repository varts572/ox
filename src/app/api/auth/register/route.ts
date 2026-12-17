import { NextRequest, NextResponse } from 'next/server';
import {
  createSessionToken,
  hashPassword,
  setSessionCookie,
} from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { registerSchema } from '@/lib/validators';

const REGISTER_RATE_LIMIT = {
  limit: 6,
  windowMs: 15 * 60 * 1000,
};

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const rate = await checkRateLimit(`auth:register:${clientIp}`, REGISTER_RATE_LIMIT);

  if (!rate.allowed) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((rate.resetAt - Date.now()) / 1000),
    );
    return NextResponse.json(
      {
        error:
          'Terlalu banyak percobaan pendaftaran. Silakan tunggu beberapa menit lalu coba lagi.',
      },
      { status: 429, headers: { 'Retry-After': String(retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format data pendaftaran tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || 'Periksa kembali isian formulir.',
        fieldErrors,
      },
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
        {
          error: 'Alamat email ini sudah terdaftar. Silakan masuk menggunakan akun Anda.',
          fieldErrors: {
            email: 'Alamat email ini sudah terdaftar.',
          },
        },
        { status: 409 },
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);

    // role dikunci di server sebagai 'customer' (cegah privilege escalation)
    const created = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone ?? null,
        passwordHash,
        role: 'customer',
        promoOptIn: parsed.data.promoOptIn,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        promoOptIn: true,
        tokenVersion: true,
      },
    });

    const token = await createSessionToken({
      id: created.id,
      name: created.name,
      email: created.email,
      role: 'customer',
      tokenVersion: created.tokenVersion,
    });
    await setSessionCookie(token);

    return NextResponse.json(
      {
        data: created,
        redirectTo: '/akun',
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal membuat akun. Silakan coba kembali.' },
      { status: 500 },
    );
  }
}
