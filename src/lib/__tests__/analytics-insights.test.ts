import { describe, expect, it } from 'vitest';
import type { AnalyticsMetricsData } from '@/lib/analytics-engine';
import {
  buildDeterministicStrategicBrief,
  buildFullDiagnostics,
  serializeAnalyticsCsv,
} from '@/lib/analytics-insights';

function createMockMetrics(overrides?: Partial<AnalyticsMetricsData>): AnalyticsMetricsData {
  return {
    range: '30d',
    generatedAt: '2026-12-17T00:00:00.000Z',
    traffic: {
      totalPageViews: 140,
      totalPropertyViews: 120,
      totalViews: 260,
      uniqueVisitors: 85,
      totalWaCsClicks: 12,
      totalWaAdminClicks: 6,
      totalLeadSubmits: 9,
      overallInquiryRate: 10,
      comparison: {
        viewsChangePercent: 18,
        uniqueVisitorsChangePercent: 12,
        waClicksChangePercent: 10,
        leadsChangePercent: 5,
      },
      dailyTrend: [
        { date: '2026-12-16', label: '16/12', views: 24, waClicks: 3, leads: 1 },
      ],
      devices: { mobile: 180, desktop: 80, mobilePercent: 69, desktopPercent: 31 },
      sources: [
        { key: 'organic', label: 'Organik (Google/Search)', count: 90, percent: 35 },
        { key: 'social', label: 'Media Sosial / Kampanye (UTM)', count: 80, percent: 31 },
        { key: 'direct', label: 'Langsung (Direct)', count: 65, percent: 25 },
        { key: 'referral', label: 'Rujukan Lain (Referral)', count: 25, percent: 9 },
      ],
      unitPerformance: [
        {
          propertyId: 'p1',
          title: 'Ruko La Riviera PIK 2',
          slug: 'ruko-la-riviera',
          area: 'PIK 2',
          category: 'Ruko',
          status: 'Tersedia',
          price: 5_400_000_000,
          views: 25,
          waClicks: 0,
          favoritesCount: 2,
          inquiryRate: 0,
          highViewLowInquiry: true,
          actionHref: '/admin/properti?edit=p1',
        },
      ],
    },
    customer: {
      areaInterest: { pik1: 45, pik2: 105, pik1Percent: 30, pik2Percent: 70 },
      categoryInterest: [
        { category: 'Rumah', demandCount: 60, availableStock: 2 },
        { category: 'Ruko', demandCount: 30, availableStock: 2 },
      ],
      supplyDemandGap: [
        {
          bucketId: '2b_5b',
          label: 'Rp 2 – 5 Miliar',
          demandCount: 40,
          demandPercent: 45,
          availableStock: 1,
          gapStatus: 'Kekurangan Stok',
        },
      ],
      chatSummary: {
        totalMessages: 8,
        uniqueSessions: 6,
        escalatedCount: 4,
        escalationRate: 50,
        unansweredCount: 2,
        topAreas: [{ label: 'PIK 2', count: 5 }],
        topCategories: [{ label: 'Rumah', count: 4 }],
        sampleUnanswered: ['Ada rumah PIK 2 di bawah 3M?'],
      },
      warmProspectsCount: 3,
      promoOptInCount: 5,
      totalCustomersCount: 12,
    },
    seo: {
      averageScore: 72,
      totalUnits: 4,
      healthyUnits: 2,
      needsWorkUnits: 1,
      criticalUnits: 1,
      organicTrafficPercent: 35,
      technicalChecklist: [
        {
          id: 'site_url',
          label: 'Domain Produksi',
          status: 'ok',
          statusLabel: 'Siap',
          detail: 'Aktif',
        },
      ],
      units: [
        {
          propertyId: 'p1',
          title: '=Rumah Uji Formula',
          slug: 'rumah-uji',
          area: 'PIK 2',
          category: 'Rumah',
          status: 'Tersedia',
          score: 48,
          breakdown: {
            titleSlug: 15,
            description: 8,
            metaTags: 0,
            gallery: 10,
            hotspotsFacilities: 5,
            statusHygiene: 10,
          },
          issues: ['Meta Title SEO belum diisi'],
          notes: [],
          propertyViews: 25,
          actionHref: '/admin/properti?edit=p1',
        },
      ],
    },
    sales: {
      funnel: [
        { stage: 'Pengunjung Unit', count: 120, conversionFromPrevPercent: null },
        { stage: 'New Lead', count: 12, conversionFromPrevPercent: 10 },
        { stage: 'Contacted', count: 8, conversionFromPrevPercent: 66.7 },
        { stage: 'Closed', count: 2, conversionFromPrevPercent: 25 },
      ],
      biggestDropOff: {
        fromStage: 'Negotiation',
        toStage: 'Closed',
        dropPercent: 60,
      },
      activePipelineValue: 18_000_000_000,
      closedDealValue: 7_600_000_000,
      closedCount: 2,
      lostCount: 3,
      totalLeads: 12,
      avgDaysToClose: 14,
      staleLeads: [
        {
          id: 'l1',
          customerName: 'Bapak Rudi',
          customerPhone: '628123456789',
          propertyTitle: 'Rukan The Broadway',
          agentName: 'Hendra Gunawan',
          hoursWaiting: 38,
          createdAt: '2026-12-15T10:00:00.000Z',
        },
      ],
      agentPerformance: [
        {
          agentId: 'ag1',
          agentName: 'Hendra Gunawan',
          totalLeads: 7,
          completedSurveys: 2,
          closedCount: 1,
          closedDealValue: 3_500_000_000,
          closingRate: 14.3,
        },
      ],
      lostReasons: [
        { reason: 'Harga terlalu tinggi', count: 2, percent: 67 },
      ],
    },
    ...overrides,
  };
}

describe('analytics-insights diagnostic engine', () => {
  it('membangun diagnosis 4 pilar lengkap dengan angka nyata dan urutan prioritas P0 -> P1 -> P2', () => {
    const metrics = createMockMetrics();
    const diag = buildFullDiagnostics(metrics);

    expect(diag.executive.overallScore).toBeGreaterThan(0);
    expect(diag.executive.overallScore).toBeLessThanOrEqual(100);
    expect(diag.executive.topImprovements.length).toBeGreaterThan(0);
    expect(diag.executive.topImprovements[0].priority).toBe('P0');

    // Traffic mendeteksi unit ber-traffic tinggi namun klik WA 0
    expect(
      diag.traffic.improvements.some((i) => i.title.includes('Minim Klik WhatsApp')),
    ).toBe(true);

    // Customer mendeteksi kekurangan stok budget 2-5M
    expect(
      diag.customer.improvements.some((i) => i.title.includes('Rp 2 – 5 Miliar')),
    ).toBe(true);

    // Sales mendeteksi lead mangkrak > 24 jam
    expect(
      diag.sales.improvements.some((i) => i.priority === 'P0' && i.title.includes('> 24 Jam')),
    ).toBe(true);
  });

  it('menangani data kosong/minim secara jujur tanpa memberi skor 0 palsu', () => {
    const emptyMetrics = createMockMetrics({
      traffic: {
        totalPageViews: 1,
        totalPropertyViews: 0,
        totalViews: 1,
        uniqueVisitors: 1,
        totalWaCsClicks: 0,
        totalWaAdminClicks: 0,
        totalLeadSubmits: 0,
        overallInquiryRate: 0,
        comparison: {
          viewsChangePercent: null,
          uniqueVisitorsChangePercent: null,
          waClicksChangePercent: null,
          leadsChangePercent: null,
        },
        dailyTrend: [],
        devices: { mobile: 0, desktop: 1, mobilePercent: 0, desktopPercent: 100 },
        sources: [],
        unitPerformance: [],
      },
      sales: {
        funnel: [],
        biggestDropOff: null,
        activePipelineValue: 0,
        closedDealValue: 0,
        closedCount: 0,
        lostCount: 0,
        totalLeads: 0,
        avgDaysToClose: null,
        staleLeads: [],
        agentPerformance: [],
        lostReasons: [],
      },
    });

    const diag = buildFullDiagnostics(emptyMetrics);
    expect(diag.traffic.score).toBeGreaterThanOrEqual(55);
    expect(diag.traffic.situationSummary).toContain('masih minim');
    expect(diag.sales.score).toBeGreaterThanOrEqual(55);
    expect(diag.sales.situationSummary).toContain('Belum ada prospek CRM');
  });

  it('menghasilkan CSV ber-UTF-8 BOM aman dari formula injection dan fallback strategic brief terstruktur', () => {
    const metrics = createMockMetrics();
    const diagnostics = buildFullDiagnostics(metrics);
    const payload = { ...metrics, diagnostics };

    const seoCsv = serializeAnalyticsCsv(payload, 'seo');
    expect(seoCsv.startsWith('\uFEFF')).toBe(true);
    expect(seoCsv).toContain("'=Rumah Uji Formula");

    const allCsv = serializeAnalyticsCsv(payload, 'all');
    expect(allCsv).toContain('Skor Kesehatan Bisnis');

    const brief = buildDeterministicStrategicBrief(payload);
    expect(brief.source).toBe('deterministic-fallback');
    expect(brief.weeklyPlan).toHaveLength(4);
    expect(brief.kpiTargets.length).toBeGreaterThanOrEqual(3);
  });
});
