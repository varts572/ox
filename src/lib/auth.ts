import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';

export type UserRole = 'customer' | 'agen' | 'admin';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  tokenVersion?: number;
}

export const SESSION_COOKIE_NAME = 'oxanoble_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

const BCRYPT_ROUNDS = 12;
const ALLOWED_ROLES: readonly UserRole[] = ['customer', 'agen', 'admin'];

function getJwtSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET wajib diisi minimal 32 karakter di environment.');
  }
  return new TextEncoder().encode(secret);
}

export function isTokenVersionMatch(
  tokenVersion: number | undefined,
  dbTokenVersion: number,
): boolean {
  if (typeof tokenVersion !== 'number' || !Number.isInteger(tokenVersion)) {
    return false;
  }
  return tokenVersion === dbTokenVersion;
}

export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  plainPassword: string,
  passwordHash: string,
): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}

export async function createSessionToken(user: SessionUser): Promise<string> {
  const tv =
    typeof user.tokenVersion === 'number' && Number.isInteger(user.tokenVersion)
      ? user.tokenVersion
      : 0;

  return new SignJWT({
    name: user.name,
    email: user.email,
    role: user.role,
    tokenVersion: tv,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getJwtSecretKey());
}

export async function verifySessionToken(
  token: string,
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey(), {
      algorithms: ['HS256'],
    });

    const id = payload.sub;
    const name = payload.name;
    const email = payload.email;
    const role = payload.role;
    const tokenVersion =
      typeof payload.tokenVersion === 'number' &&
      Number.isInteger(payload.tokenVersion)
        ? payload.tokenVersion
        : 0;

    if (
      typeof id !== 'string' ||
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof role !== 'string' ||
      !ALLOWED_ROLES.includes(role as UserRole)
    ) {
      return null;
    }

    return {
      id,
      name,
      email,
      role: role as UserRole,
      tokenVersion,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const decoded = await verifySessionToken(token);
  if (!decoded) {
    try {
      await clearSessionCookie();
    } catch {
      // Abaikan bila dipanggil dari Server Component read-only
    }
    return null;
  }

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        tokenVersion: true,
      },
    });

    if (!dbUser || !isTokenVersionMatch(decoded.tokenVersion, dbUser.tokenVersion)) {
      try {
        await clearSessionCookie();
      } catch {
        // Abaikan bila dipanggil dari Server Component read-only
      }
      return null;
    }

    const dbRole: UserRole =
      dbUser.role === 'admin' || dbUser.role === 'agen'
        ? dbUser.role
        : 'customer';

    return {
      id: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      role: dbRole,
      tokenVersion: dbUser.tokenVersion,
    };
  } catch {
    return null;
  }
}
