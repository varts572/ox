import {
  computeAgentResponseSla,
  computeAttractionFactors,
  computeCampaignRoi,
  computeCompareIntelligence,
  computeInventoryPricingIntelligence,
  computePeakHoursWib,
  computeSurveyShowUpRate,
  computeZeroResultRadar,
  type AttractionFactorItem,
  type CampaignRoiItem,
  type CompareWinItem,
  type InventoryPricingIntelligence,
  type PeakHoursWibData,
  type SurveyShowUpData,
  type ZeroResultRadarData,
} from '@/lib/analytics-intelligence';
import { prisma } from '@/lib/prisma';
import { PROPERTY_CATEGORIES } from '@/lib/properties';
import {
  auditPropertiesSeo,
  type SeoAuditSummary,
} from '@/lib/seo-audit';

export const ANALYTICS_RANGES = ['7d', '30d', '90d', 'all'] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

export interface DailyTrendPoint {
  date: string;
  label: string;
  views: number;
  waClicks: number;
  leads: number;
}

export interface TrafficSourceItem {
  key: 'organic' | 'social' | 'direct' | 'referral';
  label: string;
  count: number;
  percent: number;
}

export interface UnitPerformanceItem {
  propertyId: string;
  title: string;
  slug: string;
  area: string;
  category: string;
  status: string;
  price: number;
  views: number;
  waClicks: number;
  favoritesCount: number;
  inquiryRate: number;
  highViewLowInquiry: boolean;
  actionHref: string;
}

export interface TrafficAnalyticsData {
  totalPageViews: number;
  totalPropertyViews: number;
  totalViews: number;
  uniqueVisitors: number;
  totalWaCsClicks: number;
  totalWaAdminClicks: number;
  totalLeadSubmits: number;
  overallInquiryRate: number;
  comparison: {
    viewsChangePercent: number | null;
    uniqueVisitorsChangePercent: number | null;
    waClicksChangePercent: number | null;
    leadsChangePercent: number | null;
  };
  dailyTrend: DailyTrendPoint[];
  devices: {
    mobile: number;
    desktop: number;
    mobilePercent: number;
    desktopPercent: number;
  };
  sources: TrafficSourceItem[];
  unitPerformance: UnitPerformanceItem[];
  campaignRoi?: CampaignRoiItem[];
  peakHoursWib?: PeakHoursWibData;
}

export interface CategoryInterestItem {
  category: string;
  demandCount: number;
  availableStock: number;
}

export interface SupplyDemandGapItem {
  bucketId: 'under_2b' | '2b_5b' | '5b_10b' | 'over_10b';
  label: string;
  demandCount: number;
  demandPercent: number;
  availableStock: number;
  gapStatus: 'Kekurangan Stok' | 'Seimbang' | 'Stok Berlebih';
}

export interface ChatAnalyticsSummary {
  totalMessages: number;
  uniqueSessions: number;
  escalatedCount: number;
  escalationRate: number;
  unansweredCount: number;
  topAreas: Array<{ label: string; count: number }>;
  topCategories: Array<{ label: string; count: number }>;
  sampleUnanswered: string[];
}

export interface CustomerAnalyticsData {
  areaInterest: {
    pik1: number;
    pik2: number;
    pik1Percent: number;
    pik2Percent: number;
  };
  categoryInterest: CategoryInterestItem[];
  supplyDemandGap: SupplyDemandGapItem[];
  chatSummary: ChatAnalyticsSummary;
  warmProspectsCount: number;
  promoOptInCount: number;
  totalCustomersCount: number;
  zeroResultRadar?: ZeroResultRadarData;
  compareIntelligence?: CompareWinItem[];
  attractionFactors?: AttractionFactorItem[];
}

export interface SalesFunnelStep {
  stage: string;
  count: number;
  conversionFromPrevPercent: number | null;
}

export interface StaleLeadItem {
  id: string;
  customerName: string;
  customerPhone: string;
  propertyTitle: string | null;
  agentName: string | null;
  hoursWaiting: number;
  createdAt: string;
}

export interface AgentPerformanceItem {
  agentId: string;
  agentName: string;
  totalLeads: number;
  completedSurveys: number;
  closedCount: number;
  closedDealValue: number;
  closingRate: number;
  avgFirstResponseMinutes?: number | null;
}

export interface LostReasonItem {
  reason: string;
  count: number;
  percent: number;
}

export interface SalesAnalyticsData {
  funnel: SalesFunnelStep[];
  biggestDropOff: {
    fromStage: string;
    toStage: string;
    dropPercent: number;
  } | null;
  activePipelineValue: number;
  closedDealValue: number;
  closedCount: number;
  lostCount: number;
  totalLeads: number;
  avgDaysToClose: number | null;
  staleLeads: StaleLeadItem[];
  agentPerformance: AgentPerformanceItem[];
  lostReasons: LostReasonItem[];
  avgFirstResponseMinutes?: number | null;
  inventoryPricing?: InventoryPricingIntelligence;
  surveyShowUp?: SurveyShowUpData;
}

export interface AnalyticsMetricsData {
  range: AnalyticsRange;
  generatedAt: string;
  traffic: TrafficAnalyticsData;
  customer: CustomerAnalyticsData;
  seo: SeoAuditSummary;
  sales: SalesAnalyticsData;
}

export function parseAnalyticsRange(raw: string | null | undefined): AnalyticsRange {
  if (raw === '7d' || raw === '30d' || raw === '90d' || raw === 'all') {
    return raw;
  }
  return '30d';
}

function rangeToDays(range: AnalyticsRange): number | null {
  switch (range) {
    case '7d':
      return 7;
    case '30d':
      return 30;
    case '90d':
      return 90;
    case 'all':
      return null;
  }
}

function calcChangePercent(current: number, previous: number): number | null {
  if (previous <= 0) {
    return current > 0 ? 100 : null;
  }
  return Math.round(((current - previous) / previous) * 100);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function formatYmdJakarta(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function formatShortLabel(ymd: string): string {
  const [, m, d] = ymd.split('-');
  return `${d}/${m}`;
}

function classifyTrafficSource(event: {
  referrer: string | null;
  utmSource: string | null;
  utmMedium: string | null;
}): 'organic' | 'social' | 'direct' | 'referral' {
  const utmSource = (event.utmSource ?? '').toLowerCase();
  const utmMedium = (event.utmMedium ?? '').toLowerCase();
  const ref = (event.referrer ?? '').toLowerCase();

  if (
    utmMedium === 'organic' ||
    utmSource.includes('google') ||
    utmSource.includes('bing') ||
    utmSource.includes('yahoo') ||
    ref.includes('google.') ||
    ref.includes('bing.com') ||
    ref.includes('duckduckgo.com') ||
    ref.includes('search.yahoo.')
  ) {
    return 'organic';
  }

  if (
    utmSource.length > 0 ||
    utmMedium.length > 0 ||
    ref.includes('instagram.') ||
    ref.includes('facebook.') ||
    ref.includes('fb.com') ||
    ref.includes('tiktok.') ||
    ref.includes('youtube.') ||
    ref.includes('wa.me') ||
    ref.includes('whatsapp.') ||
    ref.includes('t.co')
  ) {
    return 'social';
  }

  if (!ref || ref.includes('localhost') || ref.includes('oxanoble')) {
    return 'direct';
  }

  return 'referral';
}

type BudgetBucketId = SupplyDemandGapItem['bucketId'];

const BUDGET_BUCKETS: Array<{ id: BudgetBucketId; label: string }> = [
  { id: 'under_2b', label: '< Rp 2 Miliar' },
  { id: '2b_5b', label: 'Rp 2 – 5 Miliar' },
  { id: '5b_10b', label: 'Rp 5 – 10 Miliar' },
  { id: 'over_10b', label: '> Rp 10 Miliar' },
];

function priceToBudgetBucket(price: number): BudgetBucketId {
  if (price < 2_000_000_000) return 'under_2b';
  if (price <= 5_000_000_000) return '2b_5b';
  if (price <= 10_000_000_000) return '5b_10b';
  return 'over_10b';
}

function metadataToBudgetBucket(metadata: unknown): BudgetBucketId | null {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return null;
  }
  const m = metadata as Record<string, unknown>;
  const minPrice = typeof m.minPrice === 'number' ? m.minPrice : undefined;
  const maxPrice = typeof m.maxPrice === 'number' ? m.maxPrice : undefined;

  if (minPrice !== undefined && maxPrice !== undefined && maxPrice > 0) {
    return priceToBudgetBucket(Math.round((minPrice + maxPrice) / 2));
  }
  if (maxPrice !== undefined && maxPrice > 0) {
    return priceToBudgetBucket(maxPrice - 1);
  }
  if (minPrice !== undefined && minPrice > 0) {
    return priceToBudgetBucket(minPrice + 1);
  }

  if (typeof m.budgetPreset === 'string') {
    if (m.budgetPreset === 'under_3b') return 'under_2b';
    if (m.budgetPreset === '3b_7b') return '2b_5b';
    if (m.budgetPreset === '7b_12b') return '5b_10b';
    if (m.budgetPreset === 'over_12b') return 'over_10b';
  }
  return null;
}

const LEAD_STAGE_ORDER = [
  'New Lead',
  'Contacted',
  'Interested',
  'Survey Scheduled',
  'Negotiation',
  'Closed',
] as const;

export async function aggregateBusinessAnalytics(
  range: AnalyticsRange = '30d',
): Promise<AnalyticsMetricsData> {
  const now = new Date();
  const days = rangeToDays(range);
  const currentStart =
    days !== null ? new Date(now.getTime() - days * 24 * 60 * 60 * 1000) : null;
  const prevStart =
    days !== null && currentStart
      ? new Date(currentStart.getTime() - days * 24 * 60 * 60 * 1000)
      : null;

  const eventDateWhere = currentStart ? { createdAt: { gte: currentStart } } : {};
  const leadDateWhere = currentStart ? { createdAt: { gte: currentStart } } : {};
  const chatDateWhere = currentStart ? { createdAt: { gte: currentStart } } : {};

  const [
    properties,
    currentEvents,
    prevEvents,
    currentLeads,
    prevLeadCount,
    allStaleNewLeads,
    chatLogs,
    agents,
    customersWithActivity,
    completedSurveysByAgent,
    favorites,
    periodSurveys,
  ] = await Promise.all([
    prisma.property.findMany({
      include: {
        hotspots: {
          include: {
            hotspot: {
              select: { name: true, category: true },
            },
          },
        },
        _count: {
          select: {
            hotspots: true,
            favorites: true,
            leads: true,
            surveys: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.analyticsEvent.findMany({
      where: eventDateWhere,
      orderBy: { createdAt: 'asc' },
    }),
    prevStart && currentStart
      ? prisma.analyticsEvent.findMany({
          where: { createdAt: { gte: prevStart, lt: currentStart } },
          select: { eventType: true, visitorHash: true },
        })
      : Promise.resolve([]),
    prisma.lead.findMany({
      where: leadDateWhere,
      include: {
        property: {
          select: { id: true, title: true, price: true, area: true, category: true },
        },
        agent: {
          select: { id: true, name: true },
        },
        activities: {
          select: {
            type: true,
            actorId: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'asc' },
          take: 10,
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prevStart && currentStart
      ? prisma.lead.count({
          where: { createdAt: { gte: prevStart, lt: currentStart } },
        })
      : Promise.resolve(0),
    prisma.lead.findMany({
      where: {
        stage: 'New Lead',
        createdAt: { lt: new Date(now.getTime() - 24 * 60 * 60 * 1000) },
      },
      include: {
        property: { select: { title: true } },
        agent: { select: { name: true } },
      },
      orderBy: { createdAt: 'asc' },
      take: 25,
    }),
    prisma.chatLog.findMany({
      where: chatDateWhere,
      orderBy: { createdAt: 'desc' },
      take: 500,
    }),
    prisma.user.findMany({
      where: { role: 'agen' },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
    prisma.user.findMany({
      where: { role: 'customer' },
      select: {
        id: true,
        promoOptIn: true,
        _count: {
          select: {
            favorites: true,
            customerSurveys: true,
          },
        },
      },
    }),
    prisma.survey.groupBy({
      by: ['agentId'],
      where: {
        status: 'Selesai',
        agentId: { not: null },
        ...(currentStart ? { updatedAt: { gte: currentStart } } : {}),
      },
      _count: { _all: true },
    }),
    prisma.favorite.findMany({
      where: currentStart ? { createdAt: { gte: currentStart } } : {},
      include: {
        property: {
          select: { area: true, category: true, price: true },
        },
      },
    }),
    prisma.survey.findMany({
      where: currentStart ? { createdAt: { gte: currentStart } } : {},
      select: {
        id: true,
        propertyId: true,
        customerPhone: true,
        surveyTime: true,
        status: true,
      },
    }),
  ]);

  const propertyById = new Map(properties.map((p) => [p.id, p]));

  // =================================================================
  // 1. TRAFFIC & SUMBER KUNJUNGAN
  // =================================================================
  let totalPageViews = 0;
  let totalPropertyViews = 0;
  let totalWaCsClicks = 0;
  let totalWaAdminClicks = 0;
  let totalLeadSubmits = 0;
  const uniqueVisitorSet = new Set<string>();
  const deviceCounts = { mobile: 0, desktop: 0 };
  const sourceCounts = { organic: 0, social: 0, direct: 0, referral: 0 };
  const viewsByProperty = new Map<string, number>();
  const waClicksByProperty = new Map<string, number>();
  const dailyMap = new Map<string, { views: number; waClicks: number; leads: number }>();

  // Siapkan bucket tanggal kontinu untuk grafik Recharts (7d / 30d / 90d)
  if (days !== null) {
    for (let i = days - 1; i >= 0; i -= 1) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      dailyMap.set(formatYmdJakarta(d), { views: 0, waClicks: 0, leads: 0 });
    }
  }

  const ensureDay = (ymd: string) => {
    let bucket = dailyMap.get(ymd);
    if (!bucket) {
      bucket = { views: 0, waClicks: 0, leads: 0 };
      dailyMap.set(ymd, bucket);
    }
    return bucket;
  };

  for (const ev of currentEvents) {
    uniqueVisitorSet.add(ev.visitorHash);
    const ymd = formatYmdJakarta(ev.createdAt);
    const dayBucket = ensureDay(ymd);

    if (ev.eventType === 'page_view' || ev.eventType === 'property_view') {
      if (ev.deviceType === 'mobile') deviceCounts.mobile += 1;
      else deviceCounts.desktop += 1;
      sourceCounts[classifyTrafficSource(ev)] += 1;
      dayBucket.views += 1;
    }

    if (ev.eventType === 'page_view') {
      totalPageViews += 1;
    } else if (ev.eventType === 'property_view') {
      totalPropertyViews += 1;
      if (ev.propertyId) {
        viewsByProperty.set(
          ev.propertyId,
          (viewsByProperty.get(ev.propertyId) ?? 0) + 1,
        );
      }
    } else if (ev.eventType === 'wa_cs_click') {
      totalWaCsClicks += 1;
      dayBucket.waClicks += 1;
      if (ev.propertyId) {
        waClicksByProperty.set(
          ev.propertyId,
          (waClicksByProperty.get(ev.propertyId) ?? 0) + 1,
        );
      }
    } else if (ev.eventType === 'wa_admin_click') {
      totalWaAdminClicks += 1;
      dayBucket.waClicks += 1;
    } else if (ev.eventType === 'lead_submit') {
      totalLeadSubmits += 1;
    }
  }

  for (const lead of currentLeads) {
    const ymd = formatYmdJakarta(lead.createdAt);
    ensureDay(ymd).leads += 1;
  }

  const totalViews = totalPageViews + totalPropertyViews;
  const overallInquiryRate =
    totalPropertyViews > 0
      ? round1((totalWaCsClicks / totalPropertyViews) * 100)
      : 0;

  // Pembanding periode sebelumnya
  let prevViews = 0;
  let prevWaClicks = 0;
  const prevVisitors = new Set<string>();
  for (const ev of prevEvents) {
    prevVisitors.add(ev.visitorHash);
    if (ev.eventType === 'page_view' || ev.eventType === 'property_view') {
      prevViews += 1;
    } else if (ev.eventType === 'wa_cs_click' || ev.eventType === 'wa_admin_click') {
      prevWaClicks += 1;
    }
  }

  const comparison =
    days !== null
      ? {
          viewsChangePercent: calcChangePercent(totalViews, prevViews),
          uniqueVisitorsChangePercent: calcChangePercent(
            uniqueVisitorSet.size,
            prevVisitors.size,
          ),
          waClicksChangePercent: calcChangePercent(
            totalWaCsClicks + totalWaAdminClicks,
            prevWaClicks,
          ),
          leadsChangePercent: calcChangePercent(
            currentLeads.length,
            prevLeadCount,
          ),
        }
      : {
          viewsChangePercent: null,
          uniqueVisitorsChangePercent: null,
          waClicksChangePercent: null,
          leadsChangePercent: null,
        };

  const dailyTrend: DailyTrendPoint[] = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, val]) => ({
      date,
      label: formatShortLabel(date),
      views: val.views,
      waClicks: val.waClicks,
      leads: val.leads,
    }));

  const totalDeviceViews = deviceCounts.mobile + deviceCounts.desktop;
  const devices = {
    mobile: deviceCounts.mobile,
    desktop: deviceCounts.desktop,
    mobilePercent:
      totalDeviceViews > 0
        ? Math.round((deviceCounts.mobile / totalDeviceViews) * 100)
        : 0,
    desktopPercent:
      totalDeviceViews > 0
        ? Math.round((deviceCounts.desktop / totalDeviceViews) * 100)
        : 0,
  };

  const totalSourceViews =
    sourceCounts.organic +
    sourceCounts.social +
    sourceCounts.direct +
    sourceCounts.referral;

  const sources: TrafficSourceItem[] = [
    {
      key: 'organic',
      label: 'Organik (Google/Search)',
      count: sourceCounts.organic,
      percent:
        totalSourceViews > 0
          ? Math.round((sourceCounts.organic / totalSourceViews) * 100)
          : 0,
    },
    {
      key: 'social',
      label: 'Media Sosial / Kampanye (UTM)',
      count: sourceCounts.social,
      percent:
        totalSourceViews > 0
          ? Math.round((sourceCounts.social / totalSourceViews) * 100)
          : 0,
    },
    {
      key: 'direct',
      label: 'Langsung (Direct)',
      count: sourceCounts.direct,
      percent:
        totalSourceViews > 0
          ? Math.round((sourceCounts.direct / totalSourceViews) * 100)
          : 0,
    },
    {
      key: 'referral',
      label: 'Rujukan Lain (Referral)',
      count: sourceCounts.referral,
      percent:
        totalSourceViews > 0
          ? Math.round((sourceCounts.referral / totalSourceViews) * 100)
          : 0,
    },
  ];

  const unitPerformance: UnitPerformanceItem[] = properties
    .map((prop) => {
      const views = viewsByProperty.get(prop.id) ?? 0;
      const waClicks = waClicksByProperty.get(prop.id) ?? 0;
      const inquiryRate = views > 0 ? round1((waClicks / views) * 100) : 0;
      const highViewLowInquiry =
        views >= 15 && (waClicks <= 1 || inquiryRate < 2);
      return {
        propertyId: prop.id,
        title: prop.title,
        slug: prop.slug,
        area: prop.area,
        category: prop.category,
        status: prop.status,
        price: Number(prop.price),
        views,
        waClicks,
        favoritesCount: prop._count.favorites,
        inquiryRate,
        highViewLowInquiry,
        actionHref: `/admin/properti?edit=${prop.id}`,
      };
    })
    .sort((a, b) => b.views - a.views || b.waClicks - a.waClicks);

  // =================================================================
  // 2. CUSTOMER & PERMINTAAN PASAR
  // =================================================================
  let pik1Demand = 0;
  let pik2Demand = 0;
  const catDemand = new Map<string, number>();
  const catStock = new Map<string, number>();
  const budgetDemand = new Map<BudgetBucketId, number>(
    BUDGET_BUCKETS.map((b) => [b.id, 0]),
  );
  const budgetStock = new Map<BudgetBucketId, number>(
    BUDGET_BUCKETS.map((b) => [b.id, 0]),
  );

  for (const cat of PROPERTY_CATEGORIES) {
    catDemand.set(cat, 0);
    catStock.set(cat, 0);
  }

  for (const prop of properties) {
    if (prop.status === 'Tersedia') {
      catStock.set(prop.category, (catStock.get(prop.category) ?? 0) + 1);
      const b = priceToBudgetBucket(Number(prop.price));
      budgetStock.set(b, (budgetStock.get(b) ?? 0) + 1);
    }
  }

  const recordArea = (area: unknown) => {
    if (area === 'PIK 1') pik1Demand += 1;
    else if (area === 'PIK 2') pik2Demand += 1;
  };

  const recordCategory = (category: unknown) => {
    if (typeof category === 'string' && catDemand.has(category)) {
      catDemand.set(category, (catDemand.get(category) ?? 0) + 1);
    }
  };

  for (const ev of currentEvents) {
    if (ev.eventType === 'property_view' && ev.propertyId) {
      const prop = propertyById.get(ev.propertyId);
      if (prop) {
        recordArea(prop.area);
        recordCategory(prop.category);
        const b = priceToBudgetBucket(Number(prop.price));
        budgetDemand.set(b, (budgetDemand.get(b) ?? 0) + 1);
      }
    } else if (
      ev.eventType === 'search_query' ||
      ev.eventType === 'smart_finder_run'
    ) {
      const meta =
        ev.metadata && typeof ev.metadata === 'object' && !Array.isArray(ev.metadata)
          ? (ev.metadata as Record<string, unknown>)
          : null;
      if (meta) {
        recordArea(meta.area);
        recordCategory(meta.category);
        const b = metadataToBudgetBucket(meta);
        if (b) {
          budgetDemand.set(b, (budgetDemand.get(b) ?? 0) + 1);
        }
      }
    }
  }

  for (const fav of favorites) {
    recordArea(fav.property.area);
    recordCategory(fav.property.category);
    const b = priceToBudgetBucket(Number(fav.property.price));
    budgetDemand.set(b, (budgetDemand.get(b) ?? 0) + 1);
  }

  const totalAreaDemand = pik1Demand + pik2Demand;
  const areaInterest = {
    pik1: pik1Demand,
    pik2: pik2Demand,
    pik1Percent:
      totalAreaDemand > 0 ? Math.round((pik1Demand / totalAreaDemand) * 100) : 0,
    pik2Percent:
      totalAreaDemand > 0 ? Math.round((pik2Demand / totalAreaDemand) * 100) : 0,
  };

  const categoryInterest: CategoryInterestItem[] = PROPERTY_CATEGORIES.map(
    (category) => ({
      category,
      demandCount: catDemand.get(category) ?? 0,
      availableStock: catStock.get(category) ?? 0,
    }),
  );

  const totalBudgetDemand = Array.from(budgetDemand.values()).reduce(
    (sum, n) => sum + n,
    0,
  );
  const totalAvailableStock = Array.from(budgetStock.values()).reduce(
    (sum, n) => sum + n,
    0,
  );

  const supplyDemandGap: SupplyDemandGapItem[] = BUDGET_BUCKETS.map((b) => {
    const demandCount = budgetDemand.get(b.id) ?? 0;
    const availableStock = budgetStock.get(b.id) ?? 0;
    const demandPercent =
      totalBudgetDemand > 0
        ? Math.round((demandCount / totalBudgetDemand) * 100)
        : 0;
    const stockPercent =
      totalAvailableStock > 0
        ? Math.round((availableStock / totalAvailableStock) * 100)
        : 0;

    let gapStatus: SupplyDemandGapItem['gapStatus'] = 'Seimbang';
    if (
      demandCount >= 3 &&
      (availableStock === 0 || (demandPercent >= 25 && stockPercent < demandPercent - 12))
    ) {
      gapStatus = 'Kekurangan Stok';
    } else if (availableStock >= 3 && demandPercent < Math.max(10, stockPercent - 15)) {
      gapStatus = 'Stok Berlebih';
    }

    return {
      bucketId: b.id,
      label: b.label,
      demandCount,
      demandPercent,
      availableStock,
      gapStatus,
    };
  });

  // Ringkasan ChatLog
  const chatSessions = new Set<string>();
  const chatAreaCounts = new Map<string, number>();
  const chatCatCounts = new Map<string, number>();
  let escalatedCount = 0;
  let unansweredCount = 0;
  const sampleUnanswered: string[] = [];

  for (const log of chatLogs) {
    chatSessions.add(log.sessionKey);
    if (log.escalatedToWa) escalatedCount += 1;
    if (log.recommendedCount === 0) {
      unansweredCount += 1;
      if (sampleUnanswered.length < 5) {
        sampleUnanswered.push(log.userMessage);
      }
    }
    if (log.detectedArea) {
      chatAreaCounts.set(
        log.detectedArea,
        (chatAreaCounts.get(log.detectedArea) ?? 0) + 1,
      );
    }
    if (log.detectedCategory) {
      chatCatCounts.set(
        log.detectedCategory,
        (chatCatCounts.get(log.detectedCategory) ?? 0) + 1,
      );
    }
  }

  const chatSummary: ChatAnalyticsSummary = {
    totalMessages: chatLogs.length,
    uniqueSessions: chatSessions.size,
    escalatedCount,
    escalationRate:
      chatLogs.length > 0
        ? Math.round((escalatedCount / chatLogs.length) * 100)
        : 0,
    unansweredCount,
    topAreas: Array.from(chatAreaCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count),
    topCategories: Array.from(chatCatCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4),
    sampleUnanswered,
  };

  let warmProspectsCount = 0;
  let promoOptInCount = 0;
  for (const cust of customersWithActivity) {
    if (cust.promoOptIn) promoOptInCount += 1;
    if (cust._count.favorites >= 2 && cust._count.customerSurveys === 0) {
      warmProspectsCount += 1;
    }
  }

  // =================================================================
  // 3. AUDIT SEO
  // =================================================================
  const organicPercent = sources.find((s) => s.key === 'organic')?.percent ?? 0;
  const seo = auditPropertiesSeo(
    properties.map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      area: p.area,
      clusterName: p.clusterName,
      category: p.category,
      status: p.status,
      description: p.description,
      metaTitle: p.metaTitle,
      metaDescription: p.metaDescription,
      imagesCount: Array.isArray(p.images) ? p.images.length : 0,
      facilitiesCount: Array.isArray(p.facilities) ? p.facilities.length : 0,
      hotspotsCount: p._count.hotspots,
      propertyViews: viewsByProperty.get(p.id) ?? 0,
    })),
    {
      siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
      organicTrafficPercent: organicPercent,
      totalTrafficEvents: totalSourceViews,
      hasSitemapRoute: true,
      hasRobotsRoute: true,
      hasDynamicOpenGraph: true,
    },
  );

  // =================================================================
  // 4. PENJUALAN & CRM
  // =================================================================
  // Hitung funnel kumulatif: setiap lead yang mencapai tahap lebih lanjut telah melewati tahap sebelumnya
  const stageIndex = new Map<string, number>(
    LEAD_STAGE_ORDER.map((st, idx) => [st, idx]),
  );

  const funnelCounts = new Map<string, number>();
  for (const st of LEAD_STAGE_ORDER) funnelCounts.set(st, 0);

  let activePipelineBigInt = BigInt(0);
  let closedDealBigInt = BigInt(0);
  let closedCount = 0;
  let lostCount = 0;
  const daysToCloseList: number[] = [];
  const lostReasonMap = new Map<string, number>();

  for (const lead of currentLeads) {
    const idx = stageIndex.get(lead.stage);
    if (idx !== undefined) {
      for (let i = 0; i <= idx; i += 1) {
        const st = LEAD_STAGE_ORDER[i];
        funnelCounts.set(st, (funnelCounts.get(st) ?? 0) + 1);
      }
    } else if (lead.stage === 'Lost') {
      // Lost tetap dihitung sebagai prospek yang pernah masuk New Lead
      funnelCounts.set('New Lead', (funnelCounts.get('New Lead') ?? 0) + 1);
      lostCount += 1;
      const reason = lead.lostReason?.trim() || 'Belum dicatat';
      lostReasonMap.set(reason, (lostReasonMap.get(reason) ?? 0) + 1);
    }

    const estValue = lead.dealValue ?? lead.property?.price ?? BigInt(0);

    if (lead.stage === 'Survey Scheduled' || lead.stage === 'Negotiation') {
      activePipelineBigInt += estValue;
    } else if (lead.stage === 'Closed') {
      closedCount += 1;
      closedDealBigInt += estValue;
      const endTs = Math.max(
        lead.stageUpdatedAt.getTime(),
        lead.updatedAt.getTime(),
      );
      const diffDays = Math.max(
        1,
        Math.round((endTs - lead.createdAt.getTime()) / (24 * 60 * 60 * 1000)),
      );
      daysToCloseList.push(diffDays);
    }
  }

  const rawFunnel: Array<{ stage: string; count: number }> = [
    { stage: 'Pengunjung Unit', count: totalPropertyViews },
    ...LEAD_STAGE_ORDER.map((st) => ({
      stage: st,
      count: funnelCounts.get(st) ?? 0,
    })),
  ];

  let biggestDropOff: SalesAnalyticsData['biggestDropOff'] = null;
  const funnel: SalesFunnelStep[] = rawFunnel.map((step, i) => {
    if (i === 0) {
      return { stage: step.stage, count: step.count, conversionFromPrevPercent: null };
    }
    const prev = rawFunnel[i - 1];
    const conv =
      prev.count > 0 ? round1((step.count / prev.count) * 100) : 0;

    // Cari titik penurunan terbesar di tahap CRM (mulai dari New Lead ke tahap berikutnya)
    if (i >= 2 && prev.count >= 2) {
      const drop = round1(Math.max(0, 100 - conv));
      if (!biggestDropOff || drop > biggestDropOff.dropPercent) {
        biggestDropOff = {
          fromStage: prev.stage,
          toStage: step.stage,
          dropPercent: drop,
        };
      }
    }

    return {
      stage: step.stage,
      count: step.count,
      conversionFromPrevPercent: prev.count > 0 ? conv : null,
    };
  });

  const avgDaysToClose =
    daysToCloseList.length > 0
      ? round1(
          daysToCloseList.reduce((sum, d) => sum + d, 0) /
            daysToCloseList.length,
        )
      : null;

  const staleLeads: StaleLeadItem[] = allStaleNewLeads.map((lead) => ({
    id: lead.id,
    customerName: lead.customerName,
    customerPhone: lead.customerPhone,
    propertyTitle: lead.property?.title ?? null,
    agentName: lead.agent?.name ?? null,
    hoursWaiting: Math.max(
      24,
      Math.floor((now.getTime() - lead.createdAt.getTime()) / (60 * 60 * 1000)),
    ),
    createdAt: lead.createdAt.toISOString(),
  }));

  const completedSurveysMap = new Map<string, number>();
  for (const row of completedSurveysByAgent) {
    if (row.agentId) {
      completedSurveysMap.set(row.agentId, row._count._all);
    }
  }

  // =================================================================
  // 5. FASE 9D — 6 MODUL ANALISA BISNIS LANJUTAN
  // =================================================================
  const agentSla = computeAgentResponseSla(currentLeads);

  const agentPerformance: AgentPerformanceItem[] = agents
    .map((ag) => {
      const agLeads = currentLeads.filter((l) => l.agentId === ag.id);
      let agClosedCount = 0;
      let agClosedBigInt = BigInt(0);
      for (const l of agLeads) {
        if (l.stage === 'Closed') {
          agClosedCount += 1;
          agClosedBigInt += l.dealValue ?? l.property?.price ?? BigInt(0);
        }
      }
      const totalLeads = agLeads.length;
      const closingRate =
        totalLeads > 0 ? round1((agClosedCount / totalLeads) * 100) : 0;

      return {
        agentId: ag.id,
        agentName: ag.name,
        totalLeads,
        completedSurveys: completedSurveysMap.get(ag.id) ?? 0,
        closedCount: agClosedCount,
        closedDealValue: Number(agClosedBigInt),
        closingRate,
        avgFirstResponseMinutes: agentSla.byAgentId[ag.id] ?? null,
      };
    })
    .sort((a, b) => b.closedDealValue - a.closedDealValue || b.totalLeads - a.totalLeads);

  const lostReasons: LostReasonItem[] = Array.from(lostReasonMap.entries())
    .map(([reason, count]) => ({
      reason,
      count,
      percent: lostCount > 0 ? Math.round((count / lostCount) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const inventoryPricing = computeInventoryPricingIntelligence(
    properties.map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      area: p.area,
      clusterName: p.clusterName,
      category: p.category,
      status: p.status,
      price: Number(p.price),
      landArea: p.landArea,
      buildingArea: p.buildingArea,
      createdAt: p.createdAt,
      leadCount: p._count.leads,
      surveyCount: p._count.surveys,
    })),
    now,
  );

  const zeroResultRadar = computeZeroResultRadar(currentEvents, chatLogs);

  const campaignRoi = computeCampaignRoi(
    currentEvents,
    currentLeads.map((l) => ({
      customerPhone: l.customerPhone,
      propertyId: l.propertyId,
      stage: l.stage,
      utmSource: l.utmSource,
      dealValue: l.dealValue !== null ? Number(l.dealValue) : null,
      propertyPrice: l.property ? Number(l.property.price) : null,
    })),
    periodSurveys,
  );

  const peakHoursWib = computePeakHoursWib(currentEvents);

  const surveyShowUp = computeSurveyShowUpRate(
    periodSurveys,
    currentLeads.map((l) => ({
      customerPhone: l.customerPhone,
      propertyId: l.propertyId,
      stage: l.stage,
    })),
  );

  const surveysByProperty = new Map<string, number>();
  for (const sv of periodSurveys) {
    surveysByProperty.set(
      sv.propertyId,
      (surveysByProperty.get(sv.propertyId) ?? 0) + 1,
    );
  }

  const compareEvents = currentEvents.filter(
    (ev) => ev.eventType === 'compare_run',
  );
  const compareIntelligence = computeCompareIntelligence(
    compareEvents,
    waClicksByProperty,
    surveysByProperty,
    properties.map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      area: p.area,
      category: p.category,
      price: Number(p.price),
      landArea: p.landArea,
      buildingArea: p.buildingArea,
    })),
  );

  const attractionFactors = computeAttractionFactors(
    properties.map((p) => ({
      id: p.id,
      facilities: Array.isArray(p.facilities)
        ? p.facilities.filter((f): f is string => typeof f === 'string')
        : [],
      hotspots: p.hotspots.map((rel) => ({
        name: rel.hotspot.name,
        category: rel.hotspot.category,
      })),
    })),
    viewsByProperty,
    waClicksByProperty,
  );

  return {
    range,
    generatedAt: now.toISOString(),
    traffic: {
      totalPageViews,
      totalPropertyViews,
      totalViews,
      uniqueVisitors: uniqueVisitorSet.size,
      totalWaCsClicks,
      totalWaAdminClicks,
      totalLeadSubmits,
      overallInquiryRate,
      comparison,
      dailyTrend,
      devices,
      sources,
      unitPerformance,
      campaignRoi,
      peakHoursWib,
    },
    customer: {
      areaInterest,
      categoryInterest,
      supplyDemandGap,
      chatSummary,
      warmProspectsCount,
      promoOptInCount,
      totalCustomersCount: customersWithActivity.length,
      zeroResultRadar,
      compareIntelligence,
      attractionFactors,
    },
    seo,
    sales: {
      funnel,
      biggestDropOff,
      activePipelineValue: Number(activePipelineBigInt),
      closedDealValue: Number(closedDealBigInt),
      closedCount,
      lostCount,
      totalLeads: currentLeads.length,
      avgDaysToClose,
      staleLeads,
      agentPerformance,
      lostReasons,
      avgFirstResponseMinutes: agentSla.companyAvgResponseMinutes,
      inventoryPricing,
      surveyShowUp,
    },
  };
}
