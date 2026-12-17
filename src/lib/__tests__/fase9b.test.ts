import { describe, expect, it } from 'vitest';
import {
  buildConsultativeSystemPrompt,
  buildIntentBasedFallbackReply,
  classifyChatIntent,
  parseAndFilterAiChatResponse,
  type ChatGroundedProperty,
} from '@/lib/chat-engine';
import {
  buildCrmWaTemplate,
  crmLeadActivityCreateSchema,
} from '@/lib/crm-activities';
import type { CatalogProperty } from '@/lib/properties';

const unitBukitGolf: ChatGroundedProperty = {
  id: 'prop-bg',
  title: 'Rumah Mewah 3 Lantai View Taman Bukit Golf PIK 1',
  slug: 'rumah-mewah-3-lantai-bukit-golf-pik-1',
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
  condition: 'Siap Huni — Semi Furnished',
  description: 'Rumah luas dengan kamar tidur lantai dasar.',
  facilities: ['Kamar Tidur Lantai 1', 'Keamanan 24 Jam', 'Garasi 3 Mobil'],
  images: ['https://images.unsplash.com/photo-1600596542815-ffad4c1539a9'],
  latitude: -6.1048,
  longitude: 106.7432,
  agentId: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  hotspots: [
    {
      name: 'RS Pantai Indah Kapuk',
      category: 'Rumah Sakit',
      area: 'PIK 1',
      distanceKm: 1.3,
      driveMinutes: 5,
    },
    {
      name: 'PIK Avenue Mall',
      category: 'Mal & Kuliner',
      area: 'PIK 1',
      distanceKm: 0.7,
      driveMinutes: 4,
    },
  ],
};

const unitPasirPutih: ChatGroundedProperty = {
  id: 'prop-pp',
  title: 'Rumah Pasir Putih Residences Hadap Utara PIK 2',
  slug: 'rumah-pasir-putih-residences-hadap-utara-pik-2',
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
  images: [],
  latitude: -6.0532,
  longitude: 106.7068,
  agentId: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  hotspots: [
    {
      name: 'RS Hermina PIK 2',
      category: 'Rumah Sakit',
      area: 'PIK 2',
      distanceKm: 1.1,
      driveMinutes: 5,
    },
  ],
};

const catalog: CatalogProperty[] = [unitBukitGolf, unitPasirPutih];

describe('Fase 9B — Parsing JSON Chatbot & Filter ID Valid', () => {
  it('menyaring recommendedPropertyIds hanya terhadap ID nyata di PostgreSQL dan membuang ID halusinasi', () => {
    const validMap = new Map<string, CatalogProperty>(
      catalog.map((c) => [c.id, c]),
    );

    const parsed = parseAndFilterAiChatResponse(
      {
        reply: 'Rumah Pasir Putih cocok untuk budget Anda di PIK 2.',
        recommendedPropertyIds: ['prop-pp', 'fake-hallucinated-id', 'prop-pp', 'prop-bg'],
        shouldEscalateToWa: false,
      },
      validMap,
    );

    expect(parsed).not.toBeNull();
    expect(parsed?.recommendedProperties.map((p) => p.id)).toEqual([
      'prop-pp',
      'prop-bg',
    ]);
    expect(parsed?.shouldEscalateToWa).toBe(false);
  });

  it('mengembalikan null jika JSON AI rusak/tidak sesuai skema sehingga otomatis jatuh ke fallback', () => {
    const validMap = new Map<string, CatalogProperty>(
      catalog.map((c) => [c.id, c]),
    );
    expect(parseAndFilterAiChatResponse({ wrong: true }, validMap)).toBeNull();
    expect(parseAndFilterAiChatResponse(null, validMap)).toBeNull();

    const prompt = buildConsultativeSystemPrompt();
    expect(prompt).toContain('recommendedPropertyIds');
    expect(prompt).toContain('shouldEscalateToWa');
    expect(prompt).toContain('GUARDRAIL');
  });
});

describe('Fase 9B — Grounding Konteks Detail, Bandingkan & Intent Fallback', () => {
  it('menjawab pertanyaan singkat "berapa lantai?" dan "dekat rumah sakit apa?" langsung dari data unit aktif', () => {
    expect(
      classifyChatIntent(
        'berapa lantai?',
        { pageType: 'property_detail', slug: unitBukitGolf.slug },
        true,
      ),
    ).toBe('tanya_spesifikasi');

    const floorRes = buildIntentBasedFallbackReply({
      message: 'berapa lantai?',
      allProperties: catalog,
      contextProperty: unitBukitGolf,
      pageContext: { pageType: 'property_detail', slug: unitBukitGolf.slug },
    });
    expect(floorRes.reply).toContain('3 lantai');
    expect(floorRes.needsEscalation).toBe(false);

    const rsRes = buildIntentBasedFallbackReply({
      message: 'dekat rumah sakit apa?',
      allProperties: catalog,
      contextProperty: unitBukitGolf,
      pageContext: { pageType: 'property_detail', slug: unitBukitGolf.slug },
    });
    expect(rsRes.reply).toContain('RS Pantai Indah Kapuk');
    expect(rsRes.reply).toContain('1.3 km');
  });

  it('menghubungkan pertanyaan konsultatif orang tua ke fakta kamar lantai 1 + RS terdekat dan mencari opsi lebih terjangkau', () => {
    const seniorRes = buildIntentBasedFallbackReply({
      message: 'Apakah cocok untuk keluarga dan orang tua biar tidak naik tangga?',
      allProperties: catalog,
      contextProperty: unitBukitGolf,
      pageContext: { pageType: 'property_detail', slug: unitBukitGolf.slug },
    });
    expect(seniorRes.reply).toContain('lantai 1');
    expect(seniorRes.reply).toContain('RS Pantai Indah Kapuk');

    const cheaperRes = buildIntentBasedFallbackReply({
      message: 'Ada unit serupa yang lebih terjangkau?',
      allProperties: catalog,
      contextProperty: unitBukitGolf,
      pageContext: { pageType: 'property_detail', slug: unitBukitGolf.slug },
    });
    expect(cheaperRes.recommendedProperties[0]?.id).toBe('prop-pp');
  });

  it('membandingkan 2 unit pada konteks halaman /bandingkan', () => {
    const cmpRes = buildIntentBasedFallbackReply({
      message: 'Mana yang paling worth it di antara pilihan ini?',
      allProperties: catalog,
      compareProperties: [unitBukitGolf, unitPasirPutih],
      pageContext: {
        pageType: 'compare',
        propertyIds: ['prop-bg', 'prop-pp'],
      },
    });
    expect(cmpRes.reply).toContain('Rumah Pasir Putih');
    expect(cmpRes.recommendedProperties).toHaveLength(2);
  });
});

describe('Fase 9B — Helper Template WA CRM & Validasi LeadActivity', () => {
  it('menghasilkan pesan WhatsApp berbeda yang tepat sesuai tahap CRM', () => {
    const newLeadTpl = buildCrmWaTemplate({
      customerName: 'Bapak Hendarto',
      customerPhone: '0812-3456-7890',
      stage: 'New Lead',
      propertyTitle: 'Rumah Bukit Golf',
      propertyArea: 'PIK 1',
    });
    expect(newLeadTpl.buttonLabel).toContain('Sapaan');
    expect(newLeadTpl.waUrl).toContain('https://wa.me/6281234567890?text=');
    expect(newLeadTpl.message).toContain('Bapak Hendarto');

    const surveyTpl = buildCrmWaTemplate({
      customerName: 'Ibu Ratna',
      customerPhone: '6281399001122',
      stage: 'Survey Scheduled',
      propertyTitle: 'Rumah Pasir Putih',
    });
    expect(surveyTpl.buttonLabel).toContain('Pengingat');
    expect(surveyTpl.message).toContain('mengingatkan jadwal survei');

    const negoTpl = buildCrmWaTemplate({
      customerName: 'PT Logistik',
      customerPhone: '628117778899',
      stage: 'Negotiation',
      propertyTitle: 'Gudang Bizpark',
      propertyPrice: 8_500_000_000,
    });
    expect(negoTpl.buttonLabel).toContain('Penawaran');
    expect(negoTpl.message).toContain('Rp 8,5 Miliar');
  });

  it('memvalidasi payload catatan aktivitas LeadActivity dengan zod', () => {
    expect(
      crmLeadActivityCreateSchema.safeParse({
        type: 'note',
        content: 'Pembeli tertarik survei hari Sabtu.',
      }).success,
    ).toBe(true);

    expect(
      crmLeadActivityCreateSchema.safeParse({
        type: 'note',
        content: '   ',
      }).success,
    ).toBe(false);

    expect(
      crmLeadActivityCreateSchema.safeParse({
        type: 'stage_change',
        content: 'Tidak boleh spoof tipe sistem dari client',
      }).success,
    ).toBe(false);
  });
});
