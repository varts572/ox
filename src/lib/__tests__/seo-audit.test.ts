import { describe, expect, it } from 'vitest';
import {
  auditPropertiesSeo,
  auditSinglePropertySeo,
  buildTechnicalSeoChecklist,
  type SeoPropertyInput,
} from '@/lib/seo-audit';

const strongProperty: SeoPropertyInput = {
  id: 'prop-strong',
  title: 'Rumah Mewah 3 Lantai Bukit Golf PIK 1',
  slug: 'rumah-mewah-3-lantai-bukit-golf-pik-1',
  area: 'PIK 1',
  clusterName: 'Bukit Golf Mediterania',
  category: 'Rumah',
  status: 'Tersedia',
  description:
    'Hunian luas berarsitektur tropis kontemporer di koridor tenang Bukit Golf Mediterania PIK 1. Dilengkapi kamar tidur lantai dasar untuk kenyamanan orang tua, tata ruang terang dengan bukaan jendela besar, serta carport untuk 3 mobil.',
  metaTitle: 'Rumah Mewah 3 Lantai Bukit Golf PIK 1 — Siap Huni',
  metaDescription:
    'Rumah mewah 3 lantai di Bukit Golf Mediterania PIK 1, LT 300 m², 5 KT lengkap kamar lantai dasar dan taman privat. Jadwalkan survei resmi Oxa Noble.',
  imagesCount: 4,
  facilitiesCount: 5,
  hotspotsCount: 4,
  propertyViews: 24,
};

describe('seo-audit pure engine', () => {
  it('memberikan skor 100 penuh dan nol issues untuk unit yang memenuhi seluruh 6 kriteria', () => {
    const result = auditSinglePropertySeo(strongProperty);
    expect(result.score).toBe(100);
    expect(result.issues).toEqual([]);
    expect(result.actionHref).toBe('/admin/properti?edit=prop-strong');
  });

  it('mendeteksi meta kosong, deskripsi duplikat/singkat, foto kurang, dan catatan unit Terjual ber-traffic tinggi', () => {
    const weakA: SeoPropertyInput = {
      id: 'prop-weak-a',
      title: 'Rumah PIK',
      slug: 'rumah-pik-2-okinawa',
      area: 'PIK 2',
      clusterName: 'Okinawa',
      category: 'Rumah',
      status: 'Terjual',
      description: 'Rumah siap huni di PIK 2 sangat nyaman untuk keluarga.',
      metaTitle: null,
      metaDescription: null,
      imagesCount: 2,
      facilitiesCount: 1,
      hotspotsCount: 0,
      propertyViews: 22,
    };

    const weakB: SeoPropertyInput = {
      ...weakA,
      id: 'prop-weak-b',
      slug: 'rumah-pik-2-duplikat',
      status: 'Tersedia',
      propertyViews: 3,
    };

    const summary = auditPropertiesSeo([strongProperty, weakA, weakB], {
      siteUrl: 'http://localhost:3000',
      organicTrafficPercent: 32,
      totalTrafficEvents: 100,
    });

    expect(summary.totalUnits).toBe(3);
    expect(summary.healthyUnits).toBe(1);
    expect(summary.units[0].score).toBeLessThan(60);

    const soldAudit = summary.units.find((u) => u.propertyId === 'prop-weak-a')!;
    expect(soldAudit.breakdown.metaTags).toBe(0);
    expect(soldAudit.breakdown.statusHygiene).toBe(6);
    expect(soldAudit.notes.length).toBe(1);
    expect(soldAudit.notes[0]).toContain('404');
    expect(soldAudit.issues.some((i) => i.includes('duplikat'))).toBe(true);
    expect(soldAudit.actionHref).toBe('/admin/properti?edit=prop-weak-a');
  });

  it('menilai kesiapan checklist teknis SEO untuk domain localhost vs HTTPS produksi', () => {
    const localList = buildTechnicalSeoChecklist({
      siteUrl: 'http://localhost:3000',
      organicTrafficPercent: 18,
      totalTrafficEvents: 50,
    });
    expect(localList.find((c) => c.id === 'site_url')?.status).toBe('warning');
    expect(localList.find((c) => c.id === 'organic_share')?.status).toBe('warning');

    const prodList = buildTechnicalSeoChecklist({
      siteUrl: 'https://oxanoble.id',
      organicTrafficPercent: 35,
      totalTrafficEvents: 120,
    });
    expect(prodList.every((c) => c.status === 'ok')).toBe(true);
  });
});
