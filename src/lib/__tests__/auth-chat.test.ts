import { describe, expect, it } from 'vitest';
import { buildDeterministicChatReply } from '@/lib/chat-engine';
import type { CatalogProperty } from '@/lib/properties';
import { registerSchema, sanitizeRedirectPath } from '@/lib/validators';

const mockCatalog: CatalogProperty[] = [
  {
    id: 'prop-1',
    title: 'Rumah Pasir Putih Residences Hadap Utara',
    slug: 'rumah-pasir-putih-pik-2',
    area: 'PIK 2',
    clusterName: 'Pasir Putih Residences',
    category: 'Rumah',
    status: 'Tersedia',
    price: 6_800_000_000,
    landArea: 180,
    buildingArea: 245,
    floors: 2,
    bedrooms: 4,
    bathrooms: 4,
    condition: 'Baru — Unfurnished',
    description: 'Rumah baru 2 lantai dekat danau.',
    facilities: ['Clubhouse', 'Keamanan 24 Jam'],
    images: ['https://images.unsplash.com/photo-1600585154526-990dced4db0d'],
    latitude: -6.0532,
    longitude: 106.7068,
    agentId: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'prop-2',
    title: 'Gudang Multiguna Bizpark PIK 2',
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
    condition: 'Baru',
    description: 'Gudang kontainer 40ft.',
    facilities: ['Kontainer 40ft', 'Plafon 9m'],
    images: [],
    latitude: -6.0714,
    longitude: 106.6938,
    agentId: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

describe('registerSchema & sanitizeRedirectPath', () => {
  it('menyetel promoOptIn default ke false dan menormalkan email & telepon', () => {
    const parsed = registerSchema.safeParse({
      name: 'Ibu Dewi Kartika',
      email: 'DEWI@Example.com',
      phone: '0812-8800-9900',
      password: 'PasswordAman2026',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.promoOptIn).toBe(false);
      expect(parsed.data.email).toBe('dewi@example.com');
      expect(parsed.data.phone).toBe('6281288009900');
    }
  });

  it('menolak kata sandi kurang dari 8 karakter', () => {
    const parsed = registerSchema.safeParse({
      name: 'Budi',
      email: 'budi@example.com',
      password: '123',
    });
    expect(parsed.success).toBe(false);
  });

  it('mencegah open redirect pada parameter next', () => {
    expect(sanitizeRedirectPath('/survei-saya')).toBe('/survei-saya');
    expect(sanitizeRedirectPath('https://evil.com/phish')).toBe('/akun');
    expect(sanitizeRedirectPath('//evil.com')).toBe('/akun');
    expect(sanitizeRedirectPath('/\\evil.com')).toBe('/akun');
  });
});

describe('buildDeterministicChatReply', () => {
  it('merekomendasikan unit nyata dari database sesuai kategori, area, dan budget', () => {
    const result = buildDeterministicChatReply(
      'Saya cari rumah di PIK 2 di bawah 7 miliar',
      mockCatalog,
    );

    expect(result.recommendedProperties).toHaveLength(1);
    expect(result.recommendedProperties[0].id).toBe('prop-1');
    expect(result.needsEscalation).toBe(false);
  });

  it('mengaktifkan eskalasi WA CS ketika pengguna menanyakan harga net atau legalitas unit', () => {
    const result = buildDeterministicChatReply(
      'Apakah bisa nego harga net dan lihat sertifikat SHM unit ini?',
      mockCatalog,
      mockCatalog[0],
    );

    expect(result.needsEscalation).toBe(true);
    expect(result.recommendedProperties[0].id).toBe('prop-1');
  });
});
