import { NextRequest, NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  verifySessionTokenEdge,
} from '@/lib/session-edge';

const ADMIN_PAGE_PREFIX = '/admin';
const AGENT_PAGE_PREFIX = '/agen';
const ADMIN_API_PREFIX = '/api/admin';
const CRM_API_PREFIX = '/api/crm';
const CUSTOMER_PROTECTED_PREFIXES = ['/favorit', '/survei-saya', '/akun'];

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function redirectToLogin(request: NextRequest): NextResponse {
  const loginUrl = new URL('/masuk', request.url);
  const target = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  loginUrl.searchParams.set('next', target);
  return NextResponse.redirect(loginUrl);
}

function redirectByRole(request: NextRequest, role: 'admin' | 'agen' | 'customer'): NextResponse {
  const dest = role === 'admin' ? '/admin' : role === 'agen' ? '/agen' : '/akun';
  return NextResponse.redirect(new URL(dest, request.url));
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionTokenEdge(token) : null;

  // 1. Proteksi API Admin (/api/admin/*) -> khusus role admin
  if (matchesPrefix(pathname, ADMIN_API_PREFIX)) {
    if (!session) {
      return NextResponse.json(
        { error: 'Autentikasi diperlukan untuk mengakses endpoint admin.' },
        { status: 401 },
      );
    }
    if (session.role !== 'admin') {
      return NextResponse.json(
        { error: 'Akses ditolak. Endpoint ini khusus Administrator.' },
        { status: 403 },
      );
    }
    return NextResponse.next();
  }

  // 2. Proteksi API CRM (/api/crm/*) -> khusus admin atau agen
  if (matchesPrefix(pathname, CRM_API_PREFIX)) {
    if (!session) {
      return NextResponse.json(
        { error: 'Autentikasi diperlukan untuk mengakses CRM.' },
        { status: 401 },
      );
    }
    if (session.role !== 'admin' && session.role !== 'agen') {
      return NextResponse.json(
        { error: 'Akses ditolak. Endpoint ini khusus tim internal.' },
        { status: 403 },
      );
    }
    return NextResponse.next();
  }

  // 3. Proteksi Halaman Admin (/admin/*) -> strictly role === 'admin'
  if (matchesPrefix(pathname, ADMIN_PAGE_PREFIX)) {
    if (!session) return redirectToLogin(request);
    if (session.role !== 'admin') return redirectByRole(request, session.role);
    return NextResponse.next();
  }

  // 4. Proteksi Halaman Agen (/agen/*) -> strictly role === 'agen'
  if (matchesPrefix(pathname, AGENT_PAGE_PREFIX)) {
    if (!session) return redirectToLogin(request);
    if (session.role !== 'agen') return redirectByRole(request, session.role);
    return NextResponse.next();
  }

  // 5. Proteksi Halaman Customer (/favorit, /survei-saya, /akun)
  const isCustomerProtected = CUSTOMER_PROTECTED_PREFIXES.some((prefix) =>
    matchesPrefix(pathname, prefix),
  );
  if (isCustomerProtected) {
    if (!session) return redirectToLogin(request);
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/agen/:path*',
    '/favorit/:path*',
    '/survei-saya/:path*',
    '/akun/:path*',
    '/api/admin/:path*',
    '/api/crm/:path*',
  ],
};
