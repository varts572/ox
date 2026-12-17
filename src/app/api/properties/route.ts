import { NextRequest, NextResponse } from 'next/server';
import { parsePropertyFilters, queryProperties } from '@/lib/properties';

export async function GET(request: NextRequest) {
  const parsed = parsePropertyFilters(request.nextUrl.searchParams);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error },
      { status: 400 },
    );
  }

  try {
    const result = await queryProperties(parsed.data);

    return NextResponse.json(
      {
        data: result.items,
        meta: {
          total: result.total,
          page: result.page,
          limit: result.limit,
          totalPages: result.totalPages,
        },
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
        },
      },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal memuat daftar properti. Silakan coba beberapa saat lagi.' },
      { status: 500 },
    );
  }
}
