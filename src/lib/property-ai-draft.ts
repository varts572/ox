import { z } from 'zod';
import { formatRupiahHuman } from '@/lib/format';
import { PROPERTY_AREAS, PROPERTY_CATEGORIES } from '@/lib/properties';

const nullableInt = z.preprocess(
  (val) => {
    if (val === undefined || val === null || val === '') return null;
    const n = Number(val);
    return Number.isFinite(n) ? Math.floor(n) : null;
  },
  z.number().int().min(0).max(100_000).nullable(),
);

export const propertyAiDraftInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Isi Judul Properti terlebih dahulu sebelum membuat draft AI.')
    .max(160),
  area: z.enum(PROPERTY_AREAS),
  clusterName: z
    .string()
    .trim()
    .min(2, 'Isi Nama Cluster / Gedung terlebih dahulu.')
    .max(120),
  category: z.enum(PROPERTY_CATEGORIES),
  price: z.coerce.number().min(0).default(0),
  landArea: z.coerce.number().int().min(10, 'Isi Luas Tanah minimal 10 m².').max(100_000),
  buildingArea: nullableInt.optional().default(null),
  floors: nullableInt.optional().default(null),
  bedrooms: nullableInt.optional().default(null),
  bathrooms: nullableInt.optional().default(null),
  condition: z.string().trim().max(100).default('Siap Huni'),
  extraSpecs: z
    .object({
      ceilingHeight: z.string().trim().max(40).optional(),
      accessRoad: z.string().trim().max(80).optional(),
      dimensions: z.string().trim().max(40).optional(),
      facing: z.string().trim().max(60).optional(),
      shape: z.string().trim().max(60).optional(),
    })
    .nullable()
    .optional(),
  facilities: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  hotspotNames: z.array(z.string().trim().min(1).max(100)).max(8).default([]),
});

export type PropertyAiDraftInput = z.infer<typeof propertyAiDraftInputSchema>;

export const propertyAiDraftOutputSchema = z.object({
  description: z.string().trim().min(180).max(700),
  metaTitle: z.string().trim().min(28).max(70),
  metaDescription: z.string().trim().min(105).max(175),
});

export interface PropertyAiDraftResult {
  description: string;
  metaTitle: string;
  metaDescription: string;
  source: 'ai' | 'deterministic-fallback';
}

export function buildPropertyDraftSystemPrompt(): string {
  return [
    'Anda adalah penulis editorial properti mewah (gaya Warm Quiet Luxury) untuk agensi properti Oxa Noble khusus PIK 1 dan PIK 2, Jakarta Utara.',
    'Target pembaca: pembeli mapan usia 45-65+ yang menyukai bahasa Indonesia formal-hangat, jernih, menenangkan, dan faktual (hindari huruf kapital berlebihan, tanda seru berlebihan, atau emoji).',
    'ATURAN KETAT:',
    '1. Gunakan HANYA fakta yang ada pada JSON input. DILARANG mengarang sertifikat SHM/HGB, fasilitas, arah hadap, atau jarak jika tidak tertulis di input.',
    '2. Kembalikan HANYA JSON valid dengan struktur persis:',
    '{"description":"250-500 karakter","metaTitle":"40-62 karakter","metaDescription":"125-155 karakter"}',
    '3. Pastikan panjang karakter setiap kolom benar-benar masuk dalam rentang target tersebut.',
  ].join('\n');
}

function clampTextLength(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > maxLen * 0.65 ? cut.slice(0, lastSpace) : cut).replace(/[,;:\-–—]+$/, '')}.`;
}

export function buildDeterministicPropertyDraft(
  input: PropertyAiDraftInput,
  brandName = 'Oxa Noble',
): PropertyAiDraftResult {
  const pricePhrase =
    input.price > 0 ? ` dengan harga penawaran ${formatRupiahHuman(input.price)}` : '';

  let specPhrase = `berdiri di atas lahan ${input.landArea} m²`;
  if (input.category === 'Kavling') {
    const extras = [
      input.extraSpecs?.dimensions ? `dimensi ${input.extraSpecs.dimensions}` : null,
      input.extraSpecs?.facing ? `hadap ${input.extraSpecs.facing}` : null,
      input.extraSpecs?.shape ? `bentuk ${input.extraSpecs.shape}` : null,
    ].filter(Boolean);
    specPhrase = `memiliki luas tanah ${input.landArea} m²${extras.length > 0 ? ` (${extras.join(', ')})` : ''}`;
  } else if (input.category === 'Gudang') {
    const extras = [
      input.extraSpecs?.ceilingHeight ? `plafon ${input.extraSpecs.ceilingHeight}` : null,
      input.extraSpecs?.accessRoad ? `akses ${input.extraSpecs.accessRoad}` : null,
    ].filter(Boolean);
    specPhrase = `memiliki luas tanah ${input.landArea} m² dan luas bangunan ${input.buildingArea ?? input.landArea} m²${extras.length > 0 ? ` dengan ${extras.join(' serta ')}` : ''}`;
  } else if (input.category === 'Ruko' || input.category === 'Rukan') {
    specPhrase = `terdiri dari ${input.floors ?? 3} lantai dengan luas tanah ${input.landArea} m² dan luas bangunan ${input.buildingArea ?? '-'} m²`;
  } else {
    const roomParts = [
      input.bedrooms !== null ? `${input.bedrooms} kamar tidur` : null,
      input.bathrooms !== null ? `${input.bathrooms} kamar mandi` : null,
    ].filter(Boolean);
    specPhrase = `menawarkan luas tanah ${input.landArea} m²${
      input.buildingArea ? ` dan bangunan ${input.buildingArea} m²` : ''
    }${roomParts.length > 0 ? ` dengan ${roomParts.join(' dan ')}` : ''}`;
  }

  const facilityPhrase =
    input.facilities.length > 0
      ? ` Unit ini dilengkapi ${input.facilities.slice(0, 4).join(', ')}.`
      : ' Tata ruang dirancang nyaman dengan lingkungan kawasan yang tertata rapi.';

  const hotspotPhrase =
    input.hotspotNames.length > 0
      ? ` Lokasinya memudahkan akses menuju ${input.hotspotNames.slice(0, 2).join(' dan ')}.`
      : ` Berada di koridor strategis ${input.area} yang mendukung kenyamanan aktivitas sehari-hari.`;

  const rawDescription = `${input.title} di ${input.clusterName}, ${input.area} hadir dalam kondisi ${input.condition || 'terawat'}${pricePhrase}. Properti kategori ${input.category} ini ${specPhrase}.${facilityPhrase}${hotspotPhrase} Hubungi tim konsultan ${brandName} untuk informasi detail dan pendampingan survei lokasi.`;
  const description = clampTextLength(rawDescription, 495);

  // Meta Title target 40-62 karakter
  let metaTitle = `${input.category} ${input.clusterName} ${input.area} — ${brandName}`;
  if (metaTitle.length < 42) {
    metaTitle = `${input.category} ${input.clusterName} ${input.area} LT ${input.landArea}m² | ${brandName}`;
  }
  if (metaTitle.length > 62) {
    metaTitle = clampTextLength(
      `${input.title} | ${brandName}`,
      62,
    ).replace(/\.$/, '');
  }

  // Meta Description target 125-155 karakter
  const rawMetaDesc = `${input.category} di ${input.clusterName}, ${input.area} (LT ${input.landArea} m², ${input.condition || 'Siap Huni'})${pricePhrase}. Jadwalkan survei resmi bersama konsultan ${brandName}.`;
  let metaDescription = clampTextLength(rawMetaDesc, 155);
  if (metaDescription.length < 125) {
    metaDescription = clampTextLength(
      `${rawMetaDesc.replace(/\.$/, '')} dengan informasi transparan dan lokasi terverifikasi di ${input.area}.`,
      155,
    );
  }

  return {
    description,
    metaTitle,
    metaDescription,
    source: 'deterministic-fallback',
  };
}
