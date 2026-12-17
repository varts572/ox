import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ANALYTICS_RANGES } from '@/lib/analytics-engine';
import { getFullBusinessAnalytics } from '@/lib/analytics-service';
import { requireApiRole } from '@/lib/guards';

const rangeQuerySchema = z.enum(ANALYTICS_RANGES).default('30d');

export async function GET(request: NextRequest) {
  const auth = await requireApiRole(['admin']);
  if (!auth.ok) return auth.response;

  const rawRange = request.nextUrl.searchParams.get('range') ?? '30d';
  const parsedRange = rangeQuerySchema.safeParse(rawRange);

  if (!parsedRange.success) {
    return NextResponse.json(
      { error: 'Parameter range tidak valid. Gunakan 7d, 30d, 90d, atau all.' },
      { status: 400 },
    );
  }

  try {
    const data = await getFullBusinessAnalytics(parsedRange.data);
    return NextResponse.json(
      { data },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
      },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal menghitung data analitik bisnis.' },
      { status: 500 },
    );
  }
}
