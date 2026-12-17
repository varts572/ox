import { describe, expect, it } from 'vitest';
import {
  buildWhatsAppUrl,
  formatRupiahHuman,
  formatRupiahShort,
  serializeProperty,
} from '@/lib/format';

describe('formatRupiahHuman', () => {
  it('memformat miliar dengan desimal koma ala Indonesia', () => {
    expect(formatRupiahHuman(6_800_000_000)).toBe('Rp 6,8 Miliar');
    expect(formatRupiahHuman(BigInt('12500000000'))).toBe('Rp 12,5 Miliar');
  });

  it('menghapus ,0 pada nominal miliar bulat', () => {
    expect(formatRupiahHuman(5_000_000_000)).toBe('Rp 5 Miliar');
    expect(formatRupiahHuman(BigInt('15000000000'))).toBe('Rp 15 Miliar');
  });

  it('memformat nominal jutaan dan di bawah sejuta dengan benar', () => {
    expect(formatRupiahHuman(850_000_000)).toBe('Rp 850 Juta');
    expect(formatRupiahHuman(925_500_000)).toBe('Rp 925,5 Juta');
    expect(formatRupiahHuman(500_000)).toBe('Rp 500.000');
  });
});

describe('formatRupiahShort', () => {
  it('memformat pin peta ringkas untuk miliar dan juta', () => {
    expect(formatRupiahShort(6_800_000_000)).toBe('Rp 6,8 M');
    expect(formatRupiahShort(BigInt('5000000000'))).toBe('Rp 5 M');
    expect(formatRupiahShort(850_000_000)).toBe('Rp 850 Jt');
  });
});

describe('serializeProperty & buildWhatsAppUrl', () => {
  it('mengonversi BigInt price menjadi number dan menormalkan array JSON', () => {
    const serialized = serializeProperty({
      id: 'prop-1',
      price: BigInt('6800000000'),
      facilities: ['Carport 2 Mobil', 123, null],
      images: ['https://example.com/a.jpg'],
    });

    expect(serialized.price).toBe(6_800_000_000);
    expect(typeof serialized.price).toBe('number');
    expect(serialized.facilities).toEqual(['Carport 2 Mobil']);
    expect(serialized.images).toEqual(['https://example.com/a.jpg']);
  });

  it('menormalkan nomor lokal 08 menjadi 628 dan meng-encode pesan WA', () => {
    expect(buildWhatsAppUrl('0811-8880-101', 'Halo Admin Oxa Noble')).toBe(
      'https://wa.me/628118880101?text=Halo%20Admin%20Oxa%20Noble',
    );
  });
});
