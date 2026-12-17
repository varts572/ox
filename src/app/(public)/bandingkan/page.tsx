import type { Metadata } from 'next';
import { CompareClient } from '@/components/CompareClient';
import { queryProperties } from '@/lib/properties';

export const metadata: Metadata = {
  title: 'Bandingkan Properti & AI Comparator',
  description:
    'Bandingkan hingga 3 unit properti PIK 1 dan PIK 2 berdampingan dengan analisis objektif AI Comparator dan indikator Nilai Terbaik.',
};

export default async function ComparePage() {
  const result = await queryProperties({
    facilities: [],
    sort: 'newest',
    page: 1,
    limit: 24,
  });

  return <CompareClient allProperties={result.items} />;
}
