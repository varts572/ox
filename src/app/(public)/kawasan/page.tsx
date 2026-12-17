import type { Metadata } from 'next';
import Link from 'next/link';
import { AppIcon, type AppIconName } from '@/components/AppIcon';
import { formatRupiahHuman } from '@/lib/format';
import { prisma } from '@/lib/prisma';
import { getSiteSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  return {
    title: `Direktori Kawasan & Cluster PIK 1 & PIK 2 — ${settings.brand_name}`,
    description:
      'Bandingkan karakter kawasan PIK 1 dan PIK 2, rentang harga properti terkini, daftar cluster aktif, serta fasilitas rumah sakit, sekolah, mal, dan akses tol terdekat.',
  };
}

interface AreaSummary {
  area: 'PIK 1' | 'PIK 2';
  tagline: string;
  character: string;
  idealFor: string;
  availableCount: number;
  minPrice: number | null;
  maxPrice: number | null;
  categories: string[];
  hotspots: Array<{ id: string; name: string; category: string }>;
}

interface ClusterSummary {
  clusterName: string;
  area: string;
  availableCount: number;
  minPrice: number;
  maxPrice: number;
  categories: string[];
}

function getHotspotIcon(category: string): AppIconName {
  switch (category) {
    case 'Mal & Kuliner':
      return 'mall';
    case 'Sekolah':
      return 'school';
    case 'Rumah Sakit':
      return 'hospital';
    case 'Akses Tol':
      return 'highway';
    default:
      return 'map-pin';
  }
}

export default async function KawasanDirectoryPage() {
  const [settings, properties, hotspots] = await Promise.all([
    getSiteSettings(),
    prisma.property.findMany({
      where: { status: 'Tersedia' },
      select: {
        area: true,
        clusterName: true,
        category: true,
        price: true,
      },
      orderBy: [{ area: 'asc' }, { clusterName: 'asc' }],
    }),
    prisma.hotspot.findMany({
      orderBy: [{ area: 'asc' }, { category: 'asc' }, { name: 'asc' }],
    }),
  ]);

  const buildAreaSummary = (
    area: 'PIK 1' | 'PIK 2',
    tagline: string,
    character: string,
    idealFor: string,
  ): AreaSummary => {
    const areaProps = properties.filter((p) => p.area === area);
    const prices = areaProps.map((p) => Number(p.price));
    const categories = Array.from(new Set(areaProps.map((p) => p.category)));
    const areaHotspots = hotspots
      .filter((h) => h.area === area)
      .map((h) => ({ id: h.id, name: h.name, category: h.category }));

    return {
      area,
      tagline,
      character,
      idealFor,
      availableCount: areaProps.length,
      minPrice: prices.length > 0 ? Math.min(...prices) : null,
      maxPrice: prices.length > 0 ? Math.max(...prices) : null,
      categories,
      hotspots: areaHotspots,
    };
  };

  const areas: AreaSummary[] = [
    buildAreaSummary(
      'PIK 1',
      'Kawasan Mapan, Dekat Tol Bandara & Fasilitas Terbentuk',
      'Lingkungan hunian dan komersial yang sudah sangat matang di Jakarta Utara. Jalanan teduh, komunitas cluster terbentuk, dekat sekolah internasional Tzu Chi, RS Pantai Indah Kapuk, PIK Avenue Mall, serta akses cepat ke Tol Sedyatmo menuju Bandara Soekarno-Hatta.',
      'Keluarga mapan, orang tua yang mengutamakan jarak dekat rumah sakit & tol bandara, serta pelaku usaha kuliner/kantor.',
    ),
    buildAreaSummary(
      'PIK 2',
      'Kota Mandiri Modern, Tepian Danau & Potensi Pertumbuhan',
      'Pengembangan baru berskala kota mandiri dengan tata ruang lega, jalur pejalan kaki danau pasir putih, kawasan kuliner tepi pantai Aloha, distrik CBD The Bund, serta kawasan pergudangan modern Bizpark berakses kontainer dan tol Kataraja.',
      'Pembeli unit baru modern, investor jangka menengah-panjang, serta kebutuhan ruko tematik dan gudang logistik.',
    ),
  ];

  // Agregasi daftar Cluster Aktif langsung dari tabel Property (status Tersedia)
  const clusterMap = new Map<string, ClusterSummary>();
  for (const prop of properties) {
    const key = `${prop.area}::${prop.clusterName}`;
    const priceNum = Number(prop.price);
    const existing = clusterMap.get(key);
    if (!existing) {
      clusterMap.set(key, {
        clusterName: prop.clusterName,
        area: prop.area,
        availableCount: 1,
        minPrice: priceNum,
        maxPrice: priceNum,
        categories: [prop.category],
      });
    } else {
      existing.availableCount += 1;
      existing.minPrice = Math.min(existing.minPrice, priceNum);
      existing.maxPrice = Math.max(existing.maxPrice, priceNum);
      if (!existing.categories.includes(prop.category)) {
        existing.categories.push(prop.category);
      }
    }
  }

  const clusters = Array.from(clusterMap.values()).sort(
    (a, b) =>
      a.area.localeCompare(b.area) ||
      b.availableCount - a.availableCount ||
      a.clusterName.localeCompare(b.clusterName),
  );

  return (
    <div className="max-w-[1380px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-6 lg:pt-10 space-y-10">
      {/* Header Editorial */}
      <header className="max-w-3xl space-y-3">
        <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-pill bg-brand-secondary-soft text-brand-secondary-text text-[13px] font-bold">
          <AppIcon name="compass" size={18} />
          <span>Panduan Kawasan {settings.brand_name}</span>
        </span>
        <h1 className="text-[28px] sm:text-[36px] lg:text-[42px] font-extrabold text-ink-primary leading-[1.16]">
          Direktori Kawasan &amp; Cluster PIK 1 &amp; PIK 2
        </h1>
        <p className="text-[16px] sm:text-[17px] text-ink-secondary leading-[1.65]">
          Bandingkan karakter koridor PIK 1 dan PIK 2 secara objektif berdasarkan stok properti aktif, kisaran harga terkini, serta fasilitas rumah sakit, sekolah, mal, dan akses tol terverifikasi.
        </p>
      </header>

      {/* Perbandingan Editorial PIK 1 vs PIK 2 */}
      <section
        aria-label="Perbandingan Kawasan PIK 1 dan PIK 2"
        className="grid grid-cols-1 lg:grid-cols-2 gap-6"
      >
        {areas.map((item) => (
          <article
            key={item.area}
            className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-6 sm:p-7 flex flex-col justify-between gap-6"
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill bg-brand-primary text-ink-inverse text-[14px] font-extrabold">
                  <AppIcon name="map-pin" size={16} />
                  <span>{item.area}</span>
                </span>
                <span className="text-[14px] font-bold text-brand-secondary-text tabular-nums">
                  {item.availableCount} Unit Tersedia
                </span>
              </div>

              <div>
                <h2 className="text-[22px] sm:text-[25px] font-extrabold text-ink-primary leading-snug">
                  {item.tagline}
                </h2>
                <p className="mt-2.5 text-[16px] text-ink-secondary leading-[1.65]">
                  {item.character}
                </p>
              </div>

              {/* Rentang Harga & Cocok Untuk */}
              <div className="p-4 rounded-2xl bg-surface-subtle space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-[13px] font-bold uppercase tracking-[0.06em] text-ink-muted">
                    Rentang Harga Aktif
                  </span>
                  <span className="text-[18px] font-bold text-brand-secondary-text tabular-nums">
                    {item.minPrice !== null && item.maxPrice !== null
                      ? item.minPrice === item.maxPrice
                        ? formatRupiahHuman(item.minPrice)
                        : `${formatRupiahHuman(item.minPrice)} – ${formatRupiahHuman(item.maxPrice)}`
                      : 'Stok segera diperbarui'}
                  </span>
                </div>
                <p className="text-[14px] text-ink-secondary leading-relaxed">
                  <strong className="text-ink-primary">Paling sesuai untuk:</strong>{' '}
                  {item.idealFor}
                </p>
              </div>

              {/* Kategori Tersedia */}
              {item.categories.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {item.categories.map((cat) => (
                    <Link
                      key={cat}
                      href={`/?area=${encodeURIComponent(item.area)}&category=${encodeURIComponent(cat)}`}
                      className="min-h-[40px] px-3.5 rounded-pill bg-canvas border border-line-subtle hover:border-brand-secondary text-[13px] font-bold text-ink-primary inline-flex items-center transition-colors duration-150"
                    >
                      {cat} {item.area}
                    </Link>
                  ))}
                </div>
              ) : null}

              {/* Daftar Hotspot Terverifikasi */}
              {item.hotspots.length > 0 ? (
                <div className="space-y-2.5 pt-2">
                  <h3 className="text-[15px] font-bold text-ink-primary">
                    Fasilitas &amp; Hotspot Terverifikasi di {item.area}
                  </h3>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {item.hotspots.map((hs) => (
                      <li
                        key={hs.id}
                        className="p-3 rounded-xl bg-canvas border border-line-subtle flex items-center gap-2.5 min-w-0"
                      >
                        <span className="w-9 h-9 rounded-lg bg-brand-secondary-soft text-brand-secondary-text flex items-center justify-center shrink-0">
                          <AppIcon name={getHotspotIcon(hs.category)} size={18} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[14px] font-bold text-ink-primary truncate">
                            {hs.name}
                          </p>
                          <p className="text-[12px] text-ink-muted">
                            {hs.category}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            <div className="pt-4 border-t border-line-subtle flex flex-wrap gap-2.5">
              <Link
                href={`/?area=${encodeURIComponent(item.area)}`}
                className="flex-1 min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
              >
                <AppIcon name="search" size={18} />
                <span>Lihat Unit {item.area}</span>
              </Link>
              <Link
                href={`/peta?area=${encodeURIComponent(item.area)}`}
                className="min-h-[48px] px-5 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
              >
                <AppIcon name="map" size={18} />
                <span>Lihat di Peta</span>
              </Link>
            </div>
          </article>
        ))}
      </section>

      {/* Daftar Cluster Aktif dari Database */}
      <section aria-label="Daftar Cluster Aktif" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-brand-secondary-text">
              Data Langsung dari Inventaris Aktif
            </p>
            <h2 className="mt-1 text-[24px] sm:text-[28px] font-extrabold text-ink-primary">
              Cluster &amp; Gedung Aktif ({clusters.length})
            </h2>
          </div>
          <Link
            href="/pencarian-pintar"
            className="min-h-[48px] px-5 rounded-pill bg-brand-secondary-soft hover:bg-brand-secondary/20 text-brand-secondary-text text-[15px] font-semibold inline-flex items-center justify-center gap-2 shrink-0 transition-colors duration-150"
          >
            <AppIcon name="sparkles" size={18} />
            <span>Bantu Pilihkan via Smart Finder</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {clusters.map((cluster) => {
            const priceLabel =
              cluster.minPrice === cluster.maxPrice
                ? formatRupiahHuman(cluster.minPrice)
                : `${formatRupiahHuman(cluster.minPrice)} – ${formatRupiahHuman(cluster.maxPrice)}`;

            return (
              <article
                key={`${cluster.area}-${cluster.clusterName}`}
                className="bg-surface rounded-[22px] border border-line-subtle shadow-card p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-3 py-1 rounded-sm bg-brand-primary text-ink-inverse text-[12px] font-bold">
                      {cluster.area}
                    </span>
                    <span className="text-[13px] font-bold text-brand-secondary-text tabular-nums">
                      {cluster.availableCount} Unit Tersedia
                    </span>
                  </div>

                  <div>
                    <h3 className="text-[20px] font-bold text-ink-primary leading-snug">
                      {cluster.clusterName}
                    </h3>
                    <p className="mt-1 text-[17px] font-semibold text-brand-secondary-text tabular-nums">
                      {priceLabel}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {cluster.categories.map((cat) => (
                      <span
                        key={cat}
                        className="px-2.5 py-1 rounded-sm bg-surface-subtle text-ink-secondary text-[12px] font-bold"
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-line-subtle flex flex-col sm:flex-row gap-2">
                  <Link
                    href={`/?q=${encodeURIComponent(cluster.clusterName)}&area=${encodeURIComponent(cluster.area)}`}
                    className="flex-1 min-h-[48px] px-4 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-150"
                  >
                    <span>Lihat Unit di Cluster Ini</span>
                    <AppIcon name="arrow-right" size={16} />
                  </Link>

                  <Link
                    href={`/peta?area=${encodeURIComponent(cluster.area)}`}
                    className="min-h-[48px] px-4 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-150"
                  >
                    <AppIcon name="map" size={16} />
                    <span>Lihat di Peta</span>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
