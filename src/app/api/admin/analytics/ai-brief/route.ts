import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { callAiJsonCompletion } from '@/lib/ai-client';
import { ANALYTICS_RANGES } from '@/lib/analytics-engine';
import {
  buildDeterministicStrategicBrief,
  type StrategicAiBriefResult,
} from '@/lib/analytics-insights';
import { getFullBusinessAnalytics } from '@/lib/analytics-service';
import { requireApiRole } from '@/lib/guards';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const AI_BRIEF_RATE_LIMIT = {
  limit: 6,
  windowMs: 10 * 60 * 1000,
};

const aiBriefRequestSchema = z.object({
  range: z.enum(ANALYTICS_RANGES).default('30d'),
});

const aiBriefOutputSchema = z.object({
  headline: z.string().min(10).max(180),
  executiveSummary: z.string().min(30).max(900),
  weeklyPlan: z
    .array(
      z.object({
        week: z.string().min(4).max(100),
        focus: z.string().min(6).max(180),
        actions: z.array(z.string().min(8).max(260)).min(1).max(4),
      }),
    )
    .min(2)
    .max(4),
  kpiTargets: z.array(z.string().min(8).max(200)).min(2).max(5),
});

export async function POST(request: NextRequest) {
  const auth = await requireApiRole(['admin']);
  if (!auth.ok) return auth.response;

  const clientIp = getClientIp(request);
  const rate = await checkRateLimit(
    `admin:analytics:ai-brief:${auth.user.id}:${clientIp}`,
    AI_BRIEF_RATE_LIMIT,
  );

  if (!rate.allowed) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((rate.resetAt - Date.now()) / 1000),
    );
    return NextResponse.json(
      {
        error:
          'Permintaan narasi strategi AI terlalu cepat. Tunggu beberapa menit sebelum mencoba lagi.',
      },
      { status: 429, headers: { 'Retry-After': String(retryAfterSec) } },
    );
  }

  let body: unknown = {};
  try {
    const text = await request.text();
    if (text.trim()) body = JSON.parse(text);
  } catch {
    return NextResponse.json(
      { error: 'Format body permintaan tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = aiBriefRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Parameter range tidak valid.' },
      { status: 400 },
    );
  }

  try {
    const bundle = await getFullBusinessAnalytics(parsed.data.range);
    const fallback = buildDeterministicStrategicBrief(bundle);

    // Hanya kirim angka agregat & ringkasan diagnosis — NOL PII (tanpa nama/email/nomor HP pelanggan)
    const anonymizedAggregatePayload = {
      range: bundle.range,
      scores: {
        overall: bundle.diagnostics.executive.overallScore,
        traffic: bundle.diagnostics.traffic.score,
        customer: bundle.diagnostics.customer.score,
        seo: bundle.diagnostics.seo.score,
        sales: bundle.diagnostics.sales.score,
      },
      traffic: {
        totalViews: bundle.traffic.totalViews,
        uniqueVisitors: bundle.traffic.uniqueVisitors,
        totalWaCsClicks: bundle.traffic.totalWaCsClicks,
        inquiryRatePercent: bundle.traffic.overallInquiryRate,
        mobilePercent: bundle.traffic.devices.mobilePercent,
        sources: bundle.traffic.sources,
        highViewLowInquiryCount: bundle.traffic.unitPerformance.filter(
          (u) => u.highViewLowInquiry,
        ).length,
      },
      customer: {
        areaInterest: bundle.customer.areaInterest,
        supplyDemandGap: bundle.customer.supplyDemandGap,
        chatMessages: bundle.customer.chatSummary.totalMessages,
        chatEscalationRate: bundle.customer.chatSummary.escalationRate,
        chatUnansweredCount: bundle.customer.chatSummary.unansweredCount,
        warmProspectsCount: bundle.customer.warmProspectsCount,
        promoOptInCount: bundle.customer.promoOptInCount,
      },
      seo: {
        averageScore: bundle.seo.averageScore,
        healthyUnits: bundle.seo.healthyUnits,
        needsWorkUnits: bundle.seo.needsWorkUnits,
        criticalUnits: bundle.seo.criticalUnits,
      },
      sales: {
        totalLeads: bundle.sales.totalLeads,
        closedCount: bundle.sales.closedCount,
        lostCount: bundle.sales.lostCount,
        closedDealValue: bundle.sales.closedDealValue,
        activePipelineValue: bundle.sales.activePipelineValue,
        avgDaysToClose: bundle.sales.avgDaysToClose,
        staleLeadsOver24hCount: bundle.sales.staleLeads.length,
        biggestDropOff: bundle.sales.biggestDropOff,
        lostReasons: bundle.sales.lostReasons,
      },
      topIssues: bundle.diagnostics.executive.topImprovements.map((i) => ({
        priority: i.priority,
        pillar: i.pillar,
        title: i.title,
      })),
    };

    const systemPrompt = [
      'Anda adalah penasihat strategi pemasaran & penjualan properti senior khusus kawasan PIK 1 dan PIK 2 (Jakarta Utara).',
      'Susun Rencana Aksi Strategis 30 Hari dalam Bahasa Indonesia bisnis yang lugas, konkret, dan bebas jargon rumit berdasarkan angka agregat yang diberikan.',
      'JANGAN mengarang angka yang tidak ada pada input. Fokus pada langkah praktis untuk pemilik agensi properti.',
      'Kembalikan HANYA JSON valid dengan struktur persis:',
      '{"headline":"string","executiveSummary":"string (2-3 kalimat)","weeklyPlan":[{"week":"Minggu 1 — ...","focus":"string","actions":["string","string"]}],"kpiTargets":["string","string","string"]}',
    ].join('\n');

    const rawAi = await callAiJsonCompletion({
      systemPrompt,
      userPrompt: JSON.stringify(anonymizedAggregatePayload),
      timeoutMs: 11_000,
    });

    const aiParsed = aiBriefOutputSchema.safeParse(rawAi);
    if (aiParsed.success) {
      const result: StrategicAiBriefResult = {
        source: 'ai',
        generatedAt: new Date().toISOString(),
        headline: aiParsed.data.headline,
        executiveSummary: aiParsed.data.executiveSummary,
        weeklyPlan: aiParsed.data.weeklyPlan,
        kpiTargets: aiParsed.data.kpiTargets,
      };
      return NextResponse.json({ data: result }, { status: 200 });
    }

    return NextResponse.json({ data: fallback }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Gagal menyusun narasi strategi 30 hari.' },
      { status: 500 },
    );
  }
}
