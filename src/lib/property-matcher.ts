import {
  buildWhatsAppUrl,
  formatRupiahHuman,
  normalizeIndonesianPhone,
} from '@/lib/format';
import { prisma } from '@/lib/prisma';

export interface TargetPropertyForMatch {
  id: string;
  title: string;
  slug: string;
  area: string;
  clusterName: string;
  category: string;
  status: string;
  price: number;
  bedrooms: number | null;
}

export interface SavedFilterCandidate {
  id: string;
  name: string;
  criteria: Record<string, unknown>;
  user: {
    id: string;
    name: string;
    phone: string | null;
    promoOptIn: boolean;
  };
}

export interface SoldFavoriteCandidate {
  id: string;
  user: {
    id: string;
    name: string;
    phone: string | null;
    promoOptIn: boolean;
  };
  property: {
    id: string;
    title: string;
    area: string;
    category: string;
    status: string;
    price: number;
  };
}

export interface ActiveLeadCandidate {
  id: string;
  customerName: string;
  customerPhone: string;
  stage: string;
  topic: string | null;
  property: {
    id: string;
    title: string;
    area: string;
    category: string;
    price: number;
  } | null;
}

export type ProspectMatchSource =
  | 'Filter Tersimpan'
  | 'Favorit Unit Terjual'
  | 'Lead CRM Aktif';

export interface MatchedProspectItem {
  key: string;
  name: string;
  phone: string;
  sources: ProspectMatchSource[];
  matchScore: number;
  matchReasons: string[];
  waHref: string;
}

function isWithinPriceTolerance(
  targetPrice: number,
  referencePrice: number,
  tolerance = 0.15,
): boolean {
  if (referencePrice <= 0) return false;
  return (
    targetPrice >= referencePrice * (1 - tolerance) &&
    targetPrice <= referencePrice * (1 + tolerance)
  );
}

function buildPersonalWaHref(
  prospectName: string,
  prospectPhone: string,
  property: TargetPropertyForMatch,
  brandName: string,
  siteUrl: string,
): string {
  const unitUrl = `${siteUrl.replace(/\/$/, '')}/properti/${property.slug}`;
  const msg = [
    `Halo ${prospectName}, saya dari tim ${brandName}.`,
    `Ada unit ${property.category} baru di ${property.clusterName}, ${property.area} yang sangat cocok dengan kriteria pencarian Bapak/Ibu:`,
    `• ${property.title}`,
    `• Harga Penawaran: ${formatRupiahHuman(property.price)}`,
    `• Detail Unit: ${unitUrl}`,
    '',
    'Apakah Bapak/Ibu berkenan melihat detail lengkapnya atau menjadwalkan survei lokasi?',
  ].join('\n');

  return buildWhatsAppUrl(prospectPhone, msg);
}

export function matchProspectsForProperty(
  property: TargetPropertyForMatch,
  input: {
    savedFilters: SavedFilterCandidate[];
    soldFavorites: SoldFavoriteCandidate[];
    activeLeads: ActiveLeadCandidate[];
  },
  options?: { brandName?: string; siteUrl?: string },
): MatchedProspectItem[] {
  const brandName = options?.brandName || 'Oxa Noble';
  const siteUrl =
    options?.siteUrl ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    'http://localhost:3000';

  const byPhone = new Map<
    string,
    {
      name: string;
      phone: string;
      sources: Set<ProspectMatchSource>;
      score: number;
      reasons: Set<string>;
    }
  >();

  const upsertMatch = (
    rawPhone: string | null | undefined,
    name: string,
    source: ProspectMatchSource,
    scoreGain: number,
    reason: string,
  ) => {
    const phone = normalizeIndonesianPhone(rawPhone ?? '');
    if (phone.length < 10) return;

    const existing = byPhone.get(phone);
    if (!existing) {
      byPhone.set(phone, {
        name,
        phone,
        sources: new Set([source]),
        score: scoreGain,
        reasons: new Set([reason]),
      });
    } else {
      existing.sources.add(source);
      existing.reasons.add(reason);
      existing.score = Math.min(100, existing.score + Math.round(scoreGain * 0.45));
    }
  };

  const isResidential =
    property.category === 'Rumah' || property.category === 'Apartemen';

  // 1. SavedFilter Customer — WAJIB user.promoOptIn === true & punya phone
  for (const flt of input.savedFilters) {
    if (!flt.user.promoOptIn || !flt.user.phone) continue;

    const c = flt.criteria || {};
    const fArea = typeof c.area === 'string' && c.area !== 'all' ? c.area : null;
    const fCat =
      typeof c.category === 'string' && c.category !== 'all'
        ? c.category
        : null;
    const fMinPrice =
      typeof c.minPrice === 'number' && Number.isFinite(c.minPrice)
        ? c.minPrice
        : null;
    const fMaxPrice =
      typeof c.maxPrice === 'number' && Number.isFinite(c.maxPrice)
        ? c.maxPrice
        : null;
    const fBedrooms =
      typeof c.bedrooms === 'number' && Number.isFinite(c.bedrooms)
        ? c.bedrooms
        : null;

    if (fArea && fArea !== property.area) continue;
    if (fCat && fCat !== property.category) continue;

    let priceMatch = true;
    if (fMinPrice !== null && property.price < fMinPrice * 0.85) {
      priceMatch = false;
    }
    if (fMaxPrice !== null && property.price > fMaxPrice * 1.15) {
      priceMatch = false;
    }
    if (!priceMatch) continue;

    if (
      isResidential &&
      fBedrooms !== null &&
      fBedrooms > 0 &&
      (property.bedrooms ?? 0) < fBedrooms
    ) {
      continue;
    }

    let score = 55;
    if (fArea) score += 15;
    if (fCat) score += 15;
    if (fMinPrice !== null || fMaxPrice !== null) score += 10;
    if (isResidential && fBedrooms !== null) score += 5;

    upsertMatch(
      flt.user.phone,
      flt.user.name,
      'Filter Tersimpan',
      Math.min(100, score),
      `Cocok Filter Tersimpan: ${flt.name}`,
    );
  }

  // 2. Favorite Unit Serupa yang Sudah Terjual — WAJIB user.promoOptIn === true & punya phone
  for (const fav of input.soldFavorites) {
    if (!fav.user.promoOptIn || !fav.user.phone) continue;
    if (fav.property.status !== 'Terjual') continue;
    if (fav.property.id === property.id) continue;
    if (
      fav.property.area !== property.area ||
      fav.property.category !== property.category
    ) {
      continue;
    }

    const priceClose = isWithinPriceTolerance(
      property.price,
      fav.property.price,
      0.2,
    );
    const score = priceClose ? 88 : 74;

    upsertMatch(
      fav.user.phone,
      fav.user.name,
      'Favorit Unit Terjual',
      score,
      `Pernah memfavoritkan unit Terjual serupa: ${fav.property.title}`,
    );
  }

  // 3. Lead Aktif di CRM (bukan Closed / Lost)
  for (const lead of input.activeLeads) {
    if (lead.stage === 'Closed' || lead.stage === 'Lost') continue;

    let score = 0;
    const reasonParts: string[] = [];

    if (lead.property && lead.property.id !== property.id) {
      const sameArea = lead.property.area === property.area;
      const sameCategory = lead.property.category === property.category;
      const closePrice = isWithinPriceTolerance(
        property.price,
        lead.property.price,
        0.15,
      );

      if (!sameArea && !sameCategory) continue;
      if (sameArea) {
        score += 30;
        reasonParts.push(property.area);
      }
      if (sameCategory) {
        score += 35;
        reasonParts.push(property.category);
      }
      if (closePrice) {
        score += 25;
        reasonParts.push('budget ±15%');
      }

      if (score < 60) continue;
      upsertMatch(
        lead.customerPhone,
        lead.customerName,
        'Lead CRM Aktif',
        Math.min(100, score),
        `Lead CRM (${lead.stage}) minat ${reasonParts.join(', ')} — sebelumnya ${lead.property.title}`,
      );
    } else if (!lead.property && lead.topic) {
      const lowerTopic = lead.topic.toLowerCase();
      const areaHit = lowerTopic.includes(property.area.toLowerCase());
      const catHit = lowerTopic.includes(property.category.toLowerCase());
      if (areaHit && catHit) {
        upsertMatch(
          lead.customerPhone,
          lead.customerName,
          'Lead CRM Aktif',
          72,
          `Lead CRM (${lead.stage}) mencari ${lead.topic}`,
        );
      }
    }
  }

  return Array.from(byPhone.values())
    .map((entry) => ({
      key: entry.phone,
      name: entry.name,
      phone: entry.phone,
      sources: Array.from(entry.sources),
      matchScore: Math.min(100, entry.score),
      matchReasons: Array.from(entry.reasons),
      waHref: buildPersonalWaHref(
        entry.name,
        entry.phone,
        property,
        brandName,
        siteUrl,
      ),
    }))
    .sort((a, b) => b.matchScore - a.matchScore || a.name.localeCompare(b.name));
}

export async function findMatchingProspectsForProperty(
  propertyId: string,
  brandName: string,
): Promise<{
  property: TargetPropertyForMatch;
  matches: MatchedProspectItem[];
} | null> {
  const row = await prisma.property.findUnique({
    where: { id: propertyId },
    select: {
      id: true,
      title: true,
      slug: true,
      area: true,
      clusterName: true,
      category: true,
      status: true,
      price: true,
      bedrooms: true,
    },
  });

  if (!row) return null;

  const target: TargetPropertyForMatch = {
    ...row,
    price: Number(row.price),
  };

  // Query ketat: hanya ambil SavedFilter & Favorite dari user dengan promoOptIn === true dan phone terisi
  const [savedFilterRows, soldFavoriteRows, activeLeadRows] = await Promise.all([
    prisma.savedFilter.findMany({
      where: {
        user: {
          promoOptIn: true,
          phone: { not: null },
        },
      },
      include: {
        user: {
          select: { id: true, name: true, phone: true, promoOptIn: true },
        },
      },
      take: 200,
    }),
    prisma.favorite.findMany({
      where: {
        user: {
          promoOptIn: true,
          phone: { not: null },
        },
        property: {
          status: 'Terjual',
          area: target.area,
          category: target.category,
        },
      },
      include: {
        user: {
          select: { id: true, name: true, phone: true, promoOptIn: true },
        },
        property: {
          select: {
            id: true,
            title: true,
            area: true,
            category: true,
            status: true,
            price: true,
          },
        },
      },
      take: 200,
    }),
    prisma.lead.findMany({
      where: {
        stage: { notIn: ['Closed', 'Lost'] },
      },
      include: {
        property: {
          select: {
            id: true,
            title: true,
            area: true,
            category: true,
            price: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    }),
  ]);

  const matches = matchProspectsForProperty(
    target,
    {
      savedFilters: savedFilterRows.map((f) => ({
        id: f.id,
        name: f.name,
        criteria:
          f.criteria && typeof f.criteria === 'object' && !Array.isArray(f.criteria)
            ? (f.criteria as Record<string, unknown>)
            : {},
        user: f.user,
      })),
      soldFavorites: soldFavoriteRows.map((fav) => ({
        id: fav.id,
        user: fav.user,
        property: {
          ...fav.property,
          price: Number(fav.property.price),
        },
      })),
      activeLeads: activeLeadRows.map((lead) => ({
        id: lead.id,
        customerName: lead.customerName,
        customerPhone: lead.customerPhone,
        stage: lead.stage,
        topic: lead.topic,
        property: lead.property
          ? { ...lead.property, price: Number(lead.property.price) }
          : null,
      })),
    },
    { brandName },
  );

  return { property: target, matches };
}
