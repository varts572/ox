import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PropertyDetailClient } from '@/components/PropertyDetailClient';
import { formatRupiahHuman } from '@/lib/format';
import { getPropertyBySlug } from '@/lib/property-detail';
import { buildPropertyJsonLd, serializeSafeJsonLd } from '@/lib/seo-jsonld';
import { getSiteSettings } from '@/lib/settings';

interface PropertyDetailPageProps {
  params: Promise<{ slug: string }>;
}

function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  return configured ? configured.replace(/\/$/, '') : 'http://localhost:3000';
}

export async function generateMetadata({
  params,
}: PropertyDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const [property, settings] = await Promise.all([
    getPropertyBySlug(slug),
    getSiteSettings(),
  ]);

  if (!property) {
    return {
      title: 'Properti Tidak Ditemukan',
      description: 'Unit properti yang Anda cari tidak tersedia atau telah dipindahkan.',
    };
  }

  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/properti/${property.slug}`;
  const humanPrice = formatRupiahHuman(property.price);
  const customMetaTitle = property.metaTitle?.trim();
  const customMetaDesc = property.metaDescription?.trim();
  const ogTitle = customMetaTitle || `${property.title} — ${humanPrice}`;
  const ogDescription =
    customMetaDesc ||
    `${property.category} di ${property.clusterName}, ${property.area}. Harga ${humanPrice}, LT ${property.landArea} m². ${property.description.slice(0, 140)}`;
  const primaryImage = property.images[0];

  return {
    title: customMetaTitle || `${property.title} (${humanPrice})`,
    description: ogDescription,
    alternates: {
      canonical: pageUrl,
    },
    openGraph: {
      title: ogTitle,
      description: ogDescription,
      url: pageUrl,
      siteName: `${settings.brand_name} PIK 1 & 2`,
      locale: 'id_ID',
      type: 'website',
      images: primaryImage
        ? [
            {
              url: primaryImage,
              width: 1200,
              height: 630,
              alt: property.title,
            },
          ]
        : [],
    },
    twitter: {
      card: 'summary_large_image',
      title: ogTitle,
      description: ogDescription,
      images: primaryImage ? [primaryImage] : [],
    },
  };
}

export default async function PropertyDetailPage({
  params,
}: PropertyDetailPageProps) {
  const { slug } = await params;
  const [property, settings] = await Promise.all([
    getPropertyBySlug(slug),
    getSiteSettings(),
  ]);

  if (!property) {
    notFound();
  }

  const siteUrl = getSiteUrl();
  const jsonLd = buildPropertyJsonLd(property, siteUrl, settings.brand_name);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeSafeJsonLd(jsonLd) }}
      />
      <PropertyDetailClient
        property={property}
        settings={settings}
        siteUrl={siteUrl}
      />
    </>
  );
}
