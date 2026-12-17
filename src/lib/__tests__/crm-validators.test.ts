import { describe, expect, it } from 'vitest';
import {
  adminHotspotCreateSchema,
  adminSettingsUpdateSchema,
  CRM_STAGES,
  crmLeadCreateSchema,
  crmSurveyCreateSchema,
} from '@/lib/crm-validators';

describe('crm-validators', () => {
  it('memiliki tepat 7 tahap Kanban CRM sesuai spesifikasi', () => {
    expect(CRM_STAGES).toEqual([
      'New Lead',
      'Contacted',
      'Interested',
      'Survey Scheduled',
      'Negotiation',
      'Closed',
      'Lost',
    ]);
  });

  it('memvalidasi pembuatan lead manual dan menormalkan nomor WA', () => {
    const parsed = crmLeadCreateSchema.safeParse({
      customerName: 'Ibu Melati',
      customerPhone: '0811-2233-4455',
      topic: 'Cari Ruko PIK 2',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.customerPhone).toBe('6281122334455');
      expect(parsed.data.source).toBe('Manual');
      expect(parsed.data.stage).toBe('New Lead');
    }
  });

  it('memvalidasi survei manual dan hotspot koridor PIK', () => {
    const sv = crmSurveyCreateSchema.safeParse({
      propertyId: 'prop-1',
      customerName: 'Bapak Gunawan',
      customerPhone: '081299887766',
      surveyDate: '2026-12-20',
      surveyTime: '14:00 WIB',
    });
    expect(sv.success).toBe(true);

    const hs = adminHotspotCreateSchema.safeParse({
      name: 'Pantjoran PIK',
      category: 'Mal & Kuliner',
      area: 'PIK 1',
      latitude: -6.0938,
      longitude: 106.7435,
    });
    expect(hs.success).toBe(true);
  });

  it('menolak URL logo berbahaya pada pengaturan brand', () => {
    const bad = adminSettingsUpdateSchema.safeParse({
      brand_name: 'OXA NOBLE',
      brand_logo_url: 'javascript:alert(1)',
      admin_wa_number: '08118880101',
      cs_wa_number: '08118880202',
    });
    expect(bad.success).toBe(false);

    const ok = adminSettingsUpdateSchema.safeParse({
      brand_name: 'OXA NOBLE',
      brand_logo_url: '',
      admin_wa_number: '08118880101',
      cs_wa_number: '08118880202',
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.admin_wa_number).toBe('628118880101');
      expect(ok.data.cs_wa_number).toBe('628118880202');
    }
  });
});
