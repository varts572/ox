import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { callAiJsonCompletion } from '@/lib/ai-client';
import {
  buildDeterministicComparison,
  COMPARE_PRIORITIES,
  computeUnitCompareMetrics,
  type CompareAnalysisResult,
} from '@/lib/compare-engine';
import { formatRupiahHuman, serializeProperty } from '@/lib/format';
import { prisma } from '@/lib/prisma';
import type { CatalogProperty } from '@/lib/properties';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const COMPARE_RATE_LIMIT = {
  limit: 15,
  windowMs: 10 * 60 * 1000,
};

const compareRequestSchema = z.object({
  propertyIds: z
    .array(z.string().trim().min(1).max(64))
    .min(2, 'Pilih minimal 2 properti untuk dibandingkan.')
    .max(3, 'Maksimal 3 properti dapat dibandingkan sekaligus.')
    .transform((ids) => Array.from(new Set(ids)))
    .refine((ids) => ids.length >= 2, 'Pilih minimal 2 properti yang berbeda.'),
  priority: z.enum(COMPARE_PRIORITIES).default('Keluarga'),
});

const aiResponseSchema = z.object({
  recommendedPropertyId: z.string().min(1),
  summary: z.string().min(20).max(700),
  unitHighlights: z
    .array(
      z.object({
        propertyId: z.string().min(1),
        highlight: z.string().min(10).max(280),
        tradeoff: z.string().min(10).max(280),
      }),
    )
    .min(2)
    .max(3),
});

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const rate = await checkRateLimit(`ai:compare:${clientIp}`, COMPARE_RATE_LIMIT);

  if (!rate.allowed) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((rate.resetAt - Date.now()) / 1000),
    );
    return NextResponse.json(
      {
        error:
          'Permintaan analisis perbandingan terlalu cepat. Silakan tunggu sebentar.',
      },
      {
        status: 429,
        headers: { 'Retry-After': String(retryAfterSec) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format permintaan tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = compareRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Parameter perbandingan tidak valid.' },
      { status: 400 },
    );
  }

  try {
    const rows = await prisma.property.findMany({
      where: { id: { in: parsed.data.propertyIds } },
    });

    // Pertahankan urutan sesuai pilihan pengguna
    const byId = new Map(rows.map((row) => [row.id, row]));
    const orderedProperties: CatalogProperty[] = parsed.data.propertyIds
      .map((id) => byId.get(id))
      .filter((row): row is NonNullable<typeof row> => Boolean(row))
      .map((row) => {
        const s = serializeProperty(row);
        return {
          ...s,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        };
      });

    if (orderedProperties.length < 2) {
      return NextResponse.json(
        { error: 'Minimal 2 properti yang valid diperlukan untuk analisis perbandingan.' },
        { status: 404 },
      );
    }

    const fallback = buildDeterministicComparison(
      orderedProperties,
      parsed.data.priority,
    );
    const metrics = computeUnitCompareMetrics(orderedProperties);
    const metricMap = new Map(metrics.map((m) => [m.propertyId, m]));

    const unitContext = orderedProperties.map((prop) => {
      const m = metricMap.get(prop.id);
      return {
        propertyId: prop.id,
        title: prop.title,
        area: prop.area,
        clusterName: prop.clusterName,
        category: prop.category,
        status: prop.status,
        priceHuman: formatRupiahHuman(prop.price),
        pricePerSqm: m?.pricePerSqm ?? 0,
        pricePerSqmBasis: m?.basisLabel ?? 'LT',
        isBestValue: m?.isBestValue ?? false,
        landArea: prop.landArea,
        buildingArea: prop.buildingArea,
        floors: prop.floors,
        bedrooms: prop.bedrooms,
        bathrooms: prop.bathrooms,
        condition: prop.condition,
        facilities: prop.facilities,
      };
    });

    const systemPrompt = [
      'Anda adalah konsultan properti senior Oxa Noble PIK 1 & PIK 2 yang berbicara dalam Bahasa Indonesia formal, hangat, ringkas, dan objektif bagi pembeli usia 45-65+.',
      'Gunakan HANYA data unit yang diberikan. Jangan pernah mengarang harga, fasilitas, atau angka yang tidak ada di input.',
      'Kembalikan HANYA JSON valid dengan struktur persis:',
      '{"recommendedPropertyId":"string","summary":"string (2-3 kalimat lugas)","unitHighlights":[{"propertyId":"string","highlight":"string (1 kalimat keunggulan utama)","tradeoff":"string (1 kalimat hal yang perlu dipertimbangkan)"}]}',
    ].join('\n');

    const userPrompt = JSON.stringify({
      priority: parsed.data.priority,
      units: unitContext,
    });

    const rawAi = await callAiJsonCompletion({
      systemPrompt,
      userPrompt,
      timeoutMs: 9_000,
    });

    const aiParsed = aiResponseSchema.safeParse(rawAi);
    const validIds = new Set(orderedProperties.map((p) => p.id));

    if (
      aiParsed.success &&
      validIds.has(aiParsed.data.recommendedPropertyId)
    ) {
      const recProp = orderedProperties.find(
        (p) => p.id === aiParsed.data.recommendedPropertyId,
      )!;
      const aiHighlightMap = new Map(
        aiParsed.data.unitHighlights.map((h) => [h.propertyId, h]),
      );

      const mergedResult: CompareAnalysisResult = {
        priority: parsed.data.priority,
        source: 'ai',
        recommendedPropertyId: recProp.id,
        recommendedTitle: recProp.title,
        summary: aiParsed.data.summary,
        bestValuePropertyId: fallback.bestValuePropertyId,
        unitHighlights: orderedProperties.map((prop) => {
          const fromAi = aiHighlightMap.get(prop.id);
          const fromFallback = fallback.unitHighlights.find(
            (item) => item.propertyId === prop.id,
          )!;
          return {
            propertyId: prop.id,
            title: prop.title,
            highlight: fromAi?.highlight ?? fromFallback.highlight,
            tradeoff: fromAi?.tradeoff ?? fromFallback.tradeoff,
          };
        }),
      };

      return NextResponse.json({ data: mergedResult }, { status: 200 });
    }

    return NextResponse.json({ data: fallback }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Gagal memproses analisis perbandingan properti.' },
      { status: 500 },
    );
  }
}
