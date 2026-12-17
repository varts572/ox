import { z } from 'zod';
import { normalizeIndonesianPhone } from '@/lib/format';

export const QUICK_INQUIRY_TOPICS = [
  'Minta Brosur & Denah',
  'Tanya Harga Net',
  'Cek Legalitas & Sertifikat',
  'Tanya Kondisi & Fasilitas Unit',
] as const;

export const PUBLIC_LEAD_SOURCES = ['Pertanyaan Cepat', 'Chatbot AI'] as const;

export const SURVEY_TIME_SLOTS = [
  '09:00 WIB',
  '11:00 WIB',
  '14:00 WIB',
  '16:00 WIB',
] as const;

export type SurveyTimeSlot = (typeof SURVEY_TIME_SLOTS)[number];

export const SURVEY_STATUSES = [
  'Menunggu',
  'Dikonfirmasi',
  'Selesai',
  'Dibatalkan',
] as const;

export type SurveyStatus = (typeof SURVEY_STATUSES)[number];

export function getTodayJakartaYmd(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function isValidYmdDate(ymd: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
  const [yStr, mStr, dStr] = ymd.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function ymdToUtcMidnight(ymd: string): Date {
  const [yStr, mStr, dStr] = ymd.split('-');
  return new Date(Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr), 0, 0, 0));
}

export function formatIndonesianDate(dateOrIso: Date | string): string {
  const date = typeof dateOrIso === 'string' ? new Date(dateOrIso) : dateOrIso;
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function sanitizeRedirectPath(
  nextPath: string | null | undefined,
  fallback = '/akun',
): string {
  if (!nextPath) return fallback;
  const trimmed = nextPath.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    trimmed.includes('://')
  ) {
    return fallback;
  }
  return trimmed;
}

export const phoneFieldSchema = z
  .string()
  .trim()
  .min(8, 'Nomor WhatsApp minimal 8 digit.')
  .max(25, 'Nomor WhatsApp terlalu panjang.')
  .transform((val) => normalizeIndonesianPhone(val))
  .refine(
    (digits) => digits.length >= 10 && digits.length <= 15,
    'Masukkan nomor WhatsApp yang valid (contoh: 081234567890).',
  );

export const optionalPhoneFieldSchema = z
  .string()
  .trim()
  .max(25, 'Nomor WhatsApp terlalu panjang.')
  .optional()
  .transform((val) => {
    if (!val || val.trim().length === 0) return undefined;
    return normalizeIndonesianPhone(val);
  })
  .refine(
    (digits) =>
      digits === undefined || (digits.length >= 10 && digits.length <= 15),
    'Masukkan nomor WhatsApp yang valid (contoh: 081234567890).',
  );

export const publicLeadCreateSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(2, 'Nama lengkap minimal 2 karakter.')
    .max(100, 'Nama lengkap maksimal 100 karakter.'),
  customerPhone: phoneFieldSchema,
  propertyId: z.string().trim().min(1).max(64).optional(),
  source: z.enum(PUBLIC_LEAD_SOURCES).default('Pertanyaan Cepat'),
  topic: z
    .string()
    .trim()
    .min(2, 'Pilih topik pertanyaan terlebih dahulu.')
    .max(120, 'Topik maksimal 120 karakter.'),
  notes: z
    .string()
    .trim()
    .max(1000, 'Catatan maksimal 1.000 karakter.')
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
  utmSource: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
  utmCampaign: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
});

export type PublicLeadCreateInput = z.infer<typeof publicLeadCreateSchema>;

export const surveyCreateSchema = z.object({
  propertyId: z
    .string()
    .trim()
    .min(1, 'Unit properti wajib dipilih.')
    .max(64, 'ID properti tidak valid.'),
  customerName: z
    .string()
    .trim()
    .min(2, 'Nama lengkap minimal 2 karakter.')
    .max(100, 'Nama lengkap maksimal 100 karakter.'),
  customerPhone: phoneFieldSchema,
  surveyDate: z
    .string()
    .trim()
    .refine(isValidYmdDate, 'Pilih tanggal survei yang valid.')
    .refine(
      (ymd) => ymd >= getTodayJakartaYmd(),
      'Tanggal survei tidak boleh di masa lalu.',
    ),
  surveyTime: z.enum(SURVEY_TIME_SLOTS, {
    message: 'Pilih salah satu jam survei yang tersedia.',
  }),
  notes: z
    .string()
    .trim()
    .max(1000, 'Catatan maksimal 1.000 karakter.')
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
  utmSource: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
  utmCampaign: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
});

export type SurveyCreateInput = z.infer<typeof surveyCreateSchema>;

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Nama lengkap minimal 2 karakter.')
    .max(100, 'Nama lengkap maksimal 100 karakter.'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Masukkan alamat email yang valid.')
    .max(160, 'Alamat email terlalu panjang.'),
  phone: optionalPhoneFieldSchema,
  password: z
    .string()
    .min(8, 'Kata sandi minimal 8 karakter.')
    .max(128, 'Kata sandi maksimal 128 karakter.'),
  promoOptIn: z.boolean().default(false),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Masukkan alamat email yang valid.')
    .max(160),
  password: z.string().min(1, 'Kata sandi wajib diisi.').max(128),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const profileUpdateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Nama lengkap minimal 2 karakter.')
      .max(100, 'Nama lengkap maksimal 100 karakter.'),
    phone: optionalPhoneFieldSchema,
    promoOptIn: z.boolean(),
    currentPassword: z.string().max(128).optional(),
    newPassword: z
      .string()
      .max(128)
      .optional()
      .transform((val) => (val && val.length > 0 ? val : undefined))
      .refine(
        (val) => val === undefined || val.length >= 8,
        'Kata sandi baru minimal 8 karakter.',
      ),
  })
  .refine(
    (data) => !data.newPassword || Boolean(data.currentPassword),
    {
      message: 'Masukkan kata sandi saat ini untuk mengganti kata sandi.',
      path: ['currentPassword'],
    },
  );

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Masukkan alamat email yang valid.')
    .max(160),
});

export const resetPasswordSchema = z.object({
  token: z
    .string()
    .trim()
    .min(20, 'Tautan reset kata sandi tidak valid.')
    .max(256, 'Tautan reset kata sandi tidak valid.'),
  password: z
    .string()
    .min(8, 'Kata sandi baru minimal 8 karakter.')
    .max(128, 'Kata sandi maksimal 128 karakter.'),
});

export const adminResetUserPasswordSchema = z.object({
  password: z
    .string()
    .max(128)
    .optional()
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined))
    .refine(
      (val) => val === undefined || val.length >= 8,
      'Kata sandi sementara minimal 8 karakter.',
    ),
});

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

export const favoritePayloadSchema = z.object({
  propertyId: z
    .string()
    .trim()
    .min(1, 'ID properti wajib diisi.')
    .max(64, 'ID properti tidak valid.'),
});

export const savedFilterCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Nama filter minimal 2 karakter.')
    .max(120, 'Nama filter maksimal 120 karakter.'),
  criteria: z.record(z.string(), z.unknown()),
});

export const chatPageContextSchema = z.object({
  pageType: z.enum([
    'property_detail',
    'survey',
    'compare',
    'catalog',
    'map',
    'favorites',
    'other',
  ]),
  slug: z.string().trim().min(1).max(140).optional(),
  propertyIds: z.array(z.string().trim().min(1).max(64)).max(3).optional(),
  filters: z
    .object({
      area: z.string().trim().max(20).optional(),
      category: z.string().trim().max(30).optional(),
      q: z.string().trim().max(120).optional(),
      minPrice: z.coerce.number().nonnegative().optional(),
      maxPrice: z.coerce.number().nonnegative().optional(),
    })
    .optional(),
});

export type ChatPageContextInput = z.infer<typeof chatPageContextSchema>;

export const aiChatRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Tulis pertanyaan Anda terlebih dahulu.')
    .max(600, 'Pertanyaan maksimal 600 karakter.'),
  sessionKey: z.string().trim().min(4).max(80).optional(),
  propertyContextId: z.string().trim().min(1).max(64).optional(),
  pageContext: chatPageContextSchema.optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(600),
      }),
    )
    .max(8)
    .default([]),
});
