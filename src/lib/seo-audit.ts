export interface SeoPropertyInput {
  id: string;
  title: string;
  slug: string;
  area: string;
  clusterName: string;
  category: string;
  status: string;
  description: string;
  metaTitle: string | null;
  metaDescription: string | null;
  imagesCount: number;
  facilitiesCount: number;
  hotspotsCount: number;
  propertyViews: number;
}

export interface SeoScoreBreakdown {
  titleSlug: number;
  description: number;
  metaTags: number;
  gallery: number;
  hotspotsFacilities: number;
  statusHygiene: number;
}

export interface SeoPropertyAuditItem {
  propertyId: string;
  title: string;
  slug: string;
  area: string;
  category: string;
  status: string;
  score: number;
  breakdown: SeoScoreBreakdown;
  issues: string[];
  notes: string[];
  propertyViews: number;
  actionHref: string;
}

export interface TechnicalSeoCheckItem {
  id: string;
  label: string;
  status: 'ok' | 'warning' | 'error';
  statusLabel: 'Siap' | 'Perlu Perhatian' | 'Belum Siap';
  detail: string;
}

export interface SeoAuditSummary {
  averageScore: number;
  totalUnits: number;
  healthyUnits: number;
  needsWorkUnits: number;
  criticalUnits: number;
  units: SeoPropertyAuditItem[];
  technicalChecklist: TechnicalSeoCheckItem[];
  organicTrafficPercent: number;
}

export interface TechnicalSeoOptions {
  siteUrl?: string | null;
  organicTrafficPercent: number;
  totalTrafficEvents: number;
  hasSitemapRoute?: boolean;
  hasRobotsRoute?: boolean;
  hasDynamicOpenGraph?: boolean;
}

const CLEAN_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function normalizeDescriptionForDup(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function auditSinglePropertySeo(
  prop: SeoPropertyInput,
  duplicateDescriptions: ReadonlySet<string> = new Set(),
): SeoPropertyAuditItem {
  const issues: string[] = [];
  const notes: string[] = [];

  // 1. Judul & Slug (20 poin)
  let titleSlug = 0;
  const cleanTitle = prop.title.trim();
  const titleLen = cleanTitle.length;
  if (titleLen >= 35 && titleLen <= 65) {
    titleSlug += 10;
  } else if (titleLen >= 20 && titleLen <= 85) {
    titleSlug += 5;
    issues.push(
      titleLen < 35
        ? `Judul terlalu singkat (${titleLen} karakter; ideal 35–65 karakter)`
        : `Judul terlalu panjang (${titleLen} karakter; ideal 35–65 karakter)`,
    );
  } else {
    issues.push(
      `Panjang judul belum ideal (${titleLen} karakter; target 35–65 karakter)`,
    );
  }

  const lowerTitle = cleanTitle.toLowerCase();
  const hasKeyword =
    lowerTitle.includes(prop.category.toLowerCase()) ||
    lowerTitle.includes(prop.area.toLowerCase()) ||
    (prop.clusterName.trim().length > 0 &&
      lowerTitle.includes(prop.clusterName.trim().toLowerCase().split(' ')[0]));
  if (hasKeyword) {
    titleSlug += 5;
  } else {
    issues.push(
      `Judul belum memuat kata kunci kategori (${prop.category}) atau kawasan (${prop.area})`,
    );
  }

  const cleanSlug = prop.slug.trim();
  if (cleanSlug.length >= 8 && cleanSlug.length <= 100 && CLEAN_SLUG_RE.test(cleanSlug)) {
    titleSlug += 5;
  } else {
    issues.push('Slug URL kurang rapi atau terlalu pendek');
  }

  // 2. Deskripsi Properti (20 poin)
  let description = 0;
  const trimmedDesc = prop.description.trim();
  const descLen = trimmedDesc.length;
  if (descLen >= 200) {
    description += 12;
  } else if (descLen >= 100) {
    description += 6;
    issues.push(
      `Deskripsi terlalu singkat (${descLen} karakter; minimal 200 karakter agar kaya informasi di Google)`,
    );
  } else {
    issues.push(
      `Deskripsi sangat singkat (${descLen} karakter; tulis minimal 200 karakter)`,
    );
  }

  const normalizedDesc = normalizeDescriptionForDup(trimmedDesc);
  if (normalizedDesc.length > 0 && !duplicateDescriptions.has(normalizedDesc)) {
    description += 8;
  } else if (normalizedDesc.length > 0) {
    issues.push('Deskripsi terdeteksi duplikat dengan unit properti lain');
  }

  // 3. Meta Title & Meta Description (20 poin)
  let metaTags = 0;
  const metaTitleLen = (prop.metaTitle ?? '').trim().length;
  const metaDescLen = (prop.metaDescription ?? '').trim().length;

  if (metaTitleLen >= 30 && metaTitleLen <= 65) {
    metaTags += 10;
  } else if (metaTitleLen > 0) {
    metaTags += 5;
    issues.push(
      `Meta Title (${metaTitleLen} karakter) di luar rentang ideal 30–65 karakter`,
    );
  } else {
    issues.push('Meta Title SEO belum diisi');
  }

  if (metaDescLen >= 110 && metaDescLen <= 160) {
    metaTags += 10;
  } else if (metaDescLen > 0) {
    metaTags += 5;
    issues.push(
      `Meta Description (${metaDescLen} karakter) di luar rentang ideal 110–160 karakter`,
    );
  } else {
    issues.push('Meta Description SEO belum diisi');
  }

  // 4. Kelengkapan Galeri Foto (15 poin)
  let gallery = 0;
  if (prop.imagesCount >= 4) {
    gallery = 15;
  } else if (prop.imagesCount >= 2) {
    gallery = 10;
    issues.push(
      `Galeri baru memiliki ${prop.imagesCount} foto (disarankan minimal 4 foto)`,
    );
  } else if (prop.imagesCount === 1) {
    gallery = 5;
    issues.push('Galeri baru memiliki 1 foto (tambahkan minimal 3 foto lagi)');
  } else {
    issues.push('Belum ada foto properti pada galeri');
  }

  // 5. Kelengkapan Hotspot & Fasilitas (15 poin)
  let hotspotsFacilities = 0;
  if (prop.hotspotsCount >= 2) {
    hotspotsFacilities += 8;
  } else if (prop.hotspotsCount === 1) {
    hotspotsFacilities += 4;
    issues.push('Baru terhubung 1 hotspot sekitar (hubungkan minimal 2 hotspot)');
  } else {
    issues.push('Belum terhubung dengan hotspot fasilitas sekitar');
  }

  if (prop.facilitiesCount >= 3) {
    hotspotsFacilities += 7;
  } else if (prop.facilitiesCount >= 1) {
    hotspotsFacilities += 3;
    issues.push(
      `Baru mencantumkan ${prop.facilitiesCount} fasilitas (disarankan minimal 3 fasilitas)`,
    );
  } else {
    issues.push('Daftar fasilitas unit belum diisi');
  }

  // 6. Higiene Status & Traffic (10 poin)
  let statusHygiene = 10;
  if (prop.status === 'Terjual' && prop.propertyViews >= 10) {
    statusHygiene = 6;
    const soldNote = `Unit berstatus Terjual ini masih menerima ${prop.propertyViews} kunjungan. Jangan hapus halaman (hindari error 404 di Google); biarkan aktif untuk mengarahkan pengunjung ke unit serupa di ${prop.area}.`;
    notes.push(soldNote);
    issues.push(
      `Unit Terjual masih menerima ${prop.propertyViews} kunjungan — pertahankan halaman (jangan dihapus) dan arahkan ke stok serupa`,
    );
  }

  const score =
    titleSlug +
    description +
    metaTags +
    gallery +
    hotspotsFacilities +
    statusHygiene;

  return {
    propertyId: prop.id,
    title: prop.title,
    slug: prop.slug,
    area: prop.area,
    category: prop.category,
    status: prop.status,
    score,
    breakdown: {
      titleSlug,
      description,
      metaTags,
      gallery,
      hotspotsFacilities,
      statusHygiene,
    },
    issues,
    notes,
    propertyViews: prop.propertyViews,
    actionHref: `/admin/properti?edit=${prop.id}`,
  };
}

export function buildTechnicalSeoChecklist(
  options: TechnicalSeoOptions,
): TechnicalSeoCheckItem[] {
  const rawUrl = (options.siteUrl ?? '').trim();
  const isLocalhost =
    !rawUrl ||
    rawUrl.includes('localhost') ||
    rawUrl.includes('127.0.0.1') ||
    !rawUrl.startsWith('https://');

  const checklist: TechnicalSeoCheckItem[] = [
    {
      id: 'site_url',
      label: 'Domain Produksi (NEXT_PUBLIC_SITE_URL)',
      status: isLocalhost ? 'warning' : 'ok',
      statusLabel: isLocalhost ? 'Perlu Perhatian' : 'Siap',
      detail: isLocalhost
        ? `Saat ini masih "${rawUrl || 'kosong'}". Pastikan diisi domain HTTPS produksi saat deploy ke Vercel agar canonical & sitemap akurat.`
        : `Terkonfigurasi aktif di ${rawUrl}.`,
    },
    {
      id: 'sitemap_robots',
      label: 'Sitemap XML & Robots.txt Dinamis',
      status:
        options.hasSitemapRoute !== false && options.hasRobotsRoute !== false
          ? 'ok'
          : 'error',
      statusLabel:
        options.hasSitemapRoute !== false && options.hasRobotsRoute !== false
          ? 'Siap'
          : 'Belum Siap',
      detail:
        'Rute /sitemap.xml (memuat seluruh slug unit Tersedia) dan /robots.ts (memblokir /admin, /agen, /api) sudah terpasang.',
    },
    {
      id: 'opengraph',
      label: 'OpenGraph WhatsApp & Meta Dinamis',
      status: options.hasDynamicOpenGraph !== false ? 'ok' : 'error',
      statusLabel:
        options.hasDynamicOpenGraph !== false ? 'Siap' : 'Belum Siap',
      detail:
        'Halaman /properti/[slug] otomatis membangkitkan judul, harga, deskripsi, dan foto utama untuk pratinjau Google & share WhatsApp.',
    },
    {
      id: 'organic_share',
      label: 'Porsi Kunjungan Organik Mesin Pencari',
      status:
        options.totalTrafficEvents < 10
          ? 'warning'
          : options.organicTrafficPercent >= 25
            ? 'ok'
            : 'warning',
      statusLabel:
        options.totalTrafficEvents < 10
          ? 'Perlu Perhatian'
          : options.organicTrafficPercent >= 25
            ? 'Siap'
            : 'Perlu Perhatian',
      detail:
        options.totalTrafficEvents < 10
          ? 'Data kunjungan pada periode ini masih sedikit untuk menilai porsi traffic organik.'
          : `Traffic organik tercatat ${options.organicTrafficPercent}% dari total kunjungan (target sehat >= 25%).`,
    },
  ];

  return checklist;
}

export function auditPropertiesSeo(
  properties: SeoPropertyInput[],
  technicalOptions: TechnicalSeoOptions,
): SeoAuditSummary {
  const descCounts = new Map<string, number>();
  for (const prop of properties) {
    const key = normalizeDescriptionForDup(prop.description);
    if (!key) continue;
    descCounts.set(key, (descCounts.get(key) ?? 0) + 1);
  }

  const duplicateDescriptions = new Set<string>();
  for (const [desc, count] of descCounts.entries()) {
    if (count > 1) duplicateDescriptions.add(desc);
  }

  const audited = properties
    .map((prop) => auditSinglePropertySeo(prop, duplicateDescriptions))
    .sort((a, b) => a.score - b.score || b.propertyViews - a.propertyViews);

  const totalUnits = audited.length;
  const averageScore =
    totalUnits > 0
      ? Math.round(
          audited.reduce((sum, item) => sum + item.score, 0) / totalUnits,
        )
      : 0;

  let healthyUnits = 0;
  let needsWorkUnits = 0;
  let criticalUnits = 0;
  for (const item of audited) {
    if (item.score >= 80) healthyUnits += 1;
    else if (item.score >= 60) needsWorkUnits += 1;
    else criticalUnits += 1;
  }

  return {
    averageScore,
    totalUnits,
    healthyUnits,
    needsWorkUnits,
    criticalUnits,
    units: audited,
    technicalChecklist: buildTechnicalSeoChecklist(technicalOptions),
    organicTrafficPercent: technicalOptions.organicTrafficPercent,
  };
}
