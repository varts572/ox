import { NextRequest, NextResponse } from 'next/server';
import { crmLeadActivityCreateSchema } from '@/lib/crm-activities';
import { requireApiRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const auth = await requireApiRole(['admin', 'agen']);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!id?.trim()) {
    return NextResponse.json(
      { error: 'ID prospek tidak valid.' },
      { status: 400 },
    );
  }

  try {
    const lead = await prisma.lead.findUnique({
      where: { id },
      select: { id: true, agentId: true },
    });

    if (!lead) {
      return NextResponse.json(
        { error: 'Prospek tidak ditemukan.' },
        { status: 404 },
      );
    }

    if (auth.user.role === 'agen' && lead.agentId !== auth.user.id) {
      return NextResponse.json(
        { error: 'Akses ditolak. Anda hanya dapat melihat aktivitas prospek milik Anda.' },
        { status: 403 },
      );
    }

    const activities = await prisma.leadActivity.findMany({
      where: { leadId: lead.id },
      include: {
        actor: {
          select: { id: true, name: true, role: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return NextResponse.json(
      {
        data: activities.map((act) => ({
          id: act.id,
          leadId: act.leadId,
          type: act.type,
          content: act.content,
          createdAt: act.createdAt.toISOString(),
          actor: act.actor,
        })),
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal memuat timeline aktivitas prospek.' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = await requireApiRole(['admin', 'agen']);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!id?.trim()) {
    return NextResponse.json(
      { error: 'ID prospek tidak valid.' },
      { status: 400 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format payload aktivitas tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = crmLeadActivityCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Aktivitas tidak valid.' },
      { status: 400 },
    );
  }

  try {
    const lead = await prisma.lead.findUnique({
      where: { id },
      select: { id: true, agentId: true },
    });

    if (!lead) {
      return NextResponse.json(
        { error: 'Prospek tidak ditemukan.' },
        { status: 404 },
      );
    }

    if (auth.user.role === 'agen' && lead.agentId !== auth.user.id) {
      return NextResponse.json(
        { error: 'Akses ditolak. Anda tidak dapat mencatat aktivitas pada prospek milik agen lain.' },
        { status: 403 },
      );
    }

    const created = await prisma.leadActivity.create({
      data: {
        leadId: lead.id,
        actorId: auth.user.id,
        type: parsed.data.type,
        content: parsed.data.content,
      },
      include: {
        actor: {
          select: { id: true, name: true, role: true },
        },
      },
    });

    return NextResponse.json(
      {
        data: {
          id: created.id,
          leadId: created.leadId,
          type: created.type,
          content: created.content,
          createdAt: created.createdAt.toISOString(),
          actor: created.actor,
        },
        message: 'Aktivitas follow-up berhasil dicatat.',
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal menyimpan aktivitas follow-up.' },
      { status: 500 },
    );
  }
}
