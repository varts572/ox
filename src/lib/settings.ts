import { prisma } from '@/lib/prisma';

export interface SiteSettings {
  brand_name: string;
  brand_logo_url: string;
  admin_wa_number: string;
  cs_wa_number: string;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  brand_name: 'OXA NOBLE',
  brand_logo_url: '',
  admin_wa_number: '628118880101',
  cs_wa_number: '628118880202',
};

export async function getSiteSettings(): Promise<SiteSettings> {
  try {
    const rows = await prisma.siteSetting.findMany({
      where: {
        key: {
          in: ['brand_name', 'brand_logo_url', 'admin_wa_number', 'cs_wa_number'],
        },
      },
    });

    const settings: SiteSettings = { ...DEFAULT_SITE_SETTINGS };
    for (const row of rows) {
      const value = row.value?.trim();
      if (!value) continue;

      if (row.key === 'brand_name') settings.brand_name = value;
      if (row.key === 'brand_logo_url') settings.brand_logo_url = value;
      if (row.key === 'admin_wa_number') settings.admin_wa_number = value;
      if (row.key === 'cs_wa_number') settings.cs_wa_number = value;
    }

    return settings;
  } catch {
    return { ...DEFAULT_SITE_SETTINGS };
  }
}
