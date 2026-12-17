import type { Metadata } from 'next';
import {
  AdminUsersHotspotsClient,
  type AdminHotspotItem,
  type AdminUserItem,
} from '@/components/AdminUsersHotspotsClient';
import { requirePageRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';

export const metadata: Metadata = {
  title: 'Pengguna Opt-In & Hotspot — Admin',
};

export default async function AdminUsersHotspotsPage() {
  const currentUser = await requirePageRole(['admin'], '/admin/pengguna');

  const [userRows, hotspotRows] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        promoOptIn: true,
        createdAt: true,
        _count: {
          select: {
            customerSurveys: true,
            favorites: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 300,
    }),
    prisma.hotspot.findMany({
      include: {
        _count: {
          select: { properties: true },
        },
      },
      orderBy: [{ area: 'asc' }, { category: 'asc' }, { name: 'asc' }],
    }),
  ]);

  const initialUsers: AdminUserItem[] = userRows.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    promoOptIn: u.promoOptIn,
    createdAt: u.createdAt.toISOString(),
    surveyCount: u._count.customerSurveys,
    favoriteCount: u._count.favorites,
  }));

  const initialHotspots: AdminHotspotItem[] = hotspotRows.map((h) => ({
    id: h.id,
    name: h.name,
    category: h.category,
    area: h.area,
    latitude: h.latitude,
    longitude: h.longitude,
    propertyCount: h._count.properties,
  }));

  return (
    <AdminUsersHotspotsClient
      currentUserId={currentUser.id}
      initialUsers={initialUsers}
      initialHotspots={initialHotspots}
    />
  );
}
