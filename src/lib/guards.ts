import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import {
  getSessionUser,
  SESSION_COOKIE_NAME,
  type SessionUser,
  type UserRole,
} from '@/lib/auth';

export async function requirePageRole(
  allowedRoles: readonly UserRole[],
  currentPath: string,
): Promise<SessionUser> {
  const session = await getSessionUser();
  if (!session) {
    redirect(`/masuk?next=${encodeURIComponent(currentPath)}`);
  }

  if (!allowedRoles.includes(session.role)) {
    const fallback =
      session.role === 'admin'
        ? '/admin'
        : session.role === 'agen'
          ? '/agen'
          : '/akun';
    redirect(fallback);
  }

  return session;
}

export async function requireApiRole(
  allowedRoles: readonly UserRole[],
): Promise<
  { ok: true; user: SessionUser } | { ok: false; response: NextResponse }
> {
  const session = await getSessionUser();
  if (!session) {
    const response = NextResponse.json(
      { error: 'Sesi login tidak valid atau telah berakhir. Silakan masuk kembali.' },
      { status: 401 },
    );
    response.cookies.set(SESSION_COOKIE_NAME, '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });
    return { ok: false, response };
  }

  if (!allowedRoles.includes(session.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Anda tidak memiliki izin untuk melakukan tindakan ini.' },
        { status: 403 },
      ),
    };
  }

  return { ok: true, user: session };
}
