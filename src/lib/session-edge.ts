import { jwtVerify } from 'jose';

export type EdgeUserRole = 'customer' | 'agen' | 'admin';

export interface EdgeSessionUser {
  id: string;
  name: string;
  email: string;
  role: EdgeUserRole;
}

export const SESSION_COOKIE_NAME = 'oxanoble_session';
const ALLOWED_ROLES: readonly EdgeUserRole[] = ['customer', 'agen', 'admin'];

export async function verifySessionTokenEdge(
  token: string,
): Promise<EdgeSessionUser | null> {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret || secret.length < 32) {
    return null;
  }

  try {
    const key = new TextEncoder().encode(secret);
    const { payload } = await jwtVerify(token, key, {
      algorithms: ['HS256'],
    });

    const id = payload.sub;
    const name = payload.name;
    const email = payload.email;
    const role = payload.role;

    if (
      typeof id !== 'string' ||
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof role !== 'string' ||
      !ALLOWED_ROLES.includes(role as EdgeUserRole)
    ) {
      return null;
    }

    return {
      id,
      name,
      email,
      role: role as EdgeUserRole,
    };
  } catch {
    return null;
  }
}
