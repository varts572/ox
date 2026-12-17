import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ANALYTICS_RANGES } from '@/lib/analytics-engine';
import {
  serializeAnalyticsCsv,
  type AnalyticsCsvSection,
} from '@/lib/analytics-insights';
import { getFullBusinessAnalytics } from '@/lib/analytics-service';
import { requireApiRole } from '@/lib/guards';

const exportQuerySchema = z.object({
  range: z.enum(ANALYTICS_RANGES).default('30d'),
  section: z
    .enum(['all', 'traffic', 'customer', 'seo', 'sales'])
    .default('all'),
});

export async function GET(request: NextRequest) {
  const auth = await requireApiRole(['admin']);
  if (!auth.ok) return auth.response;

  const parsed = exportQuerySchema.safeParse({
    range: request.nextUrl.searchParams.get('range') ?? '30d',
    section: request.nextUrl.searchParams.get('section') ?? 'all',
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Parameter ekspor analitik tidak valid.' },
      { status: 400 },
    );
  }

  try {
    const bundle = await getFullBusinessAnalytics(parsed.data.range);
    const csv = serializeAnalyticsCsv(
      bundle,
      parsed.data.section as AnalyticsCsvSection,
    );
    const filename = `analitik-oxanoble-${parsed.data.section}-${parsed.data.range}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Gagal mengekspor laporan analitik CSV.' },
      { status: 500 },
    );
  }
}
