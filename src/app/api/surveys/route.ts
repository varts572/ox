import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { serializeProperty } from '@/lib/format';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { ACTIVE_SURVEY_SLOT_STATUSES, isSurveySlotConflicting } from '@/lib/survey-slots';
import { surveyCreateSchema, ymdToUtcMidnight } from '@/lib/validators';

const SURVEY_RATE_LIMIT = {
  limit: 6,
  windowMs: 10 * 60 * 1000,
};

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Silakan masuk terlebih dahulu untuk melihat riwayat survei Anda.' },
      { status: 401 },
    );
  }

  try {
    const surveys = await prisma.survey.findMany({
      where: { userId: user.id },
      include: {
        property: {
          select: {
            id: true,
            title: true,
            slug: true,
            area: true,
            clusterName: true,
            category: true,
            price: true,
            images: true,
          },
        },
        agent: {
          select: {
            name: true,
            phone: true,
          },
        },
      },
      orderBy: [{ surveyDate: 'desc' }, { createdAt: 'desc' }],
      take: 50,
    });

    const data = surveys.map((item) => ({
      id: item.id,
      surveyDate: item.surveyDate.toISOString(),
      surveyTime: item.surveyTime,
      status: item.status,
      customerName: item.customerName,
      customerPhone: item.customerPhone,
      notes: item.notes,
      createdAt: item.createdAt.toISOString(),
      agent: item.agent,
      property: serializeProperty(item.property),
    }));

    return NextResponse.json({ data }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Gagal memuat riwayat survei Anda.' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const rate = await checkRateLimit(`surveys:post:${clientIp}`, SURVEY_RATE_LIMIT);

  if (!rate.allowed) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((rate.resetAt - Date.now()) / 1000),
    );
    return NextResponse.json(
      {
        error:
          'Terlalu banyak permintaan jadwal survei. Silakan tunggu beberapa menit sebelum mencoba lagi.',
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

  const parsed = surveyCreateSchema.safeParse(body);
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
        error:
          parsed.error.issues[0]?.message ||
          'Periksa kembali pilihan tanggal, jam, dan data kontak Anda.',
        fieldErrors,
      },
      { status: 400 },
    );
  }

  try {
    const [sessionUser, property] = await Promise.all([
      getSessionUser(),
      prisma.property.findUnique({
        where: { id: parsed.data.propertyId },
        select: { id: true, title: true, status: true, agentId: true },
      }),
    ]);

    if (!property) {
      return NextResponse.json(
        { error: 'Unit properti tidak ditemukan.' },
        { status: 404 },
      );
    }

    if (property.status === 'Terjual') {
      return NextResponse.json(
        { error: 'Unit properti ini sudah terjual sehingga tidak dapat dijadwalkan survei.' },
        { status: 400 },
      );
    }

    const surveyDateUtc = ymdToUtcMidnight(parsed.data.surveyDate);

    // Proteksi bentrok slot (unit yang sama ATAU agen pendamping yang sama pada tanggal & jam tsb)
    const sameDaySurveys = await prisma.survey.findMany({
      where: {
        surveyDate: surveyDateUtc,
        surveyTime: parsed.data.surveyTime,
        status: { in: [...ACTIVE_SURVEY_SLOT_STATUSES] },
        OR: [
          { propertyId: property.id },
          ...(property.agentId ? [{ agentId: property.agentId }] : []),
        ],
      },
      select: {
        propertyId: true,
        agentId: true,
        surveyTime: true,
        status: true,
      },
    });

    if (
      isSurveySlotConflicting(
        sameDaySurveys,
        property.id,
        property.agentId,
        parsed.data.surveyTime,
      )
    ) {
      return NextResponse.json(
        {
          error: `Maaf, slot jam ${parsed.data.surveyTime} pada tanggal tersebut sudah dipesan. Silakan pilih jam atau tanggal kunjungan lainnya.`,
          fieldErrors: {
            surveyTime: 'Slot jam ini sudah dipesan. Pilih jam lain.',
          },
        },
        { status: 409 },
      );
    }

    const scheduleSummary = `Jadwal Survei: ${parsed.data.surveyDate} pukul ${parsed.data.surveyTime}`;
    const combinedLeadNote = parsed.data.notes
      ? `${scheduleSummary}\nCatatan: ${parsed.data.notes}`
      : scheduleSummary;

    // Transaksi atomik: simpan Survey + buat/perbarui Lead berstatus 'Survey Scheduled'
    const result = await prisma.$transaction(async (tx) => {
      const survey = await tx.survey.create({
        data: {
          userId: sessionUser?.id ?? null,
          propertyId: property.id,
          agentId: property.agentId,
          customerName: parsed.data.customerName,
          customerPhone: parsed.data.customerPhone,
          surveyDate: surveyDateUtc,
          surveyTime: parsed.data.surveyTime,
          status: 'Menunggu',
          notes: parsed.data.notes ?? null,
        },
        select: {
          id: true,
          surveyDate: true,
          surveyTime: true,
          status: true,
          createdAt: true,
        },
      });

      const existingLead = await tx.lead.findFirst({
        where: {
          customerPhone: parsed.data.customerPhone,
          propertyId: property.id,
          stage: { notIn: ['Closed', 'Lost'] },
        },
        orderBy: { updatedAt: 'desc' },
        select: { id: true, agentId: true, notes: true, utmSource: true, utmCampaign: true },
      });

      let leadId: string;
      if (existingLead) {
        const mergedNotes = existingLead.notes
          ? `${existingLead.notes}\n---\n${combinedLeadNote}`
          : combinedLeadNote;

        const updatedLead = await tx.lead.update({
          where: { id: existingLead.id },
          data: {
            customerName: parsed.data.customerName,
            agentId: existingLead.agentId ?? property.agentId,
            topic: 'Jadwal Survei Lokasi',
            notes: mergedNotes,
            utmSource: existingLead.utmSource ?? parsed.data.utmSource ?? null,
            utmCampaign: existingLead.utmCampaign ?? parsed.data.utmCampaign ?? null,
            stage: 'Survey Scheduled',
            stageUpdatedAt: new Date(),
          },
          select: { id: true },
        });
        leadId = updatedLead.id;
      } else {
        const createdLead = await tx.lead.create({
          data: {
            customerName: parsed.data.customerName,
            customerPhone: parsed.data.customerPhone,
            propertyId: property.id,
            agentId: property.agentId,
            source: 'Survei Web',
            topic: 'Jadwal Survei Lokasi',
            notes: combinedLeadNote,
            utmSource: parsed.data.utmSource ?? null,
            utmCampaign: parsed.data.utmCampaign ?? null,
            stage: 'Survey Scheduled',
          },
          select: { id: true },
        });
        leadId = createdLead.id;
      }

      await tx.leadActivity.create({
        data: {
          leadId,
          actorId: sessionUser?.id ?? null,
          type: 'survey_created',
          content: `Pelanggan mengajukan jadwal survei lokasi pada ${parsed.data.surveyDate} pukul ${parsed.data.surveyTime} untuk "${property.title}".`,
        },
      });

      return { survey, leadId };
    });

    return NextResponse.json(
      {
        data: {
          id: result.survey.id,
          leadId: result.leadId,
          surveyDate: result.survey.surveyDate.toISOString(),
          surveyTime: result.survey.surveyTime,
          status: result.survey.status,
          createdAt: result.survey.createdAt.toISOString(),
        },
        message:
          'Jadwal survei lokasi berhasil diajukan. Tim kami akan segera mengonfirmasi kehadiran Anda melalui WhatsApp.',
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal menyimpan jadwal survei. Silakan coba kembali.' },
      { status: 500 },
    );
  }
}
