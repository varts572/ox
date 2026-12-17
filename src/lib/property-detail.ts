import { parseExtraSpecs, serializeProperty, type PropertyExtraSpecs } from '@/lib/format';
import type { MapHotspotItem } from '@/lib/map-config';
import { prisma } from '@/lib/prisma';

export interface PropertyHotspotDistance {
  distanceKm: number;
  driveMinutes: number;
  hotspot: MapHotspotItem;
}

export interface PropertyDetailData {
  id: string;
  title: string;
  slug: string;
  area: string;
  clusterName: string;
  category: string;
  status: string;
  price: number;
  landArea: number;
  buildingArea: number | null;
  floors: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  condition: string;
  description: string;
  metaTitle: string | null;
  metaDescription: string | null;
  extraSpecs: PropertyExtraSpecs | null;
  facilities: string[];
  images: string[];
  latitude: number;
  longitude: number;
  agentId: string | null;
  createdAt: string;
  updatedAt: string;
  agent: {
    id: string;
    name: string;
    phone: string | null;
  } | null;
  hotspots: PropertyHotspotDistance[];
}

export async function getPropertyBySlug(
  slug: string,
): Promise<PropertyDetailData | null> {
  const cleanSlug = slug.trim();
  if (!cleanSlug) return null;

  const row = await prisma.property.findUnique({
    where: { slug: cleanSlug },
    include: {
      agent: {
        select: {
          id: true,
          name: true,
          phone: true,
        },
      },
      hotspots: {
        include: {
          hotspot: true,
        },
        orderBy: {
          distanceKm: 'asc',
        },
      },
    },
  });

  if (!row) return null;

  const serialized = serializeProperty(row);

  return {
    id: serialized.id,
    title: serialized.title,
    slug: serialized.slug,
    area: serialized.area,
    clusterName: serialized.clusterName,
    category: serialized.category,
    status: serialized.status,
    price: serialized.price,
    landArea: serialized.landArea,
    buildingArea: serialized.buildingArea,
    floors: serialized.floors,
    bedrooms: serialized.bedrooms,
    bathrooms: serialized.bathrooms,
    condition: serialized.condition,
    description: serialized.description,
    metaTitle: row.metaTitle ?? null,
    metaDescription: row.metaDescription ?? null,
    extraSpecs: parseExtraSpecs(row.extraSpecs),
    facilities: serialized.facilities,
    images: serialized.images,
    latitude: serialized.latitude,
    longitude: serialized.longitude,
    agentId: serialized.agentId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    agent: row.agent,
    hotspots: row.hotspots.map((rel) => ({
      distanceKm: rel.distanceKm,
      driveMinutes: rel.driveMinutes,
      hotspot: {
        id: rel.hotspot.id,
        name: rel.hotspot.name,
        category: rel.hotspot.category,
        area: rel.hotspot.area,
        latitude: rel.hotspot.latitude,
        longitude: rel.hotspot.longitude,
      },
    })),
  };
}
