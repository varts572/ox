import { NextRequest, NextResponse } from 'next/server';
import { crmLeadCreateSchema } from '@/lib/crm-validators';
import { requireApiRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';

function formatLeadRecord(row: {
  id: string;
  customerName: string;
  customerPhone: string;
  propertyId: string | null;
  agentId: string | null;
  source: string;
  topic: string | null;
  notes: string | null;
  stage: string;
  lostReason: string | null;
  dealValue: bigint | null;
  stageUpdatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
  property: {
    id: string;
    title: string;
    slug: string;
    area: string;
    category: string;
    price: bigint;
  } | null;
  agent: {
    id: string;
    name: string;
  } | null;
}) {
  return {
    id: row.id,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    propertyId: row.propertyId,
    agentId: row.agentId,
    source: row.source,
    topic: row.topic,
    notes: row.notes,
    stage: row.stage,
    lostReason: row.lostReason,
    dealValue: row.dealValue !== null ? Number(row.dealValue) : null,
    stageUpdatedAt: row.stageUpdatedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    property: row.property
      ? {
          id: row.property.id,
          title: row.property.title,
          slug: row.property.slug,
          area: row.property.area,
          category: row.property.category,
          price: Number(row.property.price),
        }
      : null,
    agent: row.agent,
  };
}

export async function GET() {
  const auth = await requireApiRole(['admin', 'agen']);
  if (!auth.ok) return auth.response;

  try {
    // Agen hanya dapat mengakses lead miliknya (anti-IDOR)
    const where = auth.user.role === 'agen' ? { agentId: auth.user.id } : {};

    const rows = await prisma.lead.findMany({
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
      orderBy: { updatedAt: 'desc' },
      take: 300,
    });

    return NextResponse.json(
      { data: rows.map(formatLeadRecord) },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal memuat data pipeline CRM.' },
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
      { error: 'Format payload prospek tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = crmLeadCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Data prospek belum valid.' },
      { status: 400 },
    );
  }

  const input = parsed.data;

  try {
    let resolvedAgentId: string | null =
      auth.user.role === 'agen' ? auth.user.id : input.agentId;

    if (input.propertyId) {
      const prop = await prisma.property.findUnique({
        where: { id: input.propertyId },
        select: { id: true, agentId: true },
      });
      if (!prop) {
        return NextResponse.json(
          { error: 'Unit properti yang dipilih tidak ditemukan.' },
          { status: 404 },
        );
      }
      if (auth.user.role === 'admin' && !resolvedAgentId) {
        resolvedAgentId = prop.agentId;
      }
    }

    if (auth.user.role === 'admin' && resolvedAgentId) {
      const validAgent = await prisma.user.findFirst({
        where: { id: resolvedAgentId, role: { in: ['agen', 'admin'] } },
        select: { id: true },
      });
      if (!validAgent) {
        return NextResponse.json(
          { error: 'Agen PIC tidak valid.' },
          { status: 400 },
        );
      }
    }

    const created = await prisma.lead.create({
      data: {
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        propertyId: input.propertyId,
        agentId: resolvedAgentId,
        source: input.source,
        topic: input.topic,
        notes: input.notes,
        stage: input.stage,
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

    return NextResponse.json(
      {
        data: formatLeadRecord(created),
        message: 'Prospek baru berhasil ditambahkan ke CRM.',
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal menambahkan prospek ke CRM.' },
      { status: 500 },
    );
  }
}
