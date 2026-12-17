import { describe, expect, it } from 'vitest';
import { adminPropertyInputSchema } from '@/lib/admin-validators';
import {
  computeVisitorHash,
  detectDeviceType,
  trackEventSchema,
} from '@/lib/analytics-tracking';
import {
  adminAgentCreateSchema,
  adminAgentUpdateSchema,
  CRM_LOST_REASONS,
  crmLeadUpdateSchema,
} from '@/lib/crm-validators';
import { buildCsvDocument, escapeCsvCell } from '@/lib/csv';

describe('csv helper & formula injection protection', () => {
  it('mengamankan sel yang diawali =, +, -, @ dari CSV formula injection', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe(`"'=CMD(""calc"")"`);
    expect(escapeCsvCell('+62812345678')).toBe("'+62812345678");
    expect(escapeCsvCell('-100')).toBe("'-100");
    expect(escapeCsvCell('@admin')).toBe("'@admin");
    expect(escapeCsvCell('Budi, Santoso')).toBe('"Budi, Santoso"');
  });

  it('menghasilkan CSV ber-UTF-8 BOM dengan baris CRLF untuk Excel Windows', () => {
    const csv = buildCsvDocument(
      ['Nama', 'Email'],
      [['Ratna Dewi', 'ratna@gmail.com']],
    );
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Nama,Email\r\nRatna Dewi,ratna@gmail.com\r\n');
  });
});

describe('analytics tracking & non-PII visitorHash', () => {
  it('menghasilkan SHA-256 deterministik harian tanpa menyimpan IP mentah', () => {
    const h1 = computeVisitorHash('192.168.1.5', 'Mozilla/5.0 Chrome', '2026-12-17');
    const h2 = computeVisitorHash('192.168.1.5', 'Mozilla/5.0 Chrome', '2026-12-17');
    const h3 = computeVisitorHash('192.168.1.5', 'Mozilla/5.0 Chrome', '2026-12-18');

    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1).not.toContain('192.168');
    expect(h1).toHaveLength(32);
  });

  it('mendeteksi perangkat mobile vs desktop dan memvalidasi eventType', () => {
    expect(detectDeviceType('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)')).toBe('mobile');
    expect(detectDeviceType('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('desktop');

    expect(
      trackEventSchema.safeParse({
        eventType: 'property_view',
        path: '/properti/rumah-pik-2',
        propertyId: 'prop_1',
      }).success,
    ).toBe(true);

    expect(
      trackEventSchema.safeParse({
        eventType: 'invalid_event',
        path: '/',
      }).success,
    ).toBe(false);
  });
});

describe('fase 8A validators: extraSpecs, SEO meta, CRM Lost/Closed & Agent CRUD', () => {
  it('menyimpan metaTitle, metaDescription, dan extraSpecs khusus Gudang/Kavling', () => {
    const parsed = adminPropertyInputSchema.safeParse({
      title: 'Gudang Logistik PIK 2 Baru',
      area: 'PIK 2',
      clusterName: 'Bizpark PIK 2',
      category: 'Gudang',
      status: 'Tersedia',
      price: 8_500_000_000,
      landArea: 450,
      buildingArea: 360,
      floors: 1,
      condition: 'Baru',
      description: 'Gudang logistik modern siap operasional di koridor PIK 2.',
      metaTitle: 'Gudang Logistik PIK 2 Plafon 9m',
      metaDescription: 'Gudang modern 450 m2 di Bizpark PIK 2 akses kontainer 40ft.',
      extraSpecs: {
        ceilingHeight: '9m',
        accessRoad: 'Kontainer 40ft',
        dimensions: 'seharusnya dibuang untuk Gudang',
      },
      facilities: ['Plafon 9m'],
      images: [],
      latitude: -6.0714,
      longitude: 106.6938,
      hotspotIds: [],
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.metaTitle).toBe('Gudang Logistik PIK 2 Plafon 9m');
      expect(parsed.data.extraSpecs).toEqual({
        ceilingHeight: '9m',
        accessRoad: 'Kontainer 40ft',
      });
    }
  });

  it('memvalidasi pembaruan CRM Lost (lostReason) & Closed (dealValue) serta CRUD Agen', () => {
    expect(CRM_LOST_REASONS).toContain('Harga terlalu tinggi');

    const closed = crmLeadUpdateSchema.safeParse({
      stage: 'Closed',
      dealValue: '6.500.000.000',
    });
    expect(closed.success).toBe(true);
    if (closed.success) {
      expect(closed.data.dealValue).toBe(6_500_000_000);
    }

    const agentCreate = adminAgentCreateSchema.safeParse({
      name: 'Reza Pratama',
      email: 'REZA@oxanoble.id',
      phone: '0811-8880-205',
      password: 'PasswordAgen2026!',
    });
    expect(agentCreate.success).toBe(true);
    if (agentCreate.success) {
      expect(agentCreate.data.email).toBe('reza@oxanoble.id');
      expect(agentCreate.data.phone).toBe('628118880205');
    }

    const agentUpdate = adminAgentUpdateSchema.safeParse({
      name: 'Reza Pratama Senior',
      password: '',
    });
    expect(agentUpdate.success).toBe(true);
  });
});
