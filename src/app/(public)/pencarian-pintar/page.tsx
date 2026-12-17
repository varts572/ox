import type { Metadata } from 'next';
import { SmartFinderClient } from '@/components/SmartFinderClient';
import { queryProperties } from '@/lib/properties';

export const metadata: Metadata = {
  title: 'Smart Property Finder — Pencarian Pintar PIK 1 & 2',
  description:
    'Temukan properti PIK 1 dan PIK 2 paling cocok dengan kebutuhan Anda dalam 6 langkah visual tanpa perlu login.',
};

export default async function SmartFinderPage() {
  const result = await queryProperties({
    facilities: [],
    sort: 'newest',
    page: 1,
    limit: 24,
  });

  return <SmartFinderClient properties={result.items} />;
}
