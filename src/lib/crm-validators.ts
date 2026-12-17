import { z } from 'zod';
import { PROPERTY_AREAS } from '@/lib/properties';
import {
  isValidYmdDate,
  optionalPhoneFieldSchema,
  phoneFieldSchema,
  SURVEY_STATUSES,
  SURVEY_TIME_SLOTS,
} from '@/lib/validators';

export const CRM_STAGES = [
  'New Lead',
  'Contacted',
  'Interested',
  'Survey Scheduled',
  'Negotiation',
  'Closed',
  'Lost',
] as const;

export type CrmStage = (typeof CRM_STAGES)[number];

export const CRM_LOST_REASONS = [
  'Harga terlalu tinggi',
  'Lokasi/fasilitas kurang cocok',
  'Tidak merespons',
  'Menunda pembelian',
  'Beli di tempat lain',
  'Lainnya',
] as const;

export type CrmLostReason = (typeof CRM_LOST_REASONS)[number];

export const CRM_LEAD_SOURCES = [
  'Pertanyaan Cepat',
  'Chatbot AI',
  'Survei Web',
  'Manual',
] as const;

export type CrmLeadSource = (typeof CRM_LEAD_SOURCES)[number];

export const HOTSPOT_CATEGORIES = [
  'Mal & Kuliner',
  'Sekolah',
  'Rumah Sakit',
  'Akses Tol',
] as const;

export type HotspotCategory = (typeof HOTSPOT_CATEGORIES)[number];

const optionalId = z
  .string()
  .trim()
  .max(64)
  .nullable()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null));

const optionalNotes = z
  .string()
  .trim()
  .max(1500, 'Catatan maksimal 1.500 karakter.')
  .nullable()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null));

const optionalDealValue = z.preprocess(
  (val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    if (typeof val === 'bigint') return Number(val);
    if (typeof val === 'string') {
      const digits = val.replace(/\D/g, '');
      return digits ? Number(digits) : null;
    }
    return val;
  },
  z
    .number({ message: 'Nilai transaksi harus berupa angka Rupiah.' })
    .int('Nilai transaksi harus bilangan bulat Rupiah.')
    .min(1_000_000, 'Nilai transaksi minimal Rp 1 Juta.')
    .max(1_000_000_000_000, 'Nilai transaksi melebihi batas maksimum.')
    .nullable()
    .optional(),
);

export const crmLeadCreateSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(2, 'Nama prospek minimal 2 karakter.')
    .max(100, 'Nama prospek maksimal 100 karakter.'),
  customerPhone: phoneFieldSchema,
  propertyId: optionalId,
  agentId: optionalId,
  source: z.enum(CRM_LEAD_SOURCES).default('Manual'),
  topic: z
    .string()
    .trim()
    .max(120, 'Topik maksimal 120 karakter.')
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  notes: optionalNotes,
  stage: z.enum(CRM_STAGES).default('New Lead'),
});

export type CrmLeadCreateInput = z.infer<typeof crmLeadCreateSchema>;

export const crmLeadUpdateSchema = z
  .object({
    stage: z.enum(CRM_STAGES).optional(),
    agentId: optionalId,
    topic: z
      .string()
      .trim()
      .max(120)
      .nullable()
      .optional()
      .transform((val) =>
        val === undefined ? undefined : val && val.length > 0 ? val : null,
      ),
    notes: z
      .string()
      .trim()
      .max(1500)
      .nullable()
      .optional()
      .transform((val) =>
        val === undefined ? undefined : val && val.length > 0 ? val : null,
      ),
    lostReason: z
      .string()
      .trim()
      .max(120)
      .nullable()
      .optional()
      .transform((val) =>
        val === undefined ? undefined : val && val.length > 0 ? val : null,
      ),
    dealValue: optionalDealValue,
  })
  .refine(
    (val) =>
      val.stage !== undefined ||
      val.agentId !== undefined ||
      val.topic !== undefined ||
      val.notes !== undefined ||
      val.lostReason !== undefined ||
      val.dealValue !== undefined,
    'Minimal satu perubahan wajib dikirimkan.',
  );

export const crmSurveyCreateSchema = z.object({
  propertyId: z
    .string()
    .trim()
    .min(1, 'Pilih unit properti untuk survei.')
    .max(64),
  customerName: z
    .string()
    .trim()
    .min(2, 'Nama pelanggan minimal 2 karakter.')
    .max(100),
  customerPhone: phoneFieldSchema,
  surveyDate: z
    .string()
    .trim()
    .refine(isValidYmdDate, 'Format tanggal survei harus YYYY-MM-DD valid.'),
  surveyTime: z.enum(SURVEY_TIME_SLOTS, {
    message: 'Pilih salah satu jam survei resmi.',
  }),
  status: z.enum(SURVEY_STATUSES).default('Dikonfirmasi'),
  agentId: optionalId,
  notes: optionalNotes,
});

export const crmSurveyUpdateSchema = z
  .object({
    status: z.enum(SURVEY_STATUSES).optional(),
    surveyDate: z
      .string()
      .trim()
      .refine(isValidYmdDate, 'Tanggal survei tidak valid.')
      .optional(),
    surveyTime: z.enum(SURVEY_TIME_SLOTS).optional(),
    agentId: optionalId,
    notes: z
      .string()
      .trim()
      .max(1500)
      .nullable()
      .optional()
      .transform((val) =>
        val === undefined ? undefined : val && val.length > 0 ? val : null,
      ),
  })
  .refine(
    (val) =>
      val.status !== undefined ||
      val.surveyDate !== undefined ||
      val.surveyTime !== undefined ||
      val.agentId !== undefined ||
      val.notes !== undefined,
    'Minimal satu field pembaruan survei diperlukan.',
  );

export const adminHotspotCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Nama hotspot minimal 2 karakter.')
    .max(120, 'Nama hotspot maksimal 120 karakter.'),
  category: z.enum(HOTSPOT_CATEGORIES, {
    message: 'Pilih kategori hotspot resmi.',
  }),
  area: z.enum(PROPERTY_AREAS, {
    message: 'Pilih kawasan PIK 1 atau PIK 2.',
  }),
  latitude: z.coerce
    .number({ message: 'Latitude wajib berupa angka.' })
    .min(-6.35, 'Latitude di luar koridor PIK / Jakarta Utara.')
    .max(-5.9, 'Latitude di luar koridor PIK / Jakarta Utara.'),
  longitude: z.coerce
    .number({ message: 'Longitude wajib berupa angka.' })
    .min(106.55, 'Longitude di luar koridor PIK / Jakarta Utara.')
    .max(106.95, 'Longitude di luar koridor PIK / Jakarta Utara.'),
});

export const adminSettingsUpdateSchema = z.object({
  brand_name: z
    .string()
    .trim()
    .min(2, 'Nama brand minimal 2 karakter.')
    .max(60, 'Nama brand maksimal 60 karakter.'),
  brand_logo_url: z
    .string()
    .trim()
    .max(600, 'URL logo terlalu panjang.')
    .default('')
    .refine(
      (url) =>
        url === '' || url.startsWith('https://') || url.startsWith('/uploads/'),
      'URL logo harus kosong, diawali https://, atau hasil unggahan resmi.',
    ),
  admin_wa_number: phoneFieldSchema,
  cs_wa_number: phoneFieldSchema,
});

export const adminAgentCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Nama agen minimal 2 karakter.')
    .max(100, 'Nama agen maksimal 100 karakter.'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Masukkan alamat email agen yang valid.')
    .max(160),
  phone: optionalPhoneFieldSchema,
  password: z
    .string()
    .min(8, 'Kata sandi awal minimal 8 karakter.')
    .max(128, 'Kata sandi maksimal 128 karakter.'),
});

export const adminAgentUpdateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Nama minimal 2 karakter.')
      .max(100, 'Nama maksimal 100 karakter.')
      .optional(),
    phone: optionalPhoneFieldSchema,
    password: z
      .string()
      .max(128)
      .optional()
      .transform((val) => (val && val.length > 0 ? val : undefined))
      .refine(
        (val) => val === undefined || val.length >= 8,
        'Kata sandi baru minimal 8 karakter.',
      ),
    role: z.enum(['customer', 'agen', 'admin']).optional(),
  })
  .refine(
    (val) =>
      val.name !== undefined ||
      val.phone !== undefined ||
      val.password !== undefined ||
      val.role !== undefined,
    'Minimal satu perubahan akun wajib diisi.',
  );
