import { describe, expect, it } from 'vitest';
import type { CatalogProperty } from '@/lib/properties';
import {
  DEFAULT_SMART_FINDER_CRITERIA,
  rankSmartFinderProperties,
  shouldHideBathrooms,
  shouldHideBedrooms,
  shouldSkipStep4,
} from '@/lib/smart-finder';

const sampleProperties: CatalogProperty[] = [
  {
    id: 'p-rumah',
    title: 'Rumah Pasir Putih',
    slug: 'rumah-pasir-putih',
    area: 'PIK 2',
    clusterName: 'Pasir Putih',
    category: 'Rumah',
    status: 'Tersedia',
    price: 6_800_000_000,
    landArea: 180,
    buildingArea: 245,
    floors: 2,
    bedrooms: 4,
    bathrooms: 4,
    condition: 'Baru — Unfurnished',
    description: 'Rumah keluarga',
    facilities: ['Clubhouse & Kolam Renang', 'Keamanan 24 Jam', 'Carport 2 Mobil'],
    images: [],
    latitude: -6.0532,
    longitude: 106.7068,
    agentId: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'p-gudang',
    title: 'Gudang Bizpark PIK 2',
    slug: 'gudang-bizpark-pik-2',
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
    condition: 'Baru — Bebas Kuli Bongkar',
    description: 'Gudang logistik',
    facilities: ['Plafon 9m', 'Kontainer 40ft', 'Keamanan Estate 24 Jam'],
    images: [],
    latitude: -6.0714,
    longitude: 106.6938,
    agentId: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

describe('smart-finder scoring & adaptive step rules', () => {
  it('menyembunyikan KT/KM pada Gudang & Kavling dan melewati Langkah 4 pada Kavling', () => {
    expect(shouldHideBedrooms('Gudang')).toBe(true);
    expect(shouldHideBathrooms('Gudang')).toBe(true);
    expect(shouldHideBedrooms('Kavling')).toBe(true);
    expect(shouldHideBathrooms('Kavling')).toBe(true);
    expect(shouldSkipStep4('Kavling')).toBe(true);
    expect(shouldSkipStep4('Gudang')).toBe(false);
    expect(shouldHideBedrooms('Rumah')).toBe(false);
  });

  it('menghitung skor kecocokan 6 kriteria secara transparan dan menempatkan unit paling cocok di atas', () => {
    const ranked = rankSmartFinderProperties(sampleProperties, {
      ...DEFAULT_SMART_FINDER_CRITERIA,
      area: 'PIK 2',
      category: 'Rumah',
      budgetPreset: '3b_7b',
      minBedrooms: 4,
      minBathrooms: 3,
      minLand: 150,
      facilities: ['Keamanan 24 Jam', 'Carport'],
    });

    expect(ranked[0].property.id).toBe('p-rumah');
    expect(ranked[0].matchedCount).toBe(6);
    expect(ranked[0].totalCriteria).toBe(6);
    expect(ranked[1].matchedCount).toBeLessThan(6);
  });

  it('mengabaikan syarat KT/KM saat kategori Gudang dipilih agar skor Gudang tetap 6/6', () => {
    const ranked = rankSmartFinderProperties(sampleProperties, {
      ...DEFAULT_SMART_FINDER_CRITERIA,
      area: 'PIK 2',
      category: 'Gudang',
      budgetPreset: '7b_12b',
      minBedrooms: 4,
      minBathrooms: 4,
      minFloors: 1,
      minLand: 400,
      facilities: ['Kontainer 40ft'],
    });

    expect(ranked[0].property.id).toBe('p-gudang');
    expect(ranked[0].matchedCount).toBe(6);
  });
});
