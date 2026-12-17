import { NextRequest, NextResponse } from 'next/server';
import { crmSurveyUpdateSchema } from '@/lib/crm-validators';
import { requireApiRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';
import { ymdToUtcMidnight } from '@/lib/validators';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireApiRole(['admin', 'agen']);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!id?.trim()) {
    return NextResponse.json(
      { error: 'ID survei tidak valid.' },
      { status: 400 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format pembaruan survei tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = crmSurveyUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Pembaruan survei tidak valid.' },
      { status: 400 },
    );
  }

  try {
    const existing = await prisma.survey.findUnique({
      where: { id },
      select: { id: true, agentId: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: 'Jadwal survei tidak ditemukan.' },
        { status: 404 },
      );
    }

    if (auth.user.role === 'agen' && existing.agentId !== auth.user.id) {
      return NextResponse.json(
        { error: 'Anda tidak memiliki izin mengubah jadwal survei milik agen lain.' },
        { status: 403 },
      );
    }

    const data: {
      status?: string;
      surveyDate?: Date;
      surveyTime?: string;
      notes?: string | null;
      agentId?: string | null;
    } = {};

    if (parsed.data.status !== undefined) data.status = parsed.data.status;
    if (parsed.data.surveyDate !== undefined) {
      data.surveyDate = ymdToUtcMidnight(parsed.data.surveyDate);
    }
    if (parsed.data.surveyTime !== undefined) {
      data.surveyTime = parsed.data.surveyTime;
    }
    if (parsed.data.notes !== undefined) data.notes = parsed.data.notes;

    if (auth.user.role === 'admin' && parsed.data.agentId !== undefined) {
      if (parsed.data.agentId) {
        const validAgent = await prisma.user.findFirst({
          where: { id: parsed.data.agentId, role: { in: ['agen', 'admin'] } },
          select: { id: true },
        });
        if (!validAgent) {
          return NextResponse.json(
            { error: 'Agen PIC tidak valid.' },
            { status: 400 },
          );
        }
      }
      data.agentId = parsed.data.agentId;
    }

    const updated = await prisma.survey.update({
      where: { id },
      data,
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

    return NextResponse.json(
      {
        data: {
          id: updated.id,
          propertyId: updated.propertyId,
          agentId: updated.agentId,
          customerName: updated.customerName,
          customerPhone: updated.customerPhone,
          surveyDate: updated.surveyDate.toISOString(),
          surveyTime: updated.surveyTime,
          status: updated.status,
          notes: updated.notes,
          createdAt: updated.createdAt.toISOString(),
          property: {
            ...updated.property,
            price: Number(updated.property.price),
          },
          agent: updated.agent,
        },
        message: 'Jadwal survei berhasil diperbarui.',
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal memperbarui jadwal survei.' },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const auth = await requireApiRole(['admin']);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!id?.trim()) {
    return NextResponse.json(
      { error: 'ID survei tidak valid.' },
      { status: 400 },
    );
  }

  try {
    const deleted = await prisma.survey.deleteMany({ where: { id } });
    if (deleted.count === 0) {
      return NextResponse.json(
        { error: 'Jadwal survei tidak ditemukan.' },
        { status: 404 },
      );
    }
    return NextResponse.json(
      { message: 'Jadwal survei berhasil dihapus.' },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal menghapus jadwal survei.' },
      { status: 500 },
    );
  }
}
