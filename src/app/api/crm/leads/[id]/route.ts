import { NextRequest, NextResponse } from 'next/server';
import { crmLeadUpdateSchema } from '@/lib/crm-validators';
import { formatRupiahHuman } from '@/lib/format';
import { requireApiRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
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
      { error: 'Format pembaruan tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = crmLeadUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Pembaruan prospek tidak valid.' },
      { status: 400 },
    );
  }

  try {
    const existing = await prisma.lead.findUnique({
      where: { id },
      select: {
        id: true,
        agentId: true,
        stage: true,
        dealValue: true,
        property: { select: { price: true } },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: 'Prospek tidak ditemukan.' },
        { status: 404 },
      );
    }

    // Proteksi IDOR: Agen hanya boleh mengubah lead miliknya
    if (auth.user.role === 'agen' && existing.agentId !== auth.user.id) {
      return NextResponse.json(
        { error: 'Anda tidak memiliki izin mengubah prospek milik agen lain.' },
        { status: 403 },
      );
    }

    const updateData: {
      stage?: string;
      stageUpdatedAt?: Date;
      agentId?: string | null;
      topic?: string | null;
      notes?: string | null;
      lostReason?: string | null;
      dealValue?: bigint | null;
    } = {};

    const nextStage = parsed.data.stage ?? existing.stage;
    const stageChanged =
      parsed.data.stage !== undefined && parsed.data.stage !== existing.stage;

    if (parsed.data.stage !== undefined) {
      updateData.stage = parsed.data.stage;
      if (stageChanged) {
        updateData.stageUpdatedAt = new Date();
      }
    }

    if (nextStage === 'Lost') {
      if (parsed.data.lostReason !== undefined) {
        updateData.lostReason = parsed.data.lostReason;
      } else if (stageChanged) {
        return NextResponse.json(
          { error: 'Pilih alasan Lost sebelum memindahkan prospek ke tahap Lost.' },
          { status: 400 },
        );
      }
    } else if (stageChanged) {
      updateData.lostReason = null;
    }

    if (nextStage === 'Closed') {
      if (parsed.data.dealValue !== undefined) {
        updateData.dealValue =
          parsed.data.dealValue !== null
            ? BigInt(parsed.data.dealValue)
            : existing.property?.price ?? null;
      } else if (stageChanged && existing.dealValue === null) {
        updateData.dealValue = existing.property?.price ?? null;
      }
    } else if (parsed.data.dealValue !== undefined) {
      updateData.dealValue =
        parsed.data.dealValue !== null ? BigInt(parsed.data.dealValue) : null;
    }

    if (parsed.data.topic !== undefined) updateData.topic = parsed.data.topic;
    if (parsed.data.notes !== undefined) updateData.notes = parsed.data.notes;

    // Hanya Admin yang boleh mengubah penugasan agen PIC
    if (auth.user.role === 'admin' && parsed.data.agentId !== undefined) {
      if (parsed.data.agentId) {
        const validAgent = await prisma.user.findFirst({
          where: { id: parsed.data.agentId, role: { in: ['agen', 'admin'] } },
          select: { id: true },
        });
        if (!validAgent) {
          return NextResponse.json(
            { error: 'Agen PIC tidak ditemukan.' },
            { status: 400 },
          );
        }
      }
      updateData.agentId = parsed.data.agentId;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.lead.update({
        where: { id },
        data: updateData,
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

      if (stageChanged) {
        let detailText = `Tahap prospek dipindahkan dari ${existing.stage} ke ${saved.stage}.`;
        if (saved.stage === 'Lost' && saved.lostReason) {
          detailText += ` Alasan: ${saved.lostReason}.`;
        } else if (saved.stage === 'Closed' && saved.dealValue !== null) {
          detailText += ` Nilai transaksi: ${formatRupiahHuman(saved.dealValue)}.`;
        }

        await tx.leadActivity.create({
          data: {
            leadId: saved.id,
            actorId: auth.user.id,
            type: 'stage_change',
            content: detailText,
          },
        });
      }

      return saved;
    });

    return NextResponse.json(
      {
        data: {
          id: updated.id,
          customerName: updated.customerName,
          customerPhone: updated.customerPhone,
          propertyId: updated.propertyId,
          agentId: updated.agentId,
          source: updated.source,
          topic: updated.topic,
          notes: updated.notes,
          stage: updated.stage,
          lostReason: updated.lostReason,
          dealValue:
            updated.dealValue !== null ? Number(updated.dealValue) : null,
          stageUpdatedAt: updated.stageUpdatedAt.toISOString(),
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString(),
          property: updated.property
            ? {
                id: updated.property.id,
                title: updated.property.title,
                slug: updated.property.slug,
                area: updated.property.area,
                category: updated.property.category,
                price: Number(updated.property.price),
              }
            : null,
          agent: updated.agent,
        },
        message: 'Prospek berhasil diperbarui.',
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal memperbarui data prospek.' },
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
      { error: 'ID prospek tidak valid.' },
      { status: 400 },
    );
  }

  try {
    const deleted = await prisma.lead.deleteMany({ where: { id } });
    if (deleted.count === 0) {
      return NextResponse.json(
        { error: 'Prospek tidak ditemukan.' },
        { status: 404 },
      );
    }
    return NextResponse.json(
      { message: 'Prospek berhasil dihapus.' },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal menghapus prospek.' },
      { status: 500 },
    );
  }
}
