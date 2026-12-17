import { NextRequest, NextResponse } from 'next/server';
import { recordServerAnalyticsEvent } from '@/lib/analytics-tracking';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { publicLeadCreateSchema } from '@/lib/validators';

const LEAD_RATE_LIMIT = {
  limit: 8,
  windowMs: 10 * 60 * 1000,
};

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const rate = await checkRateLimit(`leads:post:${clientIp}`, LEAD_RATE_LIMIT);

  if (!rate.allowed) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((rate.resetAt - Date.now()) / 1000),
    );
    return NextResponse.json(
      {
        error:
          'Terlalu banyak permintaan dalam waktu singkat. Silakan tunggu beberapa menit sebelum mengirim pertanyaan lagi.',
      },
      {
        status: 429,
        headers: { 'Retry-After': String(retryAfterSec) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format data permintaan tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = publicLeadCreateSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }

    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || 'Periksa kembali isian formulir Anda.',
        fieldErrors,
      },
      { status: 400 },
    );
  }

  try {
    let validPropertyId: string | null = null;
    let assignedAgentId: string | null = null;

    if (parsed.data.propertyId) {
      const property = await prisma.property.findUnique({
        where: { id: parsed.data.propertyId },
        select: { id: true, agentId: true },
      });

      if (!property) {
        return NextResponse.json(
          { error: 'Unit properti yang dirujuk tidak ditemukan.' },
          { status: 404 },
        );
      }

      validPropertyId = property.id;
      assignedAgentId = property.agentId;
    }

    // stage dikunci di server sebagai 'New Lead' untuk mencegah mass assignment
    const created = await prisma.lead.create({
      data: {
        customerName: parsed.data.customerName,
        customerPhone: parsed.data.customerPhone,
        propertyId: validPropertyId,
        agentId: assignedAgentId,
        source: parsed.data.source,
        topic: parsed.data.topic,
        notes: parsed.data.notes ?? null,
        utmSource: parsed.data.utmSource ?? null,
        utmCampaign: parsed.data.utmCampaign ?? null,
        stage: 'New Lead',
      },
      select: {
        id: true,
        stage: true,
        createdAt: true,
      },
    });

    await recordServerAnalyticsEvent({
      request,
      clientIp,
      eventType: 'lead_submit',
      path: '/api/leads',
      propertyId: validPropertyId,
      utmSource: parsed.data.utmSource ?? null,
      utmCampaign: parsed.data.utmCampaign ?? null,
      metadata: {
        source: parsed.data.source,
        topic: parsed.data.topic,
      },
    });

    return NextResponse.json(
      {
        data: {
          id: created.id,
          stage: created.stage,
          createdAt: created.createdAt.toISOString(),
        },
        message:
          'Pertanyaan Anda telah diterima. Tim kami akan segera menghubungi Anda melalui WhatsApp.',
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal menyimpan pertanyaan Anda. Silakan coba kembali.' },
      { status: 500 },
    );
  }
}
