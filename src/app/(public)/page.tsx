import { CatalogClient } from '@/components/CatalogClient';
import { parsePropertyFilters, queryProperties } from '@/lib/properties';

interface HomePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const rawParams = await searchParams;
  const parsed = parsePropertyFilters(rawParams);

  const filters = parsed.success
    ? parsed.data
    : {
        facilities: [],
        sort: 'newest' as const,
        page: 1,
        limit: 9,
      };

  const initialResult = await queryProperties(filters);

  return <CatalogClient initialResult={initialResult} />;
}
