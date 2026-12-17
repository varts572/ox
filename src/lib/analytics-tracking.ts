import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getTodayJakartaYmd } from '@/lib/validators';

export const ANALYTICS_EVENT_TYPES = [
  'page_view',
  'property_view',
  'wa_cs_click',
  'wa_admin_click',
  'search_query',
  'smart_finder_run',
  'compare_run',
  'lead_submit',
] as const;

export type AnalyticsEventType = (typeof ANALYTICS_EVENT_TYPES)[number];

const optionalShortString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null));

export const trackEventSchema = z.object({
  eventType: z.enum(ANALYTICS_EVENT_TYPES),
  path: z
    .string()
    .trim()
    .min(1)
    .max(300)
    .refine((p) => p.startsWith('/'), 'Path harus diawali /'),
  propertyId: optionalShortString(64),
  referrer: optionalShortString(400),
  utmSource: optionalShortString(100),
  utmMedium: optionalShortString(100),
  utmCampaign: optionalShortString(120),
  metadata: z
    .record(z.string().max(40), z.union([z.string().max(160), z.number(), z.boolean(), z.null(), z.array(z.string().max(80)).max(10)]))
    .optional(),
});

export type TrackEventInput = z.infer<typeof trackEventSchema>;

export function detectDeviceType(userAgent: string): 'mobile' | 'desktop' {
  const ua = userAgent.toLowerCase();
  if (
    /android|iphone|ipad|ipod|mobile|blackberry|iemobile|opera mini/.test(ua)
  ) {
    return 'mobile';
  }
  return 'desktop';
}

export function computeVisitorHash(
  ip: string,
  userAgent: string,
  dateYmd: string = getTodayJakartaYmd(),
): string {
  const salt =
    process.env.ANALYTICS_SALT?.trim() ||
    process.env.JWT_SECRET?.trim() ||
    'oxnb-anon-analytics-v1';

  return createHash('sha256')
    .update(`${salt}|${dateYmd}|${ip}|${userAgent.slice(0, 200)}`)
    .digest('hex')
    .slice(0, 32);
}

export interface ServerTrackParams {
  request: Request;
  clientIp: string;
  eventType: AnalyticsEventType;
  path: string;
  propertyId?: string | null;
  referrer?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  metadata?: Record<string, unknown>;
}

export async function recordServerAnalyticsEvent(
  params: ServerTrackParams,
): Promise<void> {
  try {
    const userAgent = params.request.headers.get('user-agent') ?? '';
    const visitorHash = computeVisitorHash(params.clientIp, userAgent);
    const deviceType = detectDeviceType(userAgent);
    const rawRef =
      params.referrer ?? params.request.headers.get('referer') ?? null;
    const safeReferrer = rawRef ? rawRef.slice(0, 400) : null;

    await prisma.analyticsEvent.create({
      data: {
        eventType: params.eventType,
        visitorHash,
        path: params.path.slice(0, 300),
        propertyId: params.propertyId ?? null,
        referrer: safeReferrer,
        utmSource: params.utmSource ?? null,
        utmMedium: params.utmMedium ?? null,
        utmCampaign: params.utmCampaign ?? null,
        deviceType,
        metadata: params.metadata
          ? (params.metadata as Prisma.InputJsonValue)
          : undefined,
      },
    });
  } catch {
    // Non-blocking: kegagalan tracking tidak boleh memblokir alur utama pengguna
  }
}
