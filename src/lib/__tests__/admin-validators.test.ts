import { describe, expect, it } from 'vitest';
import { adminPropertyInputSchema, slugifyText } from '@/lib/admin-validators';

describe('adminPropertyInputSchema', () => {
  const basePayload = {
    title: 'Gudang Logistik PIK 2 Baru',
    area: 'PIK 2',
    clusterName: 'Bizpark PIK 2',
    category: 'Gudang',
    status: 'Tersedia',
    price: '8.500.000.000',
    landArea: 450,
    buildingArea: 360,
    floors: 1,
    bedrooms: 3,
    bathrooms: 2,
    condition: 'Baru — Bebas Kuli Bongkar',
    description:
      'Gudang multiguna plafon tinggi 9 meter dengan akses kontainer 40 feet di koridor PIK 2.',
    facilities: ['Plafon 9m', 'Kontainer 40ft'],
    images: ['https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d'],
    latitude: -6.0714,
    longitude: 106.6938,
    hotspotIds: [],
  };

  it('menghapus bedrooms dan bathrooms otomatis saat kategori Gudang disimpan', () => {
    const parsed = adminPropertyInputSchema.safeParse(basePayload);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.bedrooms).toBeNull();
      expect(parsed.data.bathrooms).toBeNull();
      expect(parsed.data.buildingArea).toBe(360);
      expect(parsed.data.price).toBe(8_500_000_000);
      expect(parsed.data.slug).toBe('gudang-logistik-pik-2-baru-pik-2');
    }
  });

  it('menghapus bedrooms, bathrooms, buildingArea, dan floors otomatis saat kategori Kavling', () => {
    const parsed = adminPropertyInputSchema.safeParse({
      ...basePayload,
      title: 'Kavling Danau Pasir Putih',
      category: 'Kavling',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.bedrooms).toBeNull();
      expect(parsed.data.bathrooms).toBeNull();
      expect(parsed.data.buildingArea).toBeNull();
      expect(parsed.data.floors).toBeNull();
    }
  });

  it('menolak URL gambar berbahaya (javascript: / http:) dan menghasilkan slug bersih', () => {
    expect(slugifyText('Rumah Mewah — Bukit Golf #1!')).toBe(
      'rumah-mewah-bukit-golf-1',
    );
    const parsed = adminPropertyInputSchema.safeParse({
      ...basePayload,
      images: ['javascript:alert(1)'],
    });
    expect(parsed.success).toBe(false);
  });
});
