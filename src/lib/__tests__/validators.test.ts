import { describe, expect, it } from 'vitest';
import {
  getTodayJakartaYmd,
  publicLeadCreateSchema,
  surveyCreateSchema,
} from '@/lib/validators';

describe('publicLeadCreateSchema', () => {
  it('menerima input Pertanyaan Cepat valid dan menormalkan nomor WA lokal', () => {
    const parsed = publicLeadCreateSchema.safeParse({
      customerName: 'Bapak Hendarto',
      customerPhone: '0812-3456-7890',
      propertyId: 'prop_123',
      topic: 'Minta Brosur & Denah',
      notes: 'Mohon kirim denah lantai 1',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.customerPhone).toBe('6281234567890');
      expect(parsed.data.source).toBe('Pertanyaan Cepat');
    }
  });

  it('menolak nomor telepon tidak valid atau nama terlalu pendek', () => {
    const parsed = publicLeadCreateSchema.safeParse({
      customerName: 'A',
      customerPhone: '12345',
      topic: 'Tanya Harga Net',
    });

    expect(parsed.success).toBe(false);
  });

  it('menolak source ilegal untuk mencegah spoofing sumber lead', () => {
    const parsed = publicLeadCreateSchema.safeParse({
      customerName: 'Siti Rahma',
      customerPhone: '081388899900',
      topic: 'Tanya Harga Net',
      source: 'Manual',
    });

    expect(parsed.success).toBe(false);
  });
});

describe('surveyCreateSchema', () => {
  it('menerima jadwal survei valid untuk hari ini/mendatang dan menormalkan nomor WA', () => {
    const today = getTodayJakartaYmd();
    const parsed = surveyCreateSchema.safeParse({
      propertyId: 'prop_abc',
      customerName: 'Ibu Ratna Wijaya',
      customerPhone: '0811-9988-7766',
      surveyDate: today,
      surveyTime: '11:00 WIB',
      notes: 'Datang bersama pasangan',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.customerPhone).toBe('6281199887766');
      expect(parsed.data.surveyTime).toBe('11:00 WIB');
    }
  });

  it('menolak tanggal survei yang sudah lewat', () => {
    const parsed = surveyCreateSchema.safeParse({
      propertyId: 'prop_abc',
      customerName: 'Budi Santoso',
      customerPhone: '081234567890',
      surveyDate: '2020-01-01',
      surveyTime: '09:00 WIB',
    });

    expect(parsed.success).toBe(false);
  });

  it('menolak slot jam di luar jadwal resmi', () => {
    const today = getTodayJakartaYmd();
    const parsed = surveyCreateSchema.safeParse({
      propertyId: 'prop_abc',
      customerName: 'Budi Santoso',
      customerPhone: '081234567890',
      surveyDate: today,
      surveyTime: '22:00 WIB',
    });

    expect(parsed.success).toBe(false);
  });
});
