import { NextRequest, NextResponse } from 'next/server';
import {
  createSessionToken,
  setSessionCookie,
  verifyPassword,
  type UserRole,
} from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { loginSchema } from '@/lib/validators';

const LOGIN_RATE_LIMIT = {
  limit: 10,
  windowMs: 15 * 60 * 1000,
};

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const rate = await checkRateLimit(`auth:login:${clientIp}`, LOGIN_RATE_LIMIT);

  if (!rate.allowed) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((rate.resetAt - Date.now()) / 1000),
    );
    return NextResponse.json(
      {
        error:
          'Terlalu banyak percobaan masuk. Silakan tunggu beberapa menit lalu coba kembali.',
      },
      { status: 429, headers: { 'Retry-After': String(retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format data masuk tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || 'Email dan kata sandi wajib diisi.',
      },
      { status: 400 },
    );
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        promoOptIn: true,
        tokenVersion: true,
        passwordHash: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: 'Email atau kata sandi tidak sesuai.' },
        { status: 401 },
      );
    }

    const passwordOk = await verifyPassword(
      parsed.data.password,
      user.passwordHash,
    );

    if (!passwordOk) {
      return NextResponse.json(
        { error: 'Email atau kata sandi tidak sesuai.' },
        { status: 401 },
      );
    }

    const role: UserRole =
      user.role === 'admin' || user.role === 'agen' ? user.role : 'customer';

    const token = await createSessionToken({
      id: user.id,
      name: user.name,
      email: user.email,
      role,
      tokenVersion: user.tokenVersion,
    });
    await setSessionCookie(token);

    const redirectTo =
      role === 'admin' ? '/admin' : role === 'agen' ? '/agen' : '/akun';

    return NextResponse.json(
      {
        data: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role,
          promoOptIn: user.promoOptIn,
        },
        redirectTo,
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal memproses masuk. Silakan coba kembali.' },
      { status: 500 },
    );
  }
}
