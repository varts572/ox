import { describe, expect, it } from 'vitest';
import {
  buildDeterministicComparison,
  computeUnitCompareMetrics,
} from '@/lib/compare-engine';
import type { CatalogProperty } from '@/lib/properties';

const compareSample: CatalogProperty[] = [
  {
    id: 'u1',
    title: 'Rumah Bukit Golf',
    slug: 'rumah-bukit-golf',
    area: 'PIK 1',
    clusterName: 'Bukit Golf',
    category: 'Rumah',
    status: 'Tersedia',
    price: 12_000_000_000,
    landArea: 300,
    buildingArea: 420,
    floors: 3,
    bedrooms: 5,
    bathrooms: 5,
    condition: 'Siap Huni — Semi Furnished',
    description: 'Hunian luas',
    facilities: ['Kamar Tidur Lantai 1', 'Keamanan 24 Jam'],
    images: [],
    latitude: -6.1048,
    longitude: 106.7432,
    agentId: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'u2',
    title: 'Gudang Bizpark',
    slug: 'gudang-bizpark',
    area: 'PIK 2',
    clusterName: 'Bizpark PIK 2',
    category: 'Gudang',
    status: 'Tersedia',
    price: 8_500_000_000,
    landArea: 450,
    buildingArea: 360,
    floors: 1,
    bedrooms: null,
    bathrooms: null,
    condition: 'Baru',
    description: 'Gudang kontainer',
    facilities: ['Kontainer 40ft', 'Plafon 9m'],
    images: [],
    latitude: -6.0714,
    longitude: 106.6938,
    agentId: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

describe('compare-engine', () => {
  it('menandai unit dengan harga per m2 terendah sebagai Nilai Terbaik', () => {
    const metrics = computeUnitCompareMetrics(compareSample);
    const best = metrics.find((m) => m.isBestValue);
    expect(best?.propertyId).toBe('u2');
    expect(best?.pricePerSqm).toBe(Math.round(8_500_000_000 / 450));
  });

  it('menghasilkan rekomendasi deterministik yang berbeda sesuai prioritas Keluarga vs Usaha / Bisnis', () => {
    const familyResult = buildDeterministicComparison(compareSample, 'Keluarga');
    const businessResult = buildDeterministicComparison(
      compareSample,
      'Usaha / Bisnis',
    );

    expect(familyResult.source).toBe('deterministic');
    expect(familyResult.recommendedPropertyId).toBe('u1');
    expect(businessResult.recommendedPropertyId).toBe('u2');
    expect(familyResult.bestValuePropertyId).toBe('u2');
    expect(familyResult.unitHighlights).toHaveLength(2);
  });
});
