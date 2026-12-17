import type { Metadata } from 'next';
import { MapExplorerClient } from '@/components/MapExplorerClient';
import { prisma } from '@/lib/prisma';
import { parsePropertyFilters, queryProperties } from '@/lib/properties';

export const metadata: Metadata = {
  title: 'Peta Properti Interaktif PIK 1 & PIK 2',
  description:
    'Jelajahi lokasi properti, kisaran harga, dan hotspot fasilitas sekitar PIK 1 dan PIK 2 melalui peta interaktif.',
};

interface MapPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function MapPage({ searchParams }: MapPageProps) {
  const rawParams = await searchParams;
  const parsed = parsePropertyFilters({
    ...rawParams,
    limit: '24',
    page: '1',
  });

  const filters = parsed.success
    ? parsed.data
    : {
        facilities: [],
        sort: 'newest' as const,
        page: 1,
        limit: 24,
      };

  const [propertyResult, hotspots] = await Promise.all([
    queryProperties(filters),
    prisma.hotspot.findMany({
      orderBy: [{ area: 'asc' }, { name: 'asc' }],
    }),
  ]);

  return (
    <MapExplorerClient
      initialProperties={propertyResult.items}
      hotspots={hotspots}
      initialFilters={filters}
    />
  );
}
