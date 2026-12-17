import { computePricePerSqm } from '@/lib/compare-engine';
import type { CatalogProperty } from '@/lib/properties';
import { SURVEY_TIME_SLOTS } from '@/lib/validators';

export type TrafficChannelKey = 'organic' | 'social' | 'direct' | 'referral';

export interface InventoryPricingItem {
  propertyId: string;
  title: string;
  slug: string;
  area: string;
  clusterName: string;
  category: string;
  price: number;
  pricePerSqm: number;
  basisLabel: 'LT' | 'LB';
  peerAvgPricePerSqm: number;
  pricePerSqmDeltaPct: number;
  isOverpriced: boolean;
  daysOnMarket: number;
  leadCount: number;
  surveyCount: number;
  isStagnant: boolean;
  actionHref: string;
}

export interface InventoryPricingIntelligence {
  avgDaysOnMarket: number;
  stagnantCount: number;
  overpricedCount: number;
  stagnantOverpricedCount: number;
  items: InventoryPricingItem[];
}

export interface ZeroResultDemandItem {
  key: string;
  label: string;
  frequency: number;
  sources: Array<'Pencarian Katalog' | 'Smart Finder' | 'Chatbot AI'>;
  examples: string[];
}

export interface ZeroResultRadarData {
  totalZeroResultEvents: number;
  totalZeroResultChats: number;
  items: ZeroResultDemandItem[];
}

export interface CampaignRoiItem {
  channelKey: TrafficChannelKey;
  label: string;
  views: number;
  leads: number;
  surveys: number;
  closedCount: number;
  closedValue: number;
  leadToCloseRate: number;
  isVanityTraffic: boolean;
}

export const WIB_DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'] as const;
export type WibDayLabel = (typeof WIB_DAYS)[number];

export const WIB_TIME_BLOCKS = [
  { id: 'morning', label: 'Pagi (06–11)' },
  { id: 'midday', label: 'Siang (11–15)' },
  { id: 'afternoon', label: 'Sore (15–18)' },
  { id: 'evening', label: 'Malam (18–23)' },
] as const;
export type WibTimeBlockId = (typeof WIB_TIME_BLOCKS)[number]['id'];

export interface PeakHourCell {
  day: WibDayLabel;
  blockId: WibTimeBlockId;
  blockLabel: string;
  views: number;
  waClicks: number;
  total: number;
}

export interface PeakHoursWibData {
  cells: PeakHourCell[];
  peakActivity: {
    day: WibDayLabel;
    blockLabel: string;
    total: number;
    views: number;
    waClicks: number;
  } | null;
  peakWa: {
    day: WibDayLabel;
    blockLabel: string;
    waClicks: number;
  } | null;
}

export interface SurveySlotShowUpItem {
  slot: string;
  total: number;
  completed: number;
  cancelled: number;
  active: number;
  showUpRatePct: number | null;
  cancelRatePct: number;
  progressedToNegoOrClosed: number;
  postSurveyConversionPct: number | null;
}

export interface SurveyShowUpData {
  totalSurveys: number;
  overallShowUpRatePct: number | null;
  overallPostSurveyConversionPct: number | null;
  slots: SurveySlotShowUpItem[];
}

export interface CompareWinItem {
  propertyId: string;
  title: string;
  slug: string;
  area: string;
  category: string;
  price: number;
  pricePerSqm: number;
  appearances: number;
  waClicks: number;
  surveys: number;
  winRatePct: number;
  vsOpponentsPriceDeltaPct: number | null;
  frequentlyLoses: boolean;
  actionHref: string;
}

export interface AttractionFactorItem {
  type: 'hotspot' | 'facility';
  label: string;
  category: string;
  avgInquiryRate: number;
  totalViews: number;
  unitCount: number;
}

export interface AgentSlaResult {
  companyAvgResponseMinutes: number | null;
  byAgentId: Record<string, number | null>;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function classifyChannelFromUtm(
  utmSource: string | null | undefined,
  utmMedium?: string | null,
  referrer?: string | null,
): TrafficChannelKey {
  const src = (utmSource ?? '').trim().toLowerCase();
  const med = (utmMedium ?? '').trim().toLowerCase();
  const ref = (referrer ?? '').trim().toLowerCase();

  if (
    med === 'organic' ||
    src.includes('google') ||
    src.includes('bing') ||
    src.includes('yahoo') ||
    src === 'search' ||
    ref.includes('google.') ||
    ref.includes('bing.com') ||
    ref.includes('duckduckgo.com') ||
    ref.includes('search.yahoo.')
  ) {
    return 'organic';
  }

  if (
    src.length > 0 ||
    med.length > 0 ||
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

export function formatSlaDuration(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes)) return '—';
  if (minutes < 60) return `${Math.round(minutes)} mnt`;
  const hours = round1(minutes / 60);
  return `${hours.toLocaleString('id-ID')} jam`;
}

// =====================================================================
// MODUL 1: Umur Stok & Harga/m² Kompetitif (Days on Market & Pricing)
// =====================================================================
export function computeInventoryPricingIntelligence(
  properties: Array<{
    id: string;
    title: string;
    slug: string;
    area: string;
    clusterName: string;
    category: string;
    status: string;
    price: number;
    landArea: number;
    buildingArea: number | null;
    createdAt: Date;
    leadCount: number;
    surveyCount: number;
  }>,
  now: Date = new Date(),
): InventoryPricingIntelligence {
  const available = properties.filter((p) => p.status === 'Tersedia');
  if (available.length === 0) {
    return {
      avgDaysOnMarket: 0,
      stagnantCount: 0,
      overpricedCount: 0,
      stagnantOverpricedCount: 0,
      items: [],
    };
  }

  const withMetrics = available.map((p) => {
    const { pricePerSqm, basisLabel } = computePricePerSqm({
      category: p.category,
      price: p.price,
      landArea: p.landArea,
      buildingArea: p.buildingArea,
    } as CatalogProperty);
    const daysOnMarket = Math.max(
      0,
      Math.floor((now.getTime() - p.createdAt.getTime()) / (24 * 60 * 60 * 1000)),
    );
    return { ...p, pricePerSqm, basisLabel, daysOnMarket };
  });

  const peerSumsAreaCat = new Map<string, { sum: number; count: number }>();
  const peerSumsCat = new Map<string, { sum: number; count: number }>();

  for (const item of withMetrics) {
    const areaCatKey = `${item.area}::${item.category}`;
    const ac = peerSumsAreaCat.get(areaCatKey) ?? { sum: 0, count: 0 };
    ac.sum += item.pricePerSqm;
    ac.count += 1;
    peerSumsAreaCat.set(areaCatKey, ac);

    const cat = peerSumsCat.get(item.category) ?? { sum: 0, count: 0 };
    cat.sum += item.pricePerSqm;
    cat.count += 1;
    peerSumsCat.set(item.category, cat);
  }

  const items: InventoryPricingItem[] = withMetrics
    .map((item) => {
      const areaCatGroup = peerSumsAreaCat.get(`${item.area}::${item.category}`);
      const catGroup = peerSumsCat.get(item.category);

      let peerAvg = item.pricePerSqm;
      if (areaCatGroup && areaCatGroup.count >= 2) {
        peerAvg = Math.round(areaCatGroup.sum / areaCatGroup.count);
      } else if (catGroup && catGroup.count >= 2) {
        peerAvg = Math.round(catGroup.sum / catGroup.count);
      }

      const deltaPct =
        peerAvg > 0
          ? Math.round(((item.pricePerSqm - peerAvg) / peerAvg) * 100)
          : 0;
      const isOverpriced = deltaPct > 15;
      const isStagnant =
        item.daysOnMarket >= 45 &&
        (item.surveyCount === 0 || item.leadCount <= 1);

      return {
        propertyId: item.id,
        title: item.title,
        slug: item.slug,
        area: item.area,
        clusterName: item.clusterName,
        category: item.category,
        price: item.price,
        pricePerSqm: item.pricePerSqm,
        basisLabel: item.basisLabel,
        peerAvgPricePerSqm: peerAvg,
        pricePerSqmDeltaPct: deltaPct,
        isOverpriced,
        daysOnMarket: item.daysOnMarket,
        leadCount: item.leadCount,
        surveyCount: item.surveyCount,
        isStagnant,
        actionHref: `/admin/properti?edit=${item.id}`,
      };
    })
    .sort((a, b) => {
      if (a.isStagnant !== b.isStagnant) return a.isStagnant ? -1 : 1;
      if (a.isOverpriced !== b.isOverpriced) return a.isOverpriced ? -1 : 1;
      return b.daysOnMarket - a.daysOnMarket;
    });

  const avgDaysOnMarket = Math.round(
    items.reduce((sum, i) => sum + i.daysOnMarket, 0) / items.length,
  );
  const stagnantCount = items.filter((i) => i.isStagnant).length;
  const overpricedCount = items.filter((i) => i.isOverpriced).length;
  const stagnantOverpricedCount = items.filter(
    (i) => i.isStagnant && i.isOverpriced,
  ).length;

  return {
    avgDaysOnMarket,
    stagnantCount,
    overpricedCount,
    stagnantOverpricedCount,
    items,
  };
}

// =====================================================================
// MODUL 2: Radar Pencarian Kosong (Zero-Result & Unmet Demand Radar)
// =====================================================================
export function computeZeroResultRadar(
  events: Array<{ eventType: string; metadata: unknown }>,
  chatLogs: Array<{
    userMessage: string;
    detectedArea: string | null;
    detectedCategory: string | null;
    recommendedCount: number;
  }>,
): ZeroResultRadarData {
  let totalZeroResultEvents = 0;
  let totalZeroResultChats = 0;

  const grouped = new Map<
    string,
    {
      label: string;
      frequency: number;
      sources: Set<'Pencarian Katalog' | 'Smart Finder' | 'Chatbot AI'>;
      examples: Set<string>;
    }
  >();

  const addEntry = (
    key: string,
    label: string,
    source: 'Pencarian Katalog' | 'Smart Finder' | 'Chatbot AI',
    example: string,
  ) => {
    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, {
        label,
        frequency: 1,
        sources: new Set([source]),
        examples: new Set(example ? [example] : []),
      });
    } else {
      existing.frequency += 1;
      existing.sources.add(source);
      if (example && existing.examples.size < 3) {
        existing.examples.add(example);
      }
    }
  };

  for (const ev of events) {
    if (
      ev.eventType !== 'search_query' &&
      ev.eventType !== 'smart_finder_run'
    ) {
      continue;
    }
    const meta =
      ev.metadata && typeof ev.metadata === 'object' && !Array.isArray(ev.metadata)
        ? (ev.metadata as Record<string, unknown>)
        : null;
    if (!meta || meta.resultsCount !== 0) continue;

    totalZeroResultEvents += 1;
    const area =
      typeof meta.area === 'string' && meta.area && meta.area !== 'all'
        ? meta.area
        : null;
    const category =
      typeof meta.category === 'string' &&
      meta.category &&
      meta.category !== 'all'
        ? meta.category
        : null;
    const q = typeof meta.q === 'string' && meta.q.trim() ? meta.q.trim() : null;
    const maxPrice =
      typeof meta.maxPrice === 'number' && meta.maxPrice > 0
        ? meta.maxPrice
        : null;

    const budgetTag = maxPrice
      ? maxPrice <= 3_000_000_000
        ? '<= 3M'
        : maxPrice <= 5_000_000_000
          ? '<= 5M'
          : `<= ${Math.round(maxPrice / 1_000_000_000)}M`
      : null;

    const parts = [category, area, budgetTag].filter(Boolean);
    const label =
      parts.length > 0
        ? parts.join(' • ')
        : q
          ? `Pencarian "${q}"`
          : 'Filter Kriteria Khusus';
    const key = label.toLowerCase();
    const example = q
      ? `"${q}"${area ? ` (${area})` : ''}`
      : [category, area, budgetTag].filter(Boolean).join(' ') || label;

    addEntry(
      key,
      label,
      ev.eventType === 'smart_finder_run'
        ? 'Smart Finder'
        : 'Pencarian Katalog',
      example,
    );
  }

  for (const log of chatLogs) {
    if (log.recommendedCount !== 0) continue;
    totalZeroResultChats += 1;
    const parts = [log.detectedCategory, log.detectedArea].filter(Boolean);
    const label =
      parts.length > 0
        ? `${parts.join(' • ')} (Chatbot)`
        : 'Pertanyaan Off-Market / Khusus';
    const key = (parts.length > 0 ? parts.join(' • ') : label).toLowerCase();
    addEntry(key, parts.length > 0 ? parts.join(' • ') : label, 'Chatbot AI', log.userMessage.slice(0, 90));
  }

  const items: ZeroResultDemandItem[] = Array.from(grouped.entries())
    .map(([key, val]) => ({
      key,
      label: val.label,
      frequency: val.frequency,
      sources: Array.from(val.sources),
      examples: Array.from(val.examples),
    }))
    .sort((a, b) => b.frequency - a.frequency || a.label.localeCompare(b.label))
    .slice(0, 8);

  return {
    totalZeroResultEvents,
    totalZeroResultChats,
    items,
  };
}

// =====================================================================
// MODUL 3: Atribusi Sumber Traffic -> Lead -> Survei -> Closing (Campaign ROI)
// =====================================================================
const CHANNEL_LABELS: Record<TrafficChannelKey, string> = {
  organic: 'Google Organik',
  social: 'UTM Campaign / Medsos',
  direct: 'Direct',
  referral: 'Referral',
};

const CHANNEL_ORDER: readonly TrafficChannelKey[] = [
  'organic',
  'social',
  'direct',
  'referral',
];

export function computeCampaignRoi(
  events: Array<{
    eventType: string;
    referrer: string | null;
    utmSource: string | null;
    utmMedium: string | null;
  }>,
  leads: Array<{
    customerPhone: string;
    propertyId: string | null;
    stage: string;
    utmSource: string | null;
    dealValue: number | null;
    propertyPrice: number | null;
  }>,
  surveys: Array<{
    customerPhone: string;
    propertyId: string;
  }>,
): CampaignRoiItem[] {
  const buckets = new Map<
    TrafficChannelKey,
    {
      views: number;
      leads: number;
      surveys: number;
      closedCount: number;
      closedValue: number;
    }
  >(
    CHANNEL_ORDER.map((k) => [
      k,
      { views: 0, leads: 0, surveys: 0, closedCount: 0, closedValue: 0 },
    ]),
  );

  for (const ev of events) {
    if (ev.eventType !== 'page_view' && ev.eventType !== 'property_view') {
      continue;
    }
    const ch = classifyChannelFromUtm(ev.utmSource, ev.utmMedium, ev.referrer);
    buckets.get(ch)!.views += 1;
  }

  const leadChannelLookup = new Map<string, TrafficChannelKey>();
  for (const lead of leads) {
    const ch = classifyChannelFromUtm(lead.utmSource, null, null);
    const b = buckets.get(ch)!;
    b.leads += 1;
    if (lead.stage === 'Closed') {
      b.closedCount += 1;
      b.closedValue += lead.dealValue ?? lead.propertyPrice ?? 0;
    }
    if (lead.propertyId) {
      leadChannelLookup.set(`${lead.customerPhone}::${lead.propertyId}`, ch);
    }
    if (!leadChannelLookup.has(lead.customerPhone)) {
      leadChannelLookup.set(lead.customerPhone, ch);
    }
  }

  for (const sv of surveys) {
    const ch =
      leadChannelLookup.get(`${sv.customerPhone}::${sv.propertyId}`) ??
      leadChannelLookup.get(sv.customerPhone) ??
      'direct';
    buckets.get(ch)!.surveys += 1;
  }

  return CHANNEL_ORDER.map((channelKey) => {
    const b = buckets.get(channelKey)!;
    const leadToCloseRate =
      b.leads > 0 ? round1((b.closedCount / b.leads) * 100) : 0;
    const isVanityTraffic = b.views >= 25 && b.closedCount === 0;

    return {
      channelKey,
      label: CHANNEL_LABELS[channelKey],
      views: b.views,
      leads: b.leads,
      surveys: b.surveys,
      closedCount: b.closedCount,
      closedValue: b.closedValue,
      leadToCloseRate,
      isVanityTraffic,
    };
  });
}

// =====================================================================
// MODUL 4: Pola Jam Sibuk (WIB) & Rasio Kehadiran Survei (Show-Up Rate)
// =====================================================================
const EN_WEEKDAY_TO_ID: Record<string, WibDayLabel> = {
  Mon: 'Sen',
  Tue: 'Sel',
  Wed: 'Rab',
  Thu: 'Kam',
  Fri: 'Jum',
  Sat: 'Sab',
  Sun: 'Min',
};

function getWibDayAndBlock(date: Date): {
  day: WibDayLabel;
  blockId: WibTimeBlockId;
} {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const weekdayPart = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  const hourPart = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');

  const day = EN_WEEKDAY_TO_ID[weekdayPart] ?? 'Sen';
  let blockId: WibTimeBlockId = 'evening';
  if (hourPart >= 6 && hourPart < 11) blockId = 'morning';
  else if (hourPart >= 11 && hourPart < 15) blockId = 'midday';
  else if (hourPart >= 15 && hourPart < 18) blockId = 'afternoon';
  else blockId = 'evening';

  return { day, blockId };
}

export function computePeakHoursWib(
  events: Array<{ eventType: string; createdAt: Date }>,
): PeakHoursWibData {
  const cellMap = new Map<string, PeakHourCell>();
  for (const day of WIB_DAYS) {
    for (const block of WIB_TIME_BLOCKS) {
      cellMap.set(`${day}::${block.id}`, {
        day,
        blockId: block.id,
        blockLabel: block.label,
        views: 0,
        waClicks: 0,
        total: 0,
      });
    }
  }

  for (const ev of events) {
    if (ev.eventType !== 'property_view' && ev.eventType !== 'wa_cs_click') {
      continue;
    }
    const { day, blockId } = getWibDayAndBlock(ev.createdAt);
    const cell = cellMap.get(`${day}::${blockId}`)!;
    if (ev.eventType === 'property_view') cell.views += 1;
    else cell.waClicks += 1;
    cell.total += 1;
  }

  const cells = Array.from(cellMap.values());
  const sortedTotal = [...cells].sort((a, b) => b.total - a.total);
  const sortedWa = [...cells].sort((a, b) => b.waClicks - a.waClicks);

  const topActivity = sortedTotal[0];
  const topWa = sortedWa[0];

  return {
    cells,
    peakActivity:
      topActivity && topActivity.total > 0
        ? {
            day: topActivity.day,
            blockLabel: topActivity.blockLabel,
            total: topActivity.total,
            views: topActivity.views,
            waClicks: topActivity.waClicks,
          }
        : null,
    peakWa:
      topWa && topWa.waClicks > 0
        ? {
            day: topWa.day,
            blockLabel: topWa.blockLabel,
            waClicks: topWa.waClicks,
          }
        : null,
  };
}

export function computeSurveyShowUpRate(
  surveys: Array<{
    surveyTime: string;
    status: string;
    customerPhone: string;
    propertyId: string;
  }>,
  leads: Array<{
    customerPhone: string;
    propertyId: string | null;
    stage: string;
  }>,
): SurveyShowUpData {
  const progressedKeys = new Set<string>();
  for (const lead of leads) {
    if (lead.stage === 'Negotiation' || lead.stage === 'Closed') {
      if (lead.propertyId) {
        progressedKeys.add(`${lead.customerPhone}::${lead.propertyId}`);
      }
      progressedKeys.add(lead.customerPhone);
    }
  }

  let totalCompleted = 0;
  let totalCancelled = 0;
  let totalProgressed = 0;

  const slots: SurveySlotShowUpItem[] = SURVEY_TIME_SLOTS.map((slot) => {
    const slotSurveys = surveys.filter((s) => s.surveyTime === slot);
    let completed = 0;
    let cancelled = 0;
    let active = 0;
    let progressed = 0;

    for (const sv of slotSurveys) {
      if (sv.status === 'Selesai') {
        completed += 1;
        if (
          progressedKeys.has(`${sv.customerPhone}::${sv.propertyId}`) ||
          progressedKeys.has(sv.customerPhone)
        ) {
          progressed += 1;
        }
      } else if (sv.status === 'Dibatalkan') {
        cancelled += 1;
      } else {
        active += 1;
      }
    }

    totalCompleted += completed;
    totalCancelled += cancelled;
    totalProgressed += progressed;

    const decided = completed + cancelled;
    const showUpRatePct =
      decided > 0 ? round1((completed / decided) * 100) : null;
    const cancelRatePct =
      slotSurveys.length > 0
        ? round1((cancelled / slotSurveys.length) * 100)
        : 0;
    const postSurveyConversionPct =
      completed > 0 ? round1((progressed / completed) * 100) : null;

    return {
      slot,
      total: slotSurveys.length,
      completed,
      cancelled,
      active,
      showUpRatePct,
      cancelRatePct,
      progressedToNegoOrClosed: progressed,
      postSurveyConversionPct,
    };
  });

  const overallDecided = totalCompleted + totalCancelled;
  return {
    totalSurveys: surveys.length,
    overallShowUpRatePct:
      overallDecided > 0 ? round1((totalCompleted / overallDecided) * 100) : null,
    overallPostSurveyConversionPct:
      totalCompleted > 0
        ? round1((totalProgressed / totalCompleted) * 100)
        : null,
    slots,
  };
}

// =====================================================================
// MODUL 5: Pemenang Perbandingan (Head-to-Head Compare Intelligence)
// =====================================================================
export function computeCompareIntelligence(
  compareEvents: Array<{ metadata: unknown }>,
  waClicksByProperty: ReadonlyMap<string, number>,
  surveysByProperty: ReadonlyMap<string, number>,
  properties: Array<{
    id: string;
    title: string;
    slug: string;
    area: string;
    category: string;
    price: number;
    landArea: number;
    buildingArea: number | null;
  }>,
): CompareWinItem[] {
  const propMap = new Map(properties.map((p) => [p.id, p]));
  const pricePerSqmMap = new Map<string, number>();
  for (const p of properties) {
    pricePerSqmMap.set(
      p.id,
      computePricePerSqm(p as CatalogProperty).pricePerSqm,
    );
  }

  const appearances = new Map<string, number>();
  const opponentPriceSum = new Map<string, { sum: number; count: number }>();

  for (const ev of compareEvents) {
    const meta =
      ev.metadata && typeof ev.metadata === 'object' && !Array.isArray(ev.metadata)
        ? (ev.metadata as Record<string, unknown>)
        : null;
    const ids = Array.isArray(meta?.propertyIds)
      ? Array.from(
          new Set(
            meta.propertyIds.filter(
              (id): id is string => typeof id === 'string' && propMap.has(id),
            ),
          ),
        )
      : [];

    if (ids.length < 2) continue;

    for (const id of ids) {
      appearances.set(id, (appearances.get(id) ?? 0) + 1);
      const entry = opponentPriceSum.get(id) ?? { sum: 0, count: 0 };
      for (const otherId of ids) {
        if (otherId === id) continue;
        const otherPps = pricePerSqmMap.get(otherId);
        if (otherPps) {
          entry.sum += otherPps;
          entry.count += 1;
        }
      }
      opponentPriceSum.set(id, entry);
    }
  }

  return Array.from(appearances.entries())
    .map(([propertyId, count]) => {
      const prop = propMap.get(propertyId)!;
      const waClicks = waClicksByProperty.get(propertyId) ?? 0;
      const surveys = surveysByProperty.get(propertyId) ?? 0;
      const wins = waClicks + surveys;
      const winRatePct = round1(Math.min(100, (wins / count) * 100));

      const myPps = pricePerSqmMap.get(propertyId) ?? 0;
      const opp = opponentPriceSum.get(propertyId);
      const oppAvg =
        opp && opp.count > 0 ? Math.round(opp.sum / opp.count) : null;
      const vsOpponentsPriceDeltaPct =
        oppAvg && oppAvg > 0
          ? Math.round(((myPps - oppAvg) / oppAvg) * 100)
          : null;

      return {
        propertyId,
        title: prop.title,
        slug: prop.slug,
        area: prop.area,
        category: prop.category,
        price: prop.price,
        pricePerSqm: myPps,
        appearances: count,
        waClicks,
        surveys,
        winRatePct,
        vsOpponentsPriceDeltaPct,
        frequentlyLoses: count >= 3 && winRatePct < 20,
        actionHref: `/admin/properti?edit=${propertyId}`,
      };
    })
    .sort((a, b) => {
      if (a.frequentlyLoses !== b.frequentlyLoses) {
        return a.frequentlyLoses ? -1 : 1;
      }
      return b.appearances - a.appearances || b.winRatePct - a.winRatePct;
    })
    .slice(0, 10);
}

// =====================================================================
// MODUL 6: Daya Tarik Hotspot & Fasilitas + SLA Respons Pertama Agen
// =====================================================================
export function computeAttractionFactors(
  properties: Array<{
    id: string;
    facilities: string[];
    hotspots: Array<{ name: string; category: string }>;
  }>,
  viewsByProperty: ReadonlyMap<string, number>,
  waClicksByProperty: ReadonlyMap<string, number>,
): AttractionFactorItem[] {
  const agg = new Map<
    string,
    {
      type: 'hotspot' | 'facility';
      label: string;
      category: string;
      views: number;
      waClicks: number;
      unitCount: number;
    }
  >();

  for (const prop of properties) {
    const views = viewsByProperty.get(prop.id) ?? 0;
    if (views <= 0) continue;
    const waClicks = waClicksByProperty.get(prop.id) ?? 0;

    for (const hs of prop.hotspots) {
      const key = `hs::${hs.name}`;
      const existing = agg.get(key) ?? {
        type: 'hotspot' as const,
        label: hs.name,
        category: hs.category,
        views: 0,
        waClicks: 0,
        unitCount: 0,
      };
      existing.views += views;
      existing.waClicks += waClicks;
      existing.unitCount += 1;
      agg.set(key, existing);
    }

    for (const fac of prop.facilities) {
      const cleanFac = fac.trim();
      if (!cleanFac) continue;
      const key = `fac::${cleanFac.toLowerCase()}`;
      const existing = agg.get(key) ?? {
        type: 'facility' as const,
        label: cleanFac,
        category: 'Fasilitas Unit',
        views: 0,
        waClicks: 0,
        unitCount: 0,
      };
      existing.views += views;
      existing.waClicks += waClicks;
      existing.unitCount += 1;
      agg.set(key, existing);
    }
  }

  return Array.from(agg.values())
    .filter((item) => item.views >= 3)
    .map((item) => ({
      type: item.type,
      label: item.label,
      category: item.category,
      avgInquiryRate: round1((item.waClicks / item.views) * 100),
      totalViews: item.views,
      unitCount: item.unitCount,
    }))
    .sort((a, b) => b.avgInquiryRate - a.avgInquiryRate || b.totalViews - a.totalViews)
    .slice(0, 5);
}

export function computeAgentResponseSla(
  leads: Array<{
    id: string;
    agentId: string | null;
    stage: string;
    createdAt: Date;
    stageUpdatedAt: Date;
    activities: Array<{
      type: string;
      actorId: string | null;
      createdAt: Date;
    }>;
  }>,
): AgentSlaResult {
  const allMinutes: number[] = [];
  const byAgentLists = new Map<string, number[]>();

  for (const lead of leads) {
    // Cari respons pertama dari tim internal (note, wa_sent, stage_change, atau aktivitas ber-actorId)
    const internalActivities = lead.activities
      .filter(
        (act) =>
          act.createdAt.getTime() >= lead.createdAt.getTime() &&
          (act.type === 'note' ||
            act.type === 'wa_sent' ||
            act.type === 'stage_change' ||
            (act.type === 'survey_created' && act.actorId !== null)),
      )
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    let firstResponseDate: Date | null = internalActivities[0]?.createdAt ?? null;
    if (
      !firstResponseDate &&
      lead.stage !== 'New Lead' &&
      lead.stageUpdatedAt.getTime() > lead.createdAt.getTime()
    ) {
      firstResponseDate = lead.stageUpdatedAt;
    }

    if (!firstResponseDate) continue;

    const diffMinutes = Math.max(
      1,
      Math.round(
        (firstResponseDate.getTime() - lead.createdAt.getTime()) / 60_000,
      ),
    );
    allMinutes.push(diffMinutes);

    if (lead.agentId) {
      const list = byAgentLists.get(lead.agentId) ?? [];
      list.push(diffMinutes);
      byAgentLists.set(lead.agentId, list);
    }
  }

  const byAgentId: Record<string, number | null> = {};
  for (const [agentId, list] of byAgentLists.entries()) {
    byAgentId[agentId] =
      list.length > 0
        ? Math.round(list.reduce((sum, m) => sum + m, 0) / list.length)
        : null;
  }

  const companyAvgResponseMinutes =
    allMinutes.length > 0
      ? Math.round(allMinutes.reduce((sum, m) => sum + m, 0) / allMinutes.length)
      : null;

  return {
    companyAvgResponseMinutes,
    byAgentId,
  };
}
