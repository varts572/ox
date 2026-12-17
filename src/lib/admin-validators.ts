import { z } from 'zod';
import type { PropertyExtraSpecs } from '@/lib/format';
import {
  PROPERTY_AREAS,
  PROPERTY_CATEGORIES,
  PROPERTY_STATUSES,
} from '@/lib/properties';

export function slugifyText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 110);
}

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const km = 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(km * 10) / 10;
}

export function estimateDriveMinutes(distanceKm: number): number {
  return Math.max(3, Math.round((distanceKm / 26) * 60) + 2);
}

const nullablePositiveInt = z.preprocess(
  (val) => {
    if (val === undefined || val === null || val === '') return null;
    const num = Number(val);
    return Number.isFinite(num) ? Math.floor(num) : val;
  },
  z.number().int().min(0).max(100_000).nullable(),
);

const optionalNullableString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null));

const extraSpecsSchema = z
  .object({
    ceilingHeight: z.string().trim().max(40).optional(),
    accessRoad: z.string().trim().max(80).optional(),
    dimensions: z.string().trim().max(40).optional(),
    facing: z.string().trim().max(60).optional(),
    shape: z.string().trim().max(60).optional(),
  })
  .nullable()
  .optional();

const imageUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(600)
  .refine(
    (url) => url.startsWith('https://') || url.startsWith('/uploads/'),
    'URL gambar harus diawali https:// atau path upload valid.',
  );

export const adminPropertyInputSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(4, 'Judul properti minimal 4 karakter.')
      .max(160, 'Judul properti maksimal 160 karakter.'),
    slug: z
      .string()
      .trim()
      .max(120)
      .optional()
      .transform((val) => (val ? slugifyText(val) : '')),
    area: z.enum(PROPERTY_AREAS, {
      message: 'Pilih area PIK 1 atau PIK 2.',
    }),
    clusterName: z
      .string()
      .trim()
      .min(2, 'Nama cluster / gedung wajib diisi.')
      .max(120, 'Nama cluster maksimal 120 karakter.'),
    category: z.enum(PROPERTY_CATEGORIES, {
      message: 'Pilih salah satu dari 6 kategori properti.',
    }),
    status: z.enum(PROPERTY_STATUSES).default('Tersedia'),
    price: z.preprocess(
      (val) => {
        if (typeof val === 'bigint') return Number(val);
        if (typeof val === 'string') {
          const digits = val.replace(/\D/g, '');
          return digits ? Number(digits) : val;
        }
        return val;
      },
      z
        .number({ message: 'Harga wajib berupa angka Rupiah.' })
        .int('Harga harus berupa bilangan bulat Rupiah.')
        .min(50_000_000, 'Harga properti minimal Rp 50 Juta.')
        .max(1_000_000_000_000, 'Harga melebihi batas maksimum.'),
    ),
    landArea: z.coerce
      .number({ message: 'Luas tanah wajib diisi.' })
      .int('Luas tanah harus bilangan bulat.')
      .min(10, 'Luas tanah minimal 10 m².')
      .max(100_000, 'Luas tanah terlalu besar.'),
    buildingArea: nullablePositiveInt.optional().default(null),
    floors: nullablePositiveInt.optional().default(null),
    bedrooms: nullablePositiveInt.optional().default(null),
    bathrooms: nullablePositiveInt.optional().default(null),
    condition: z
      .string()
      .trim()
      .min(2, 'Kondisi unit wajib diisi.')
      .max(100, 'Kondisi unit maksimal 100 karakter.'),
    description: z
      .string()
      .trim()
      .min(20, 'Deskripsi properti minimal 20 karakter.')
      .max(4000, 'Deskripsi maksimal 4.000 karakter.'),
    metaTitle: optionalNullableString(120),
    metaDescription: optionalNullableString(320),
    extraSpecs: extraSpecsSchema,
    facilities: z
      .array(z.string().trim().min(1).max(80))
      .max(25)
      .default([])
      .transform((list) => Array.from(new Set(list))),
    images: z.array(imageUrlSchema).max(15).default([]),
    latitude: z.coerce
      .number({ message: 'Latitude wajib berupa angka.' })
      .min(-6.35, 'Latitude berada di luar koridor Jakarta Utara / PIK.')
      .max(-5.9, 'Latitude berada di luar koridor Jakarta Utara / PIK.'),
    longitude: z.coerce
      .number({ message: 'Longitude wajib berupa angka.' })
      .min(106.55, 'Longitude berada di luar koridor Jakarta Utara / PIK.')
      .max(106.95, 'Longitude berada di luar koridor Jakarta Utara / PIK.'),
    agentId: z
      .string()
      .trim()
      .max(64)
      .nullable()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    hotspotIds: z
      .array(z.string().trim().min(1).max(64))
      .max(12)
      .default([])
      .transform((ids) => Array.from(new Set(ids))),
  })
  .transform((data) => {
    const resolvedSlug = data.slug || slugifyText(`${data.title}-${data.area}`);

    let bedrooms = data.bedrooms;
    let bathrooms = data.bathrooms;
    let buildingArea = data.buildingArea;
    let floors = data.floors;
    let normalizedExtraSpecs: PropertyExtraSpecs | null = null;

    if (data.category === 'Gudang') {
      bedrooms = null;
      bathrooms = null;
      const spec: PropertyExtraSpecs = {};
      if (data.extraSpecs?.ceilingHeight) {
        spec.ceilingHeight = data.extraSpecs.ceilingHeight;
      }
      if (data.extraSpecs?.accessRoad) {
        spec.accessRoad = data.extraSpecs.accessRoad;
      }
      normalizedExtraSpecs = Object.keys(spec).length > 0 ? spec : null;
    } else if (data.category === 'Kavling') {
      bedrooms = null;
      bathrooms = null;
      buildingArea = null;
      floors = null;
      const spec: PropertyExtraSpecs = {};
      if (data.extraSpecs?.dimensions) {
        spec.dimensions = data.extraSpecs.dimensions;
      }
      if (data.extraSpecs?.facing) spec.facing = data.extraSpecs.facing;
      if (data.extraSpecs?.shape) spec.shape = data.extraSpecs.shape;
      normalizedExtraSpecs = Object.keys(spec).length > 0 ? spec : null;
    } else if (data.category === 'Ruko' || data.category === 'Rukan') {
      bedrooms = null;
    }

    return {
      ...data,
      slug: resolvedSlug,
      bedrooms,
      bathrooms,
      buildingArea,
      floors,
      metaTitle: data.metaTitle ?? null,
      metaDescription: data.metaDescription ?? null,
      extraSpecs: normalizedExtraSpecs,
    };
  });

export type AdminPropertyInput = z.infer<typeof adminPropertyInputSchema>;
