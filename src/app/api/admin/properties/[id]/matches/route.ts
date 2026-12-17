import { NextRequest, NextResponse } from 'next/server';
import { requireApiRole } from '@/lib/guards';
import { findMatchingProspectsForProperty } from '@/lib/property-matcher';
import { getSiteSettings } from '@/lib/settings';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const auth = await requireApiRole(['admin']);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!id?.trim()) {
    return NextResponse.json(
      { error: 'ID properti tidak valid.' },
      { status: 400 },
    );
  }

  try {
    const settings = await getSiteSettings();
    const result = await findMatchingProspectsForProperty(
      id,
      settings.brand_name,
    );

    if (!result) {
      return NextResponse.json(
        { error: 'Unit properti tidak ditemukan.' },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { data: result },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal mencari prospek yang cocok.' },
      { status: 500 },
    );
  }
}
