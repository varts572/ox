import type { PropertyDetailData } from '@/lib/property-detail';

export function serializeSafeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export function buildPropertyJsonLd(
  property: PropertyDetailData,
  siteUrl: string,
  brandName: string,
): Record<string, unknown> {
  const cleanBase = siteUrl.replace(/\/$/, '');
  const pageUrl = `${cleanBase}/properti/${property.slug}`;
  const availability =
    property.status === 'Tersedia'
      ? 'https://schema.org/InStock'
      : 'https://schema.org/SoldOut';

  const listingNode: Record<string, unknown> = {
    '@type': 'RealEstateListing',
    '@id': `${pageUrl}#listing`,
    name: property.metaTitle?.trim() || property.title,
    description: property.metaDescription?.trim() || property.description,
    url: pageUrl,
    datePosted: property.createdAt,
    dateModified: property.updatedAt,
    image: property.images.length > 0 ? property.images : undefined,
    offers: {
      '@type': 'Offer',
      price: property.price,
      priceCurrency: 'IDR',
      availability,
      url: pageUrl,
      seller: {
        '@type': 'RealEstateAgent',
        name: `${brandName} PIK 1 & 2`,
        url: cleanBase,
      },
    },
    address: {
      '@type': 'PostalAddress',
      streetAddress: property.clusterName,
      addressLocality: `${property.area}, Jakarta Utara`,
      addressRegion: 'DKI Jakarta',
      addressCountry: 'ID',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: property.latitude,
      longitude: property.longitude,
    },
    lotSize: {
      '@type': 'QuantitativeValue',
      value: property.landArea,
      unitCode: 'MTK',
    },
  };

  if (property.buildingArea && property.category !== 'Kavling') {
    listingNode.floorSize = {
      '@type': 'QuantitativeValue',
      value: property.buildingArea,
      unitCode: 'MTK',
    };
  }

  if (property.bedrooms !== null && (property.category === 'Rumah' || property.category === 'Apartemen')) {
    listingNode.numberOfBedrooms = property.bedrooms;
  }

  if (property.bathrooms !== null && property.category !== 'Gudang' && property.category !== 'Kavling') {
    listingNode.numberOfBathroomsTotal = property.bathrooms;
  }

  const breadcrumbNode = {
    '@type': 'BreadcrumbList',
    '@id': `${pageUrl}#breadcrumb`,
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Katalog Properti',
        item: `${cleanBase}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: property.area,
        item: `${cleanBase}/?area=${encodeURIComponent(property.area)}`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: property.category,
        item: `${cleanBase}/?category=${encodeURIComponent(property.category)}`,
      },
      {
        '@type': 'ListItem',
        position: 4,
        name: property.title,
        item: pageUrl,
      },
    ],
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [listingNode, breadcrumbNode],
  };
}
