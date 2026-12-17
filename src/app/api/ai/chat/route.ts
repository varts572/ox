import { NextRequest, NextResponse } from 'next/server';
import { callAiJsonCompletion } from '@/lib/ai-client';
import { computeVisitorHash } from '@/lib/analytics-tracking';
import {
  buildConsultativeSystemPrompt,
  buildIntentBasedFallbackReply,
  extractChatIntent,
  parseAndFilterAiChatResponse,
  selectCandidateProperties,
  type ChatGroundedProperty,
  type ChatHotspotInfo,
  type ChatPageContext,
  type ChatReplyPayload,
} from '@/lib/chat-engine';
import { formatRupiahHuman, serializeProperty } from '@/lib/format';
import { prisma } from '@/lib/prisma';
import type { CatalogProperty } from '@/lib/properties';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { aiChatRequestSchema } from '@/lib/validators';

const CHAT_RATE_LIMIT = {
  limit: 15,
  windowMs: 10 * 60 * 1000,
};

function toGroundedUnitPayload(unit: ChatGroundedProperty) {
  return {
    id: unit.id,
    title: unit.title,
    area: unit.area,
    clusterName: unit.clusterName,
    category: unit.category,
    status: unit.status,
    priceHuman: formatRupiahHuman(unit.price),
    landArea: unit.landArea,
    buildingArea: unit.buildingArea,
    floors: unit.floors,
    bedrooms: unit.bedrooms,
    bathrooms: unit.bathrooms,
    condition: unit.condition,
    extraSpecs: unit.extraSpecs ?? null,
    facilities: unit.facilities.slice(0, 10),
    description: unit.description.slice(0, 420),
    hotspots: unit.hotspots ?? [],
  };
}

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const rate = await checkRateLimit(`ai:chat:${clientIp}`, CHAT_RATE_LIMIT);

  if (!rate.allowed) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((rate.resetAt - Date.now()) / 1000),
    );
    return NextResponse.json(
      {
        error:
          'Permintaan ke Asisten AI terlalu cepat. Silakan tunggu sebentar atau langsung hubungi CS via WhatsApp.',
      },
      { status: 429, headers: { 'Retry-After': String(retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format pesan tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = aiChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Pesan tidak valid.' },
      { status: 400 },
    );
  }

  const { message, history, propertyContextId } = parsed.data;
  const pageContext: ChatPageContext | undefined = parsed.data.pageContext;
  const userAgent = request.headers.get('user-agent') ?? '';
  const sessionKey =
    parsed.data.sessionKey || computeVisitorHash(clientIp, userAgent);

  try {
    const [catalogRows, hotspotRows, activePropertyRow, compareRows] =
      await Promise.all([
        prisma.property.findMany({
          orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
          take: 30,
        }),
        prisma.hotspot.findMany({
          orderBy: [{ area: 'asc' }, { category: 'asc' }, { name: 'asc' }],
          take: 30,
        }),
        pageContext?.slug
          ? prisma.property.findUnique({
              where: { slug: pageContext.slug },
              include: {
                hotspots: {
                  include: { hotspot: true },
                  orderBy: { distanceKm: 'asc' },
                },
              },
            })
          : propertyContextId
            ? prisma.property.findUnique({
                where: { id: propertyContextId },
                include: {
                  hotspots: {
                    include: { hotspot: true },
                    orderBy: { distanceKm: 'asc' },
                  },
                },
              })
            : Promise.resolve(null),
        pageContext?.pageType === 'compare' &&
        pageContext.propertyIds &&
        pageContext.propertyIds.length > 0
          ? prisma.property.findMany({
              where: { id: { in: pageContext.propertyIds } },
              include: {
                hotspots: {
                  include: { hotspot: true },
                  orderBy: { distanceKm: 'asc' },
                },
              },
            })
          : Promise.resolve([]),
      ]);

    const allProperties: CatalogProperty[] = catalogRows.map((row) => {
      const s = serializeProperty(row);
      return {
        ...s,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      };
    });

    const propertyMap = new Map<string, CatalogProperty>(
      allProperties.map((p) => [p.id, p]),
    );

    let contextProperty: ChatGroundedProperty | null = null;
    if (activePropertyRow) {
      const s = serializeProperty(activePropertyRow);
      contextProperty = {
        ...s,
        createdAt: activePropertyRow.createdAt.toISOString(),
        updatedAt: activePropertyRow.updatedAt.toISOString(),
        hotspots: activePropertyRow.hotspots.map((rel) => ({
          name: rel.hotspot.name,
          category: rel.hotspot.category,
          area: rel.hotspot.area,
          distanceKm: rel.distanceKm,
          driveMinutes: rel.driveMinutes,
        })),
      };
      propertyMap.set(contextProperty.id, contextProperty);
    }

    const compareProperties: ChatGroundedProperty[] = compareRows.map((row) => {
      const s = serializeProperty(row);
      const item: ChatGroundedProperty = {
        ...s,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        hotspots: row.hotspots.map((rel) => ({
          name: rel.hotspot.name,
          category: rel.hotspot.category,
          area: rel.hotspot.area,
          distanceKm: rel.distanceKm,
          driveMinutes: rel.driveMinutes,
        })),
      };
      propertyMap.set(item.id, item);
      return item;
    });

    const verifiedHotspots: ChatHotspotInfo[] = hotspotRows.map((h) => ({
      name: h.name,
      category: h.category,
      area: h.area,
    }));

    const excludeFromCandidates = new Set<string>([
      ...(contextProperty ? [contextProperty.id] : []),
      ...compareProperties.map((p) => p.id),
    ]);

    const candidates = selectCandidateProperties(
      message,
      allProperties,
      pageContext,
      6,
      excludeFromCandidates,
    );

    const fallback = buildIntentBasedFallbackReply({
      message,
      allProperties,
      contextProperty,
      compareProperties,
      pageContext,
      allHotspots: verifiedHotspots,
    });

    const systemPrompt = buildConsultativeSystemPrompt();
    const userPrompt = JSON.stringify({
      pageContext: pageContext ?? { pageType: 'other' },
      activeProperty: contextProperty
        ? toGroundedUnitPayload(contextProperty)
        : null,
      compareProperties: compareProperties.map(toGroundedUnitPayload),
      candidates: candidates.map((c) => toGroundedUnitPayload(c)),
      verifiedHotspots,
      recentHistory: history.slice(-8),
      userMessage: message,
    });

    const rawAi = await callAiJsonCompletion({
      systemPrompt,
      userPrompt,
      timeoutMs: 10_000,
    });

    const parsedAi = parseAndFilterAiChatResponse(rawAi, propertyMap);
    const intent = extractChatIntent(message);

    let finalPayload: ChatReplyPayload;
    let aiSource: 'llm' | 'fallback';

    if (parsedAi) {
      aiSource = 'llm';
      finalPayload = {
        reply: parsedAi.reply,
        recommendedProperties: parsedAi.recommendedProperties,
        needsEscalation: parsedAi.shouldEscalateToWa,
        escalationReason: parsedAi.shouldEscalateToWa
          ? 'Tim CS kami siap membantu untuk detail negosiasi, legalitas, atau kebutuhan khusus Anda.'
          : undefined,
        source: 'ai',
        aiSource: 'llm',
        resolvedContextTitle:
          contextProperty?.title ??
          (compareProperties.length >= 2
            ? `Bandingkan ${compareProperties.length} Unit`
            : undefined),
      };
    } else {
      aiSource = 'fallback';
      finalPayload = {
        ...fallback,
        aiSource: 'fallback',
      };
    }

    await prisma.chatLog
      .create({
        data: {
          sessionKey,
          propertyId: contextProperty?.id ?? null,
          userMessage: message,
          detectedArea:
            intent.area ??
            contextProperty?.area ??
            (pageContext?.filters?.area === 'PIK 1' ||
            pageContext?.filters?.area === 'PIK 2'
              ? pageContext.filters.area
              : null),
          detectedCategory:
            intent.category ??
            contextProperty?.category ??
            pageContext?.filters?.category ??
            null,
          escalatedToWa: finalPayload.needsEscalation,
          recommendedCount: finalPayload.recommendedProperties.length,
          aiSource,
        },
      })
      .catch(() => undefined);

    return NextResponse.json({ data: finalPayload }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Asisten AI sedang sibuk. Silakan hubungi CS via WhatsApp.' },
      { status: 500 },
    );
  }
}
