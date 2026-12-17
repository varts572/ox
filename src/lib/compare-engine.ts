import { formatRupiahHuman } from '@/lib/format';
import type { CatalogProperty } from '@/lib/properties';

export const COMPARE_PRIORITIES = [
  'Keluarga',
  'Hunian Nyaman',
  'Investasi',
  'Usaha / Bisnis',
] as const;

export type ComparePriority = (typeof COMPARE_PRIORITIES)[number];

export interface UnitCompareMetrics {
  propertyId: string;
  title: string;
  pricePerSqm: number;
  basisLabel: 'LT' | 'LB';
  isBestValue: boolean;
}

export interface CompareAnalysisItem {
  propertyId: string;
  title: string;
  highlight: string;
  tradeoff: string;
}

export interface CompareAnalysisResult {
  priority: ComparePriority;
  source: 'ai' | 'deterministic';
  recommendedPropertyId: string;
  recommendedTitle: string;
  summary: string;
  bestValuePropertyId: string;
  unitHighlights: CompareAnalysisItem[];
}

export function computePricePerSqm(property: CatalogProperty): {
  pricePerSqm: number;
  basisLabel: 'LT' | 'LB';
} {
  // Apartemen diukur berdasarkan LB; unit tapak & komersial berdasarkan LT
  if (
    property.category === 'Apartemen' &&
    property.buildingArea &&
    property.buildingArea > 0
  ) {
    return {
      pricePerSqm: Math.round(property.price / property.buildingArea),
      basisLabel: 'LB',
    };
  }

  const safeLand = Math.max(1, property.landArea);
  return {
    pricePerSqm: Math.round(property.price / safeLand),
    basisLabel: 'LT',
  };
}

export function computeUnitCompareMetrics(
  properties: CatalogProperty[],
): UnitCompareMetrics[] {
  if (properties.length === 0) return [];

  const computed = properties.map((prop) => {
    const { pricePerSqm, basisLabel } = computePricePerSqm(prop);
    return {
      propertyId: prop.id,
      title: prop.title,
      pricePerSqm,
      basisLabel,
    };
  });

  const minPricePerSqm = Math.min(...computed.map((item) => item.pricePerSqm));

  return computed.map((item) => ({
    ...item,
    isBestValue: item.pricePerSqm === minPricePerSqm,
  }));
}

function scoreUnitForPriority(
  property: CatalogProperty,
  pricePerSqm: number,
  minPricePerSqm: number,
  priority: ComparePriority,
): number {
  let score = 0;

  if (property.status === 'Tersedia') score += 15;

  const valueRatio = minPricePerSqm / Math.max(1, pricePerSqm);
  score += Math.round(valueRatio * 20);

  const facText = property.facilities.join(' ').toLowerCase();

  switch (priority) {
    case 'Keluarga': {
      if (property.category === 'Rumah') score += 28;
      if (property.category === 'Apartemen') score += 16;
      if (property.category === 'Kavling') score += 10;
      score += Math.min(20, (property.bedrooms ?? 0) * 5);
      score += Math.min(12, (property.bathrooms ?? 0) * 3);
      if (facText.includes('kamar tidur lantai 1')) score += 8;
      if (facText.includes('keamanan') || facText.includes('clubhouse')) score += 6;
      break;
    }
    case 'Hunian Nyaman': {
      if (property.category === 'Rumah' || property.category === 'Apartemen') {
        score += 24;
      }
      if (property.condition.toLowerCase().includes('siap huni')) score += 18;
      if (property.condition.toLowerCase().includes('full furnished')) score += 12;
      if (property.condition.toLowerCase().includes('semi furnished')) score += 6;
      if (
        facText.includes('danau') ||
        facText.includes('taman') ||
        facText.includes('laut') ||
        facText.includes('lift')
      ) {
        score += 10;
      }
      break;
    }
    case 'Investasi': {
      score += Math.round(valueRatio * 25);
      if (property.area === 'PIK 2') score += 14;
      if (property.category === 'Kavling' || property.category === 'Ruko') {
        score += 14;
      }
      if (property.category === 'Apartemen' || property.category === 'Rukan') {
        score += 10;
      }
      if (facText.includes('shm') || facText.includes('boulevard') || facText.includes('tol')) {
        score += 8;
      }
      break;
    }
    case 'Usaha / Bisnis': {
      if (
        property.category === 'Ruko' ||
        property.category === 'Rukan' ||
        property.category === 'Gudang'
      ) {
        score += 36;
      }
      score += Math.min(16, (property.floors ?? 0) * 4);
      if (
        facText.includes('kontainer') ||
        facText.includes('boulevard') ||
        facText.includes('lift') ||
        facText.includes('parkir')
      ) {
        score += 12;
      }
      break;
    }
  }

  return score;
}

export function buildDeterministicComparison(
  properties: CatalogProperty[],
  priority: ComparePriority,
): CompareAnalysisResult {
  const metrics = computeUnitCompareMetrics(properties);
  const metricById = new Map(metrics.map((m) => [m.propertyId, m]));
  const minPricePerSqm = Math.min(...metrics.map((m) => m.pricePerSqm));
  const bestValueMetric = metrics.find((m) => m.isBestValue) ?? metrics[0];

  const ranked = properties
    .map((prop) => {
      const m = metricById.get(prop.id)!;
      return {
        property: prop,
        metric: m,
        score: scoreUnitForPriority(prop, m.pricePerSqm, minPricePerSqm, priority),
      };
    })
    .sort((a, b) => b.score - a.score);

  const winner = ranked[0];
  const bestValueProp =
    properties.find((p) => p.id === bestValueMetric.propertyId) ?? winner.property;

  const reasonByPriority: Record<ComparePriority, string> = {
    Keluarga:
      winner.property.bedrooms !== null
        ? `menawarkan ${winner.property.bedrooms} kamar tidur dengan luas tanah ${winner.property.landArea} m² di ${winner.property.clusterName} (${winner.property.area})`
        : `menawarkan ruang tanah luas ${winner.property.landArea} m² di ${winner.property.clusterName} (${winner.property.area})`,
    'Hunian Nyaman': `berkondisi ${winner.property.condition} dengan lingkungan ${winner.property.clusterName} (${winner.property.area}) yang mendukung kenyamanan tinggal langsung`,
    Investasi: `memiliki daya tarik lokasi ${winner.property.area} dengan valuasi Rp ${winner.metric.pricePerSqm.toLocaleString('id-ID')}/m² (${winner.metric.basisLabel})`,
    'Usaha / Bisnis': `mendukung operasional komersial kategori ${winner.property.category} di ${winner.property.clusterName} dengan luas bangunan ${winner.property.buildingArea ?? winner.property.landArea} m²`,
  };

  const valueSentence =
    bestValueProp.id === winner.property.id
      ? `Unit ini sekaligus mencatat efisiensi harga per m² paling kompetitif di antara pilihan Anda (Rp ${bestValueMetric.pricePerSqm.toLocaleString('id-ID')}/m²).`
      : `Dari sisi efisiensi harga per m², "${bestValueProp.title}" menjadi Nilai Terbaik di Rp ${bestValueMetric.pricePerSqm.toLocaleString('id-ID')}/m².`;

  const summary = `Untuk prioritas ${priority}, "${winner.property.title}" (${formatRupiahHuman(winner.property.price)}) paling menonjol karena ${reasonByPriority[priority]}. ${valueSentence}`;

  const unitHighlights: CompareAnalysisItem[] = properties.map((prop) => {
    const m = metricById.get(prop.id)!;
    const specHighlight =
      prop.category === 'Kavling'
        ? `Tanah matang ${prop.landArea} m² (${prop.condition})`
        : prop.category === 'Gudang'
          ? `LT ${prop.landArea} m² / LB ${prop.buildingArea ?? '-'} m², siap operasional logistik`
          : prop.category === 'Ruko' || prop.category === 'Rukan'
            ? `${prop.floors ?? '-'} lantai, LB ${prop.buildingArea ?? '-'} m² di ${prop.clusterName}`
            : `${prop.bedrooms ?? '-'} KT / ${prop.bathrooms ?? '-'} KM, LT ${prop.landArea} m² (${prop.condition})`;

    const highlight = m.isBestValue
      ? `Nilai Terbaik (Rp ${m.pricePerSqm.toLocaleString('id-ID')}/m² ${m.basisLabel}) — ${specHighlight}.`
      : `${specHighlight} dengan harga Rp ${m.pricePerSqm.toLocaleString('id-ID')}/m² (${m.basisLabel}).`;

    const tradeoff =
      prop.status === 'Terjual'
        ? 'Status unit sudah Terjual; gunakan sebagai pembanding harga pasar.'
        : prop.id === winner.property.id
          ? 'Paling seimbang untuk prioritas terpilih; disarankan segera jadwalkan survei lokasi.'
          : prop.price > winner.property.price
            ? `Nominal total lebih tinggi dibanding ${winner.property.title}.`
            : `Pertimbangkan kecocokan kategori ${prop.category} terhadap kebutuhan utama Anda.`;

    return {
      propertyId: prop.id,
      title: prop.title,
      highlight,
      tradeoff,
    };
  });

  return {
    priority,
    source: 'deterministic',
    recommendedPropertyId: winner.property.id,
    recommendedTitle: winner.property.title,
    summary,
    bestValuePropertyId: bestValueMetric.propertyId,
    unitHighlights,
  };
}
