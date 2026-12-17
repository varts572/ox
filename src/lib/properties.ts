import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { parseExtraSpecs, serializeProperty, type PropertyExtraSpecs } from '@/lib/format';
import { prisma } from '@/lib/prisma';

export const PROPERTY_AREAS = ['PIK 1', 'PIK 2'] as const;
export type PropertyArea = (typeof PROPERTY_AREAS)[number];

export const PROPERTY_CATEGORIES = [
  'Rumah',
  'Apartemen',
  'Ruko',
  'Gudang',
  'Rukan',
  'Kavling',
] as const;
export type PropertyCategory = (typeof PROPERTY_CATEGORIES)[number];

export const PROPERTY_STATUSES = ['Tersedia', 'Terjual'] as const;
export type PropertyStatus = (typeof PROPERTY_STATUSES)[number];

export const PROPERTY_SORTS = ['newest', 'price_asc', 'price_desc'] as const;
export type PropertySort = (typeof PROPERTY_SORTS)[number];

export const FACILITY_FILTER_OPTIONS = [
  'Keamanan 24 Jam',
  'Carport',
  'Kolam Renang',
  'Clubhouse',
  'Lift',
  'Bebas Banjir',
  'Kontainer 40ft',
  'SHM',
] as const;

export interface CatalogProperty {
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
  metaTitle?: string | null;
  metaDescription?: string | null;
  extraSpecs?: PropertyExtraSpecs | null;
  facilities: string[];
  images: string[];
  latitude: number;
  longitude: number;
  agentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PropertyFilterParams {
  q?: string;
  area?: PropertyArea;
  category?: PropertyCategory;
  status?: PropertyStatus;
  minPrice?: number;
  maxPrice?: number;
  minLand?: number;
  minBuilding?: number;
  floors?: number;
  bedrooms?: number;
  bathrooms?: number;
  condition?: string;
  facilities: string[];
  sort: PropertySort;
  page: number;
  limit: number;
}

export interface PropertyQueryResult {
  items: CatalogProperty[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  filters: PropertyFilterParams;
}

const optionalPositiveInt = z.preprocess(
  (val) => {
    if (val === undefined || val === null || val === '') return undefined;
    const num = Number(val);
    return Number.isFinite(num) ? Math.floor(num) : val;
  },
  z.number().int().min(0).max(1_000_000_000_000).optional(),
);

const optionalTrimmedString = z.preprocess(
  (val) => {
    if (typeof val !== 'string') return undefined;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  },
  z.string().max(120).optional(),
);

const filterSchema = z.object({
  q: optionalTrimmedString,
  area: z.preprocess(
    (val) => (val === '' || val === 'all' ? undefined : val),
    z.enum(PROPERTY_AREAS).optional(),
  ),
  category: z.preprocess(
    (val) => (val === '' || val === 'all' ? undefined : val),
    z.enum(PROPERTY_CATEGORIES).optional(),
  ),
  status: z.preprocess(
    (val) => (val === '' || val === 'all' ? undefined : val),
    z.enum(PROPERTY_STATUSES).optional(),
  ),
  minPrice: optionalPositiveInt,
  maxPrice: optionalPositiveInt,
  minLand: optionalPositiveInt,
  minBuilding: optionalPositiveInt,
  floors: optionalPositiveInt,
  bedrooms: optionalPositiveInt,
  bathrooms: optionalPositiveInt,
  condition: optionalTrimmedString,
  facilities: z
    .array(z.string().trim().min(1).max(80))
    .max(12)
    .default([]),
  sort: z.preprocess(
    (val) => (val === '' || val === undefined ? 'newest' : val),
    z.enum(PROPERTY_SORTS).default('newest'),
  ),
  page: z.preprocess(
    (val) => {
      if (val === undefined || val === null || val === '') return 1;
      const num = Number(val);
      return Number.isFinite(num) ? Math.max(1, Math.floor(num)) : 1;
    },
    z.number().int().min(1).max(500).default(1),
  ),
  limit: z.preprocess(
    (val) => {
      if (val === undefined || val === null || val === '') return 9;
      const num = Number(val);
      return Number.isFinite(num) ? Math.min(24, Math.max(1, Math.floor(num))) : 9;
    },
    z.number().int().min(1).max(24).default(9),
  ),
});

function pickFirst(
  value: string | string[] | undefined,
): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function parseFacilitiesInput(
  value: string | string[] | undefined,
): string[] {
  if (!value) return [];
  const rawList = Array.isArray(value) ? value : [value];
  const items = rawList
    .flatMap((entry) => entry.split(','))
    .map((entry) => entry.trim())
    .filter(Boolean);
  return Array.from(new Set(items)).slice(0, 12);
}

export function parsePropertyFilters(
  raw: Record<string, string | string[] | undefined> | URLSearchParams,
): { success: true; data: PropertyFilterParams } | { success: false; error: string } {
  const getSingle = (key: string): string | undefined => {
    if (raw instanceof URLSearchParams) {
      return raw.get(key) ?? undefined;
    }
    return pickFirst(raw[key]);
  };

  const getFacilities = (): string[] => {
    if (raw instanceof URLSearchParams) {
      return parseFacilitiesInput(raw.getAll('facilities'));
    }
    return parseFacilitiesInput(raw.facilities);
  };

  const parsed = filterSchema.safeParse({
    q: getSingle('q'),
    area: getSingle('area'),
    category: getSingle('category'),
    status: getSingle('status'),
    minPrice: getSingle('minPrice'),
    maxPrice: getSingle('maxPrice'),
    minLand: getSingle('minLand'),
    minBuilding: getSingle('minBuilding'),
    floors: getSingle('floors'),
    bedrooms: getSingle('bedrooms'),
    bathrooms: getSingle('bathrooms'),
    condition: getSingle('condition'),
    facilities: getFacilities(),
    sort: getSingle('sort'),
    page: getSingle('page'),
    limit: getSingle('limit'),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Parameter filter properti tidak valid.',
    };
  }

  const data = parsed.data;
  if (
    data.minPrice !== undefined &&
    data.maxPrice !== undefined &&
    data.minPrice > data.maxPrice
  ) {
    return {
      success: true,
      data: {
        ...data,
        minPrice: data.maxPrice,
        maxPrice: data.minPrice,
      },
    };
  }

  return { success: true, data };
}

export function filtersToSearchParams(filters: Partial<PropertyFilterParams>): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.q) params.set('q', filters.q);
  if (filters.area) params.set('area', filters.area);
  if (filters.category) params.set('category', filters.category);
  if (filters.status) params.set('status', filters.status);
  if (filters.minPrice !== undefined) params.set('minPrice', String(filters.minPrice));
  if (filters.maxPrice !== undefined) params.set('maxPrice', String(filters.maxPrice));
  if (filters.minLand !== undefined) params.set('minLand', String(filters.minLand));
  if (filters.minBuilding !== undefined) params.set('minBuilding', String(filters.minBuilding));
  if (filters.floors !== undefined) params.set('floors', String(filters.floors));
  if (filters.bedrooms !== undefined) params.set('bedrooms', String(filters.bedrooms));
  if (filters.bathrooms !== undefined) params.set('bathrooms', String(filters.bathrooms));
  if (filters.condition) params.set('condition', filters.condition);
  if (filters.facilities && filters.facilities.length > 0) {
    params.set('facilities', filters.facilities.join(','));
  }
  if (filters.sort && filters.sort !== 'newest') params.set('sort', filters.sort);
  if (filters.page && filters.page > 1) params.set('page', String(filters.page));
  if (filters.limit && filters.limit !== 9) params.set('limit', String(filters.limit));

  return params;
}

function buildWhereClause(filters: PropertyFilterParams): Prisma.PropertyWhereInput {
  const andConditions: Prisma.PropertyWhereInput[] = [];

  if (filters.q) {
    andConditions.push({
      OR: [
        { title: { contains: filters.q, mode: 'insensitive' } },
        { clusterName: { contains: filters.q, mode: 'insensitive' } },
        { description: { contains: filters.q, mode: 'insensitive' } },
        { area: { contains: filters.q, mode: 'insensitive' } },
        { category: { contains: filters.q, mode: 'insensitive' } },
      ],
    });
  }

  if (filters.area) {
    andConditions.push({ area: filters.area });
  }

  if (filters.category) {
    andConditions.push({ category: filters.category });
  }

  if (filters.status) {
    andConditions.push({ status: filters.status });
  }

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    const priceFilter: Prisma.BigIntFilter = {};
    if (filters.minPrice !== undefined) priceFilter.gte = BigInt(filters.minPrice);
    if (filters.maxPrice !== undefined) priceFilter.lte = BigInt(filters.maxPrice);
    andConditions.push({ price: priceFilter });
  }

  if (filters.minLand !== undefined) {
    andConditions.push({ landArea: { gte: filters.minLand } });
  }

  if (filters.minBuilding !== undefined) {
    andConditions.push({ buildingArea: { gte: filters.minBuilding } });
  }

  if (filters.floors !== undefined) {
    andConditions.push({ floors: { gte: filters.floors } });
  }

  if (filters.bedrooms !== undefined) {
    andConditions.push({ bedrooms: { gte: filters.bedrooms } });
  }

  if (filters.bathrooms !== undefined) {
    andConditions.push({ bathrooms: { gte: filters.bathrooms } });
  }

  if (filters.condition) {
    andConditions.push({
      condition: { contains: filters.condition, mode: 'insensitive' },
    });
  }

  return andConditions.length > 0 ? { AND: andConditions } : {};
}

function buildOrderBy(
  sort: PropertySort,
): Prisma.PropertyOrderByWithRelationInput[] {
  switch (sort) {
    case 'price_asc':
      return [{ price: 'asc' }, { createdAt: 'desc' }];
    case 'price_desc':
      return [{ price: 'desc' }, { createdAt: 'desc' }];
    case 'newest':
    default:
      return [{ createdAt: 'desc' }];
  }
}

export async function queryProperties(
  filters: PropertyFilterParams,
): Promise<PropertyQueryResult> {
  let where = buildWhereClause(filters);

  // Filter fasilitas secara partial & case-insensitive di atas JSON array tanpa raw SQL
  if (filters.facilities.length > 0) {
    const candidates = await prisma.property.findMany({
      where,
      select: { id: true, facilities: true },
    });

    const targets = filters.facilities.map((f) => f.toLowerCase());
    const matchedIds = candidates
      .filter((row) => {
        const list = Array.isArray(row.facilities)
          ? row.facilities
              .filter((item): item is string => typeof item === 'string')
              .map((item) => item.toLowerCase())
          : [];
        return targets.every((target) =>
          list.some((item) => item.includes(target)),
        );
      })
      .map((row) => row.id);

    where = {
      ...where,
      id: { in: matchedIds },
    };
  }

  const orderBy = buildOrderBy(filters.sort);
  const skip = (filters.page - 1) * filters.limit;

  const [total, rows] = await Promise.all([
    prisma.property.count({ where }),
    prisma.property.findMany({
      where,
      orderBy,
      skip,
      take: filters.limit,
    }),
  ]);

  const items: CatalogProperty[] = rows.map((row) => {
    const serialized = serializeProperty(row);
    return {
      ...serialized,
      metaTitle: row.metaTitle ?? null,
      metaDescription: row.metaDescription ?? null,
      extraSpecs: parseExtraSpecs(row.extraSpecs),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  });

  const totalPages = Math.max(1, Math.ceil(total / filters.limit));

  return {
    items,
    total,
    page: Math.min(filters.page, totalPages),
    limit: filters.limit,
    totalPages,
    filters,
  };
}
