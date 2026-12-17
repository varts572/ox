import { NextRequest, NextResponse } from 'next/server';
import { callAiJsonCompletion } from '@/lib/ai-client';
import { requireApiRole } from '@/lib/guards';
import {
  buildDeterministicPropertyDraft,
  buildPropertyDraftSystemPrompt,
  propertyAiDraftInputSchema,
  propertyAiDraftOutputSchema,
  type PropertyAiDraftResult,
} from '@/lib/property-ai-draft';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { getSiteSettings } from '@/lib/settings';

const AI_DRAFT_RATE_LIMIT = {
  limit: 10,
  windowMs: 10 * 60 * 1000,
};

export async function POST(request: NextRequest) {
  const auth = await requireApiRole(['admin']);
  if (!auth.ok) return auth.response;

  const clientIp = getClientIp(request);
  const rate = await checkRateLimit(
    `admin:properties:ai-draft:${auth.user.id}:${clientIp}`,
    AI_DRAFT_RATE_LIMIT,
  );

  if (!rate.allowed) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((rate.resetAt - Date.now()) / 1000),
    );
    return NextResponse.json(
      {
        error:
          'Permintaan draft AI terlalu cepat. Tunggu sebentar sebelum membuat draft lagi.',
      },
      { status: 429, headers: { 'Retry-After': String(retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format data properti tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = propertyAiDraftInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          'Lengkapi judul, cluster, kategori, dan luas tanah terlebih dahulu.',
      },
      { status: 400 },
    );
  }

  try {
    const settings = await getSiteSettings();
    const fallback = buildDeterministicPropertyDraft(
      parsed.data,
      settings.brand_name,
    );

    const rawAi = await callAiJsonCompletion({
      systemPrompt: buildPropertyDraftSystemPrompt(),
      userPrompt: JSON.stringify({
        brandName: settings.brand_name,
        property: parsed.data,
      }),
      timeoutMs: 10_000,
    });

    const parsedAi = propertyAiDraftOutputSchema.safeParse(rawAi);
    if (parsedAi.success) {
      const result: PropertyAiDraftResult = {
        description: parsedAi.data.description,
        metaTitle: parsedAi.data.metaTitle,
        metaDescription: parsedAi.data.metaDescription,
        source: 'ai',
      };
      return NextResponse.json({ data: result }, { status: 200 });
    }

    return NextResponse.json({ data: fallback }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Gagal membuat draft deskripsi & SEO.' },
      { status: 500 },
    );
  }
}
