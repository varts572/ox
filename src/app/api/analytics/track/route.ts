import type { Prisma } from '@prisma/client';
import { NextRequest, NextResponse } from 'next/server';
import {
  computeVisitorHash,
  detectDeviceType,
  trackEventSchema,
} from '@/lib/analytics-tracking';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const TRACK_RATE_LIMIT = {
  limit: 60,
  windowMs: 60 * 1000,
};

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const rate = await checkRateLimit(`analytics:track:${clientIp}`, TRACK_RATE_LIMIT);

  if (!rate.allowed) {
    return NextResponse.json({ accepted: false }, { status: 202 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const parsed = trackEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Event tracking tidak valid.' },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const userAgent = request.headers.get('user-agent') ?? '';
  const visitorHash = computeVisitorHash(clientIp, userAgent);
  const deviceType = detectDeviceType(userAgent);

  try {
    let validPropertyId: string | null = null;
    if (input.propertyId) {
      const exists = await prisma.property.findUnique({
        where: { id: input.propertyId },
        select: { id: true },
      });
      validPropertyId = exists?.id ?? null;
    }

    await prisma.analyticsEvent.create({
      data: {
        eventType: input.eventType,
        visitorHash,
        path: input.path,
        propertyId: validPropertyId,
        referrer: input.referrer,
        utmSource: input.utmSource,
        utmMedium: input.utmMedium,
        utmCampaign: input.utmCampaign,
        deviceType,
        metadata: input.metadata
          ? (input.metadata as Prisma.InputJsonValue)
          : undefined,
      },
    });
  } catch {
    // Tetap kembalikan 202 agar kegagalan penulisan log tidak memengaruhi UX halaman publik
  }

  return NextResponse.json({ accepted: true }, { status: 202 });
}
