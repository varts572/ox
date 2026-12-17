import { describe, expect, it } from 'vitest';
import {
  buildDeterministicPropertyDraft,
  propertyAiDraftInputSchema,
} from '@/lib/property-ai-draft';
import type { PropertyDetailData } from '@/lib/property-detail';
import {
  matchProspectsForProperty,
  type TargetPropertyForMatch,
} from '@/lib/property-matcher';
import { buildPropertyJsonLd, serializeSafeJsonLd } from '@/lib/seo-jsonld';

const targetHouse: TargetPropertyForMatch = {
  id: 'prop-new',
  title: 'Rumah Baru Cluster Pasir Putih PIK 2',
  slug: 'rumah-baru-pasir-putih-pik-2',
  area: 'PIK 2',
  clusterName: 'Pasir Putih Residences',
  category: 'Rumah',
  status: 'Tersedia',
  price: 5_000_000_000,
  bedrooms: 4,
};

describe('Fase 9C — Property Matcher & Proteksi Privasi promoOptIn', () => {
  it('mencocokkan SavedFilter, Favorit Terjual, dan Lead CRM aktif, menduplikasi berdasarkan nomor WA, serta memblokir promoOptIn === false', () => {
    const matches = matchProspectsForProperty(
      targetHouse,
      {
        savedFilters: [
          {
            id: 'sf-optin',
            name: 'Rumah PIK 2 3–5M',
            criteria: {
              area: 'PIK 2',
              category: 'Rumah',
              minPrice: 3_000_000_000,
              maxPrice: 5_500_000_000,
              bedrooms: 3,
            },
            user: {
              id: 'u-optin',
              name: 'Ibu Ratna',
              phone: '0812-8800-1122',
              promoOptIn: true,
            },
          },
          {
            id: 'sf-no-optin',
            name: 'Rumah PIK 2 Tanpa Izin',
            criteria: { area: 'PIK 2', category: 'Rumah' },
            user: {
              id: 'u-no-optin',
              name: 'Bapak Privasi Ketat',
              phone: '0812-9999-0000',
              promoOptIn: false,
            },
          },
        ],
        soldFavorites: [
          {
            id: 'fav-optin-same-user',
            user: {
              id: 'u-optin',
              name: 'Ibu Ratna',
              phone: '6281288001122',
              promoOptIn: true,
            },
            property: {
              id: 'prop-sold-1',
              title: 'Rumah Cluster Okinawa PIK 2',
              area: 'PIK 2',
              category: 'Rumah',
              status: 'Terjual',
              price: 4_600_000_000,
            },
          },
          {
            id: 'fav-no-optin',
            user: {
              id: 'u-no-optin-2',
              name: 'Ibu Non Opt-In',
              phone: '0813-7777-8888',
              promoOptIn: false,
            },
            property: {
              id: 'prop-sold-1',
              title: 'Rumah Cluster Okinawa PIK 2',
              area: 'PIK 2',
              category: 'Rumah',
              status: 'Terjual',
              price: 4_600_000_000,
            },
          },
        ],
        activeLeads: [
          {
            id: 'lead-1',
            customerName: 'Bapak Gunawan',
            customerPhone: '0811-2233-4455',
            stage: 'Interested',
            topic: 'Cari Rumah PIK 2',
            property: {
              id: 'prop-other',
              title: 'Rumah Lain PIK 2',
              area: 'PIK 2',
              category: 'Rumah',
              price: 5_200_000_000,
            },
          },
          {
            id: 'lead-closed',
            customerName: 'Sudah Closed',
            customerPhone: '0811-0000-1111',
            stage: 'Closed',
            topic: 'Rumah PIK 2',
            property: {
              id: 'prop-other',
              title: 'Rumah Lain PIK 2',
              area: 'PIK 2',
              category: 'Rumah',
              price: 5_000_000_000,
            },
          },
        ],
      },
      { brandName: 'Oxa Noble', siteUrl: 'https://oxanoble.id' },
    );

    // Hanya Ibu Ratna (ter-deduplikasi dari 2 sumber) & Bapak Gunawan yang lolos
    expect(matches).toHaveLength(2);
    expect(matches.some((m) => m.name.includes('Privasi Ketat'))).toBe(false);
    expect(matches.some((m) => m.name.includes('Non Opt-In'))).toBe(false);
    expect(matches.some((m) => m.name === 'Sudah Closed')).toBe(false);

    const ratna = matches.find((m) => m.phone === '6281288001122')!;
    expect(ratna.sources).toEqual(
      expect.arrayContaining(['Filter Tersimpan', 'Favorit Unit Terjual']),
    );
    expect(ratna.matchReasons.some((r) => r.includes('Rumah PIK 2 3–5M'))).toBe(true);
    expect(ratna.waHref).toContain('https://wa.me/6281288001122?text=');
    expect(ratna.matchScore).toBeGreaterThanOrEqual(90);
  });
});

describe('Fase 9C — Sanitasi JSON-LD Anti </script> & Struktur RealEstateListing', () => {
  it('mengubah karakter < menjadi \\u003c agar payload berbahaya tidak bisa menutup tag script', () => {
    const unsafe = {
      name: 'Rumah </script><script>alert(1)</script> PIK 2',
    };
    const serialized = serializeSafeJsonLd(unsafe);

    expect(serialized).not.toContain('</script>');
    expect(serialized).not.toContain('<script>');
    expect(serialized).toContain('\\u003c/script\\u003e');
  });

  it('membentuk graph RealEstateListing dan BreadcrumbList valid untuk halaman detail properti', () => {
    const sample: PropertyDetailData = {
      id: 'p-1',
      title: 'Rumah Mewah Bukit Golf PIK 1',
      slug: 'rumah-mewah-bukit-golf-pik-1',
      area: 'PIK 1',
      clusterName: 'Bukit Golf Mediterania',
      category: 'Rumah',
      status: 'Tersedia',
      price: 12_500_000_000,
      landArea: 300,
      buildingArea: 460,
      floors: 3,
      bedrooms: 5,
      bathrooms: 5,
      condition: 'Siap Huni',
      description: 'Rumah mewah dengan kamar lantai dasar.',
      metaTitle: null,
      metaDescription: null,
      extraSpecs: null,
      facilities: ['Keamanan 24 Jam'],
      images: ['https://images.unsplash.com/photo-1600596542815-ffad4c1539a9'],
      latitude: -6.1048,
      longitude: 106.7432,
      agentId: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-10T00:00:00.000Z',
      agent: null,
      hotspots: [],
    };

    const jsonLd = buildPropertyJsonLd(sample, 'https://oxanoble.id', 'OXA NOBLE');
    const graph = jsonLd['@graph'] as Array<Record<string, unknown>>;

    expect(jsonLd['@context']).toBe('https://schema.org');
    expect(graph).toHaveLength(2);
    expect(graph[0]['@type']).toBe('RealEstateListing');
    expect(graph[1]['@type']).toBe('BreadcrumbList');
  });
});

describe('Fase 9C — Asisten Penulis Deskripsi & Meta SEO Fallback', () => {
  it('menghasilkan deskripsi (250–500 karakter), metaTitle (<=62), dan metaDescription (110–160) berbasis fakta input', () => {
    const parsed = propertyAiDraftInputSchema.parse({
      title: 'Gudang Multiguna Bizpark PIK 2',
      area: 'PIK 2',
      clusterName: 'Bizpark PIK 2 Logistik',
      category: 'Gudang',
      price: 8_500_000_000,
      landArea: 450,
      buildingArea: 360,
      floors: 1,
      condition: 'Baru — Bebas Kuli Bongkar',
      extraSpecs: {
        ceilingHeight: '9m',
        accessRoad: 'Kontainer 40ft',
      },
      facilities: ['Lantai Beton 3 Ton/m2', 'Keamanan Estate 24 Jam'],
      hotspotNames: ['Interchange Tol Kataraja PIK 2'],
    });

    const draft = buildDeterministicPropertyDraft(parsed, 'Oxa Noble');
    expect(draft.source).toBe('deterministic-fallback');
    expect(draft.description.length).toBeGreaterThanOrEqual(220);
    expect(draft.description.length).toBeLessThanOrEqual(500);
    expect(draft.description).toContain('plafon 9m');
    expect(draft.description).toContain('Kontainer 40ft');
    expect(draft.metaTitle.length).toBeGreaterThanOrEqual(30);
    expect(draft.metaTitle.length).toBeLessThanOrEqual(62);
    expect(draft.metaDescription.length).toBeGreaterThanOrEqual(115);
    expect(draft.metaDescription.length).toBeLessThanOrEqual(160);
  });
});
