import { NextRequest, NextResponse } from 'next/server';
import { crmSurveyCreateSchema } from '@/lib/crm-validators';
import { requireApiRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';
import { ACTIVE_SURVEY_SLOT_STATUSES, isSurveySlotConflicting } from '@/lib/survey-slots';
import { ymdToUtcMidnight } from '@/lib/validators';

export async function GET() {
  const auth = await requireApiRole(['admin', 'agen']);
  if (!auth.ok) return auth.response;

  try {
    const where = auth.user.role === 'agen' ? { agentId: auth.user.id } : {};

    const rows = await prisma.survey.findMany({
      where,
      include: {
        property: {
          select: {
            id: true,
            title: true,
            slug: true,
            area: true,
            category: true,
            price: true,
          },
        },
        agent: {
          select: { id: true, name: true },
        },
      },
      orderBy: [{ surveyDate: 'desc' }, { createdAt: 'desc' }],
      take: 200,
    });

    return NextResponse.json(
      {
        data: rows.map((row) => ({
          id: row.id,
          propertyId: row.propertyId,
          agentId: row.agentId,
          customerName: row.customerName,
          customerPhone: row.customerPhone,
          surveyDate: row.surveyDate.toISOString(),
          surveyTime: row.surveyTime,
          status: row.status,
          notes: row.notes,
          createdAt: row.createdAt.toISOString(),
          property: {
            ...row.property,
            price: Number(row.property.price),
          },
          agent: row.agent,
        })),
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal memuat daftar survei.' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiRole(['admin', 'agen']);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format data survei manual tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = crmSurveyCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Data survei belum valid.' },
      { status: 400 },
    );
  }

  const input = parsed.data;

  try {
    const property = await prisma.property.findUnique({
      where: { id: input.propertyId },
      select: { id: true, agentId: true },
    });

    if (!property) {
      return NextResponse.json(
        { error: 'Unit properti tidak ditemukan.' },
        { status: 404 },
      );
    }

    const assignedAgentId =
      auth.user.role === 'agen'
        ? auth.user.id
        : input.agentId ?? property.agentId;

    if (auth.user.role === 'admin' && assignedAgentId) {
      const validAgent = await prisma.user.findFirst({
        where: { id: assignedAgentId, role: { in: ['agen', 'admin'] } },
        select: { id: true },
      });
      if (!validAgent) {
        return NextResponse.json(
          { error: 'Agen PIC tidak valid.' },
          { status: 400 },
        );
      }
    }

    const surveyDateUtc = ymdToUtcMidnight(input.surveyDate);

    if (
      ACTIVE_SURVEY_SLOT_STATUSES.includes(
        input.status as (typeof ACTIVE_SURVEY_SLOT_STATUSES)[number],
      )
    ) {
      const sameDaySurveys = await prisma.survey.findMany({
        where: {
          surveyDate: surveyDateUtc,
          surveyTime: input.surveyTime,
          status: { in: [...ACTIVE_SURVEY_SLOT_STATUSES] },
          OR: [
            { propertyId: property.id },
            ...(assignedAgentId ? [{ agentId: assignedAgentId }] : []),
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
          assignedAgentId,
          input.surveyTime,
        )
      ) {
        return NextResponse.json(
          {
            error: `Slot jam ${input.surveyTime} pada tanggal ${input.surveyDate} sudah terisi untuk unit atau agen pendamping tersebut. Pilih jam atau agen lain.`,
          },
          { status: 409 },
        );
      }
    }

    const noteSummary = `Survei Manual: ${input.surveyDate} (${input.surveyTime})${
      input.notes ? `\nCatatan: ${input.notes}` : ''
    }`;

    const created = await prisma.$transaction(async (tx) => {
      const survey = await tx.survey.create({
        data: {
          propertyId: property.id,
          agentId: assignedAgentId,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          surveyDate: surveyDateUtc,
          surveyTime: input.surveyTime,
          status: input.status,
          notes: input.notes,
        },
        include: {
          property: {
            select: {
              id: true,
              title: true,
              slug: true,
              area: true,
              category: true,
              price: true,
            },
          },
          agent: {
            select: { id: true, name: true },
          },
        },
      });

      const existingLead = await tx.lead.findFirst({
        where: {
          customerPhone: input.customerPhone,
          propertyId: property.id,
          stage: { notIn: ['Closed', 'Lost'] },
        },
        orderBy: { updatedAt: 'desc' },
        select: { id: true, notes: true },
      });

      let linkedLeadId: string;
      if (existingLead) {
        await tx.lead.update({
          where: { id: existingLead.id },
          data: {
            customerName: input.customerName,
            agentId: assignedAgentId,
            stage: 'Survey Scheduled',
            stageUpdatedAt: new Date(),
            notes: existingLead.notes
              ? `${existingLead.notes}\n---\n${noteSummary}`
              : noteSummary,
          },
        });
        linkedLeadId = existingLead.id;
      } else {
        const createdLead = await tx.lead.create({
          data: {
            customerName: input.customerName,
            customerPhone: input.customerPhone,
            propertyId: property.id,
            agentId: assignedAgentId,
            source: 'Manual',
            topic: 'Survei Lokasi Manual',
            notes: noteSummary,
            stage: 'Survey Scheduled',
          },
          select: { id: true },
        });
        linkedLeadId = createdLead.id;
      }

      await tx.leadActivity.create({
        data: {
          leadId: linkedLeadId,
          actorId: auth.user.id,
          type: 'survey_created',
          content: `Jadwal survei manual dicatat untuk ${input.surveyDate} pukul ${input.surveyTime} (status: ${input.status}).`,
        },
      });

      return survey;
    });

    return NextResponse.json(
      {
        data: {
          id: created.id,
          propertyId: created.propertyId,
          agentId: created.agentId,
          customerName: created.customerName,
          customerPhone: created.customerPhone,
          surveyDate: created.surveyDate.toISOString(),
          surveyTime: created.surveyTime,
          status: created.status,
          notes: created.notes,
          createdAt: created.createdAt.toISOString(),
          property: {
            ...created.property,
            price: Number(created.property.price),
          },
          agent: created.agent,
        },
        message: 'Jadwal survei manual berhasil disimpan dan disinkronkan ke CRM.',
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal menyimpan jadwal survei manual.' },
      { status: 500 },
    );
  }
}
