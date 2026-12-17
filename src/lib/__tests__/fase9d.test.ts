import { describe, expect, it } from 'vitest';
import type { AnalyticsMetricsData } from '@/lib/analytics-engine';
import {
  buildFullDiagnostics,
  serializeAnalyticsCsv,
} from '@/lib/analytics-insights';
import {
  computeAgentResponseSla,
  computeAttractionFactors,
  computeCampaignRoi,
  computeCompareIntelligence,
  computeInventoryPricingIntelligence,
  computePeakHoursWib,
  computeSurveyShowUpRate,
  computeZeroResultRadar,
  formatSlaDuration,
} from '@/lib/analytics-intelligence';
import { publicLeadCreateSchema, surveyCreateSchema } from '@/lib/validators';

describe('Fase 9D — 6 Modul Intelligence Analitik', () => {
  it('Modul 1: menghitung Days on Market, unit mandek >=45 hari, dan selisih harga/m² > +15% vs rata-rata area+kategori', () => {
    const now = new Date('2026-12-17T00:00:00.000Z');
    const result = computeInventoryPricingIntelligence(
      [
        {
          id: 'p-stagnant',
          title: 'Rumah Premium Mahal PIK 2',
          slug: 'rumah-mahal-pik-2',
          area: 'PIK 2',
          clusterName: 'Cluster A',
          category: 'Rumah',
          status: 'Tersedia',
          price: 10_000_000_000, // 50jt/m2
          landArea: 200,
          buildingArea: 250,
          createdAt: new Date('2026-10-15T00:00:00.000Z'), // 63 hari
          leadCount: 1,
          surveyCount: 0,
        },
        {
          id: 'p-fair-1',
          title: 'Rumah Wajar 1 PIK 2',
          slug: 'rumah-wajar-1',
          area: 'PIK 2',
          clusterName: 'Cluster B',
          category: 'Rumah',
          status: 'Tersedia',
          price: 6_000_000_000, // 30jt/m2
          landArea: 200,
          buildingArea: 220,
          createdAt: new Date('2026-12-01T00:00:00.000Z'), // 16 hari
          leadCount: 4,
          surveyCount: 2,
        },
        {
          id: 'p-fair-2',
          title: 'Rumah Wajar 2 PIK 2',
          slug: 'rumah-wajar-2',
          area: 'PIK 2',
          clusterName: 'Cluster C',
          category: 'Rumah',
          status: 'Tersedia',
          price: 6_000_000_000, // 30jt/m2
          landArea: 200,
          buildingArea: 220,
          createdAt: new Date('2026-12-05T00:00:00.000Z'), // 12 hari
          leadCount: 3,
          surveyCount: 1,
        },
      ],
      now,
    );

    expect(result.stagnantCount).toBe(1);
    expect(result.overpricedCount).toBe(1);
    expect(result.stagnantOverpricedCount).toBe(1);
    const stagnant = result.items.find((i) => i.propertyId === 'p-stagnant')!;
    expect(stagnant.daysOnMarket).toBe(63);
    expect(stagnant.isStagnant).toBe(true);
    expect(stagnant.isOverpriced).toBe(true);
    expect(stagnant.pricePerSqmDeltaPct).toBeGreaterThan(15);
  });

  it('Modul 2: mengelompokkan pencarian kosong (resultsCount === 0) dan ChatLog tanpa rekomendasi', () => {
    const radar = computeZeroResultRadar(
      [
        {
          eventType: 'search_query',
          metadata: {
            area: 'PIK 2',
            category: 'Rumah',
            maxPrice: 3_000_000_000,
            q: 'rumah 3m',
            resultsCount: 0,
          },
        },
        {
          eventType: 'smart_finder_run',
          metadata: {
            area: 'PIK 2',
            category: 'Rumah',
            maxPrice: 3_000_000_000,
            resultsCount: 0,
          },
        },
        {
          eventType: 'search_query',
          metadata: { area: 'PIK 1', category: 'Rumah', resultsCount: 3 },
        },
      ],
      [
        {
          userMessage: 'Ada ruko sewa di PIK 1?',
          detectedArea: 'PIK 1',
          detectedCategory: 'Ruko',
          recommendedCount: 0,
        },
      ],
    );

    expect(radar.totalZeroResultEvents).toBe(2);
    expect(radar.totalZeroResultChats).toBe(1);
    expect(radar.items[0].frequency).toBe(2);
    expect(radar.items[0].label).toContain('Rumah');
    expect(radar.items[0].sources).toEqual(
      expect.arrayContaining(['Pencarian Katalog', 'Smart Finder']),
    );
  });

  it('Modul 3: menghitung Campaign ROI (views -> leads -> surveys -> closed) dan menandai vanity traffic', () => {
    const events = [
      ...Array.from({ length: 30 }, () => ({
        eventType: 'property_view',
        referrer: 'https://www.instagram.com/',
        utmSource: 'instagram',
        utmMedium: 'social',
      })),
      ...Array.from({ length: 20 }, () => ({
        eventType: 'property_view',
        referrer: 'https://www.google.com/',
        utmSource: 'google',
        utmMedium: 'organic',
      })),
    ];

    const leads = [
      {
        customerPhone: '628111111111',
        propertyId: 'p1',
        stage: 'Closed',
        utmSource: 'google',
        dealValue: 6_500_000_000,
        propertyPrice: 6_800_000_000,
      },
      {
        customerPhone: '628222222222',
        propertyId: 'p2',
        stage: 'New Lead',
        utmSource: 'instagram',
        dealValue: null,
        propertyPrice: 5_000_000_000,
      },
    ];

    const surveys = [
      { customerPhone: '628111111111', propertyId: 'p1' },
    ];

    const roi = computeCampaignRoi(events, leads, surveys);
    const organic = roi.find((r) => r.channelKey === 'organic')!;
    const social = roi.find((r) => r.channelKey === 'social')!;

    expect(organic.closedCount).toBe(1);
    expect(organic.closedValue).toBe(6_500_000_000);
    expect(organic.surveys).toBe(1);
    expect(organic.leadToCloseRate).toBe(100);
    expect(social.isVanityTraffic).toBe(true);
    expect(social.closedCount).toBe(0);
  });

  it('Modul 4: mengelompokkan Jam Sibuk ke zona Asia/Jakarta (WIB) dan menghitung Show-Up Rate per slot survei', () => {
    // 2026-12-17 adalah Kamis; 13:00 UTC = 20:00 WIB (Malam 18-23)
    const peak = computePeakHoursWib([
      { eventType: 'property_view', createdAt: new Date('2026-12-17T13:00:00.000Z') },
      { eventType: 'property_view', createdAt: new Date('2026-12-17T13:15:00.000Z') },
      { eventType: 'wa_cs_click', createdAt: new Date('2026-12-17T13:20:00.000Z') },
    ]);

    expect(peak.peakActivity?.day).toBe('Kam');
    expect(peak.peakActivity?.blockLabel).toBe('Malam (18–23)');
    expect(peak.peakActivity?.total).toBe(3);
    expect(peak.peakWa?.waClicks).toBe(1);

    const showUp = computeSurveyShowUpRate(
      [
        { surveyTime: '11:00 WIB', status: 'Selesai', customerPhone: '6281', propertyId: 'p1' },
        { surveyTime: '14:00 WIB', status: 'Dibatalkan', customerPhone: '6282', propertyId: 'p2' },
        { surveyTime: '14:00 WIB', status: 'Dibatalkan', customerPhone: '6283', propertyId: 'p2' },
      ],
      [
        { customerPhone: '6281', propertyId: 'p1', stage: 'Negotiation' },
      ],
    );

    const slot11 = showUp.slots.find((s) => s.slot === '11:00 WIB')!;
    const slot14 = showUp.slots.find((s) => s.slot === '14:00 WIB')!;
    expect(slot11.showUpRatePct).toBe(100);
    expect(slot11.postSurveyConversionPct).toBe(100);
    expect(slot14.cancelRatePct).toBe(100);
    expect(showUp.overallShowUpRatePct).toBe(33.3);
  });

  it('Modul 5 & 6: menghitung Compare Win Rate, Faktor Daya Tarik Hotspot/Fasilitas, dan Agent Response SLA', () => {
    const props = [
      {
        id: 'p-win',
        title: 'Rumah Kompetitif',
        slug: 'rumah-kompetitif',
        area: 'PIK 2',
        category: 'Rumah',
        price: 5_000_000_000,
        landArea: 200,
        buildingArea: 220,
      },
      {
        id: 'p-lose',
        title: 'Rumah Kalah Saing',
        slug: 'rumah-kalah',
        area: 'PIK 2',
        category: 'Rumah',
        price: 8_000_000_000,
        landArea: 200,
        buildingArea: 220,
      },
    ];

    const compareStats = computeCompareIntelligence(
      [
        { metadata: { propertyIds: ['p-win', 'p-lose'] } },
        { metadata: { propertyIds: ['p-win', 'p-lose'] } },
        { metadata: { propertyIds: ['p-win', 'p-lose'] } },
      ],
      new Map([['p-win', 3], ['p-lose', 0]]),
      new Map([['p-win', 1], ['p-lose', 0]]),
      props,
    );

    const loser = compareStats.find((c) => c.propertyId === 'p-lose')!;
    expect(loser.frequentlyLoses).toBe(true);
    expect(loser.winRatePct).toBe(0);
    expect(loser.vsOpponentsPriceDeltaPct).toBe(60);

    const factors = computeAttractionFactors(
      [
        {
          id: 'p-win',
          facilities: ['Kamar Tidur Lantai 1'],
          hotspots: [{ name: 'RS Pantai Indah Kapuk', category: 'Rumah Sakit' }],
        },
      ],
      new Map([['p-win', 20]]),
      new Map([['p-win', 4]]),
    );
    expect(factors[0].avgInquiryRate).toBe(20);

    const base = new Date('2026-12-16T08:00:00.000Z');
    const sla = computeAgentResponseSla([
      {
        id: 'l1',
        agentId: 'ag-fast',
        stage: 'Contacted',
        createdAt: base,
        stageUpdatedAt: new Date(base.getTime() + 60 * 60_000),
        activities: [
          {
            type: 'wa_sent',
            actorId: 'ag-fast',
            createdAt: new Date(base.getTime() + 45 * 60_000),
          },
        ],
      },
      {
        id: 'l2',
        agentId: 'ag-slow',
        stage: 'Contacted',
        createdAt: base,
        stageUpdatedAt: new Date(base.getTime() + 360 * 60_000),
        activities: [
          {
            type: 'note',
            actorId: 'ag-slow',
            createdAt: new Date(base.getTime() + 360 * 60_000),
          },
        ],
      },
    ]);

    expect(sla.byAgentId['ag-fast']).toBe(45);
    expect(sla.byAgentId['ag-slow']).toBe(360);
    expect(sla.companyAvgResponseMinutes).toBe(203);
    expect(formatSlaDuration(45)).toBe('45 mnt');
    expect(formatSlaDuration(360)).toBe('6 jam');
  });
});

describe('Fase 9D — Validasi UTM Lead/Survey, Diagnosis Baru & CSV Export', () => {
  it('menerima utmSource & utmCampaign opsional hingga 80 karakter pada lead & survey', () => {
    const leadOk = publicLeadCreateSchema.safeParse({
      customerName: 'Bapak Santoso',
      customerPhone: '081234567890',
      topic: 'Tanya Harga Net',
      utmSource: 'instagram',
      utmCampaign: 'promo-pik2-des',
    });
    expect(leadOk.success).toBe(true);
    if (leadOk.success) {
      expect(leadOk.data.utmSource).toBe('instagram');
      expect(leadOk.data.utmCampaign).toBe('promo-pik2-des');
    }

    const surveyBadUtm = surveyCreateSchema.safeParse({
      propertyId: 'p1',
      customerName: 'Ibu Ratna',
      customerPhone: '081234567890',
      surveyDate: '2026-12-30',
      surveyTime: '11:00 WIB',
      utmSource: 'a'.repeat(85),
    });
    expect(surveyBadUtm.success).toBe(false);
  });

  it('membangkitkan rekomendasi otomatis untuk stok mandek overpriced, vanity traffic, pencarian kosong, dan SLA > 4 jam', () => {
    const metrics: AnalyticsMetricsData = {
      range: '30d',
      generatedAt: '2026-12-17T00:00:00.000Z',
      traffic: {
        totalPageViews: 100,
        totalPropertyViews: 80,
        totalViews: 180,
        uniqueVisitors: 60,
        totalWaCsClicks: 8,
        totalWaAdminClicks: 2,
        totalLeadSubmits: 5,
        overallInquiryRate: 10,
        comparison: {
          viewsChangePercent: 10,
          uniqueVisitorsChangePercent: 5,
          waClicksChangePercent: 0,
          leadsChangePercent: 0,
        },
        dailyTrend: [],
        devices: { mobile: 120, desktop: 60, mobilePercent: 67, desktopPercent: 33 },
        sources: [
          { key: 'organic', label: 'Organik (Google/Search)', count: 80, percent: 44 },
          { key: 'social', label: 'Media Sosial / Kampanye (UTM)', count: 60, percent: 33 },
        ],
        unitPerformance: [],
        campaignRoi: [
          {
            channelKey: 'social',
            label: 'UTM Campaign / Medsos',
            views: 60,
            leads: 3,
            surveys: 0,
            closedCount: 0,
            closedValue: 0,
            leadToCloseRate: 0,
            isVanityTraffic: true,
          },
          {
            channelKey: 'organic',
            label: 'Google Organik',
            views: 80,
            leads: 4,
            surveys: 2,
            closedCount: 2,
            closedValue: 10_000_000_000,
            leadToCloseRate: 50,
            isVanityTraffic: false,
          },
        ],
        peakHoursWib: {
          cells: [],
          peakActivity: {
            day: 'Kam',
            blockLabel: 'Malam (18–23)',
            total: 42,
            views: 36,
            waClicks: 6,
          },
          peakWa: { day: 'Kam', blockLabel: 'Malam (18–23)', waClicks: 6 },
        },
      },
      customer: {
        areaInterest: { pik1: 30, pik2: 70, pik1Percent: 30, pik2Percent: 70 },
        categoryInterest: [{ category: 'Rumah', demandCount: 40, availableStock: 2 }],
        supplyDemandGap: [],
        chatSummary: {
          totalMessages: 5,
          uniqueSessions: 4,
          escalatedCount: 1,
          escalationRate: 20,
          unansweredCount: 1,
          topAreas: [],
          topCategories: [],
          sampleUnanswered: [],
        },
        warmProspectsCount: 1,
        promoOptInCount: 4,
        totalCustomersCount: 6,
        zeroResultRadar: {
          totalZeroResultEvents: 4,
          totalZeroResultChats: 2,
          items: [
            {
              key: 'rumah-pik-2-3m',
              label: 'Rumah • PIK 2 • <= 3M',
              frequency: 4,
              sources: ['Pencarian Katalog'],
              examples: ['rumah 3m'],
            },
          ],
        },
        compareIntelligence: [
          {
            propertyId: 'p-lose',
            title: 'Ruko Mahal',
            slug: 'ruko-mahal',
            area: 'PIK 2',
            category: 'Ruko',
            price: 9_000_000_000,
            pricePerSqm: 120_000_000,
            appearances: 5,
            waClicks: 0,
            surveys: 0,
            winRatePct: 0,
            vsOpponentsPriceDeltaPct: 35,
            frequentlyLoses: true,
            actionHref: '/admin/properti?edit=p-lose',
          },
        ],
        attractionFactors: [
          {
            type: 'hotspot',
            label: 'RS Pantai Indah Kapuk',
            category: 'Rumah Sakit',
            avgInquiryRate: 18.5,
            totalViews: 40,
            unitCount: 3,
          },
        ],
      },
      seo: {
        averageScore: 84,
        totalUnits: 2,
        healthyUnits: 2,
        needsWorkUnits: 0,
        criticalUnits: 0,
        organicTrafficPercent: 44,
        technicalChecklist: [],
        units: [],
      },
      sales: {
        funnel: [],
        biggestDropOff: null,
        activePipelineValue: 8_000_000_000,
        closedDealValue: 10_000_000_000,
        closedCount: 2,
        lostCount: 1,
        totalLeads: 7,
        avgDaysToClose: 12,
        staleLeads: [],
        agentPerformance: [
          {
            agentId: 'ag-1',
            agentName: 'Nadia Kusuma',
            totalLeads: 4,
            completedSurveys: 1,
            closedCount: 1,
            closedDealValue: 4_000_000_000,
            closingRate: 25,
            avgFirstResponseMinutes: 315,
          },
        ],
        lostReasons: [],
        avgFirstResponseMinutes: 315,
        inventoryPricing: {
          avgDaysOnMarket: 55,
          stagnantCount: 1,
          overpricedCount: 1,
          stagnantOverpricedCount: 1,
          items: [
            {
              propertyId: 'p-stagnant',
              title: 'Kavling Lama PIK 1',
              slug: 'kavling-lama',
              area: 'PIK 1',
              clusterName: 'Long Beach',
              category: 'Kavling',
              price: 15_000_000_000,
              pricePerSqm: 33_333_333,
              basisLabel: 'LT',
              peerAvgPricePerSqm: 26_000_000,
              pricePerSqmDeltaPct: 28,
              isOverpriced: true,
              daysOnMarket: 68,
              leadCount: 0,
              surveyCount: 0,
              isStagnant: true,
              actionHref: '/admin/properti?edit=p-stagnant',
            },
          ],
        },
        surveyShowUp: {
          totalSurveys: 4,
          overallShowUpRatePct: 50,
          overallPostSurveyConversionPct: 50,
          slots: [
            {
              slot: '14:00 WIB',
              total: 2,
              completed: 0,
              cancelled: 2,
              active: 0,
              showUpRatePct: 0,
              cancelRatePct: 100,
              progressedToNegoOrClosed: 0,
              postSurveyConversionPct: null,
            },
          ],
        },
      },
    };

    const diagnostics = buildFullDiagnostics(metrics);
    expect(
      diagnostics.sales.improvements.some((i) => i.title.includes('Mandek > 45 Hari')),
    ).toBe(true);
    expect(
      diagnostics.sales.improvements.some((i) => i.title.includes('Target 4 Jam')),
    ).toBe(true);
    expect(
      diagnostics.sales.improvements.some((i) => i.title.includes('14:00 WIB')),
    ).toBe(true);
    expect(
      diagnostics.traffic.improvements.some((i) => i.title.includes('UTM Campaign / Medsos')),
    ).toBe(true);
    expect(
      diagnostics.customer.improvements.some((i) => i.title.includes('Rumah • PIK 2 • <= 3M')),
    ).toBe(true);
    expect(
      diagnostics.customer.improvements.some((i) => i.title.includes('Sering Kalah')),
    ).toBe(true);

    const payload = { ...metrics, diagnostics };
    const salesCsv = serializeAnalyticsCsv(payload, 'sales');
    expect(salesCsv.startsWith('\uFEFF')).toBe(true);
    expect(salesCsv).toContain('Umur Stok & Harga/m2');
    expect(salesCsv).toContain('Show-Up Survei');
    expect(salesCsv).toContain('SLA:');

    const trafficCsv = serializeAnalyticsCsv(payload, 'traffic');
    expect(trafficCsv).toContain('Campaign ROI');
    expect(trafficCsv).toContain('Jam Sibuk WIB');

    const custCsv = serializeAnalyticsCsv(payload, 'customer');
    expect(custCsv).toContain('Pencarian Kosong');
    expect(custCsv).toContain('Head-to-Head Compare');
  });
});
