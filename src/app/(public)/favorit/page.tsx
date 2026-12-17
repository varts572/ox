import type { Metadata } from 'next';
import {
  FavoritesClient,
  type SavedFilterRecord,
} from '@/components/FavoritesClient';
import { getSessionUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  queryProperties,
  type PropertyFilterParams,
} from '@/lib/properties';

export const metadata: Metadata = {
  title: 'Favorit & Filter Tersimpan',
  description:
    'Lihat unit properti PIK 1 & PIK 2 favorit Anda serta filter pencarian tersimpan.',
};

export default async function FavoritesPage() {
  const [session, catalogResult] = await Promise.all([
    getSessionUser(),
    queryProperties({
      facilities: [],
      sort: 'newest',
      page: 1,
      limit: 24,
    }),
  ]);

  let initialDbFavoriteIds: string[] = [];
  let initialDbSavedFilters: SavedFilterRecord[] = [];

  if (session) {
    const [favRows, filterRows] = await Promise.all([
      prisma.favorite.findMany({
        where: { userId: session.id },
        select: { propertyId: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.savedFilter.findMany({
        where: { userId: session.id },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
    ]);

    initialDbFavoriteIds = favRows.map((row) => row.propertyId);
    initialDbSavedFilters = filterRows.map((row) => ({
      id: row.id,
      name: row.name,
      criteria: (row.criteria ?? {}) as Partial<PropertyFilterParams>,
      createdAt: row.createdAt.toISOString(),
      source: 'db',
    }));
  }

  return (
    <FavoritesClient
      isLoggedIn={Boolean(session)}
      allProperties={catalogResult.items}
      initialDbFavoriteIds={initialDbFavoriteIds}
      initialDbSavedFilters={initialDbSavedFilters}
    />
  );
}
