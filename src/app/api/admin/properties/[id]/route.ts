import { Prisma } from '@prisma/client';
import { NextRequest, NextResponse } from 'next/server';
import {
  adminPropertyInputSchema,
  estimateDriveMinutes,
  haversineKm,
} from '@/lib/admin-validators';
import { recordAuditLog } from '@/lib/audit-log';
import { formatRupiahHuman, parseExtraSpecs, serializeProperty } from '@/lib/format';
import { requireApiRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireApiRole(['admin']);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!id?.trim()) {
    return NextResponse.json(
      { error: 'ID properti tidak valid.' },
      { status: 400 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format payload pembaruan tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = adminPropertyInputSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || 'Data pembaruan belum valid.',
        fieldErrors,
      },
      { status: 400 },
    );
  }

  const input = parsed.data;

  try {
    const existing = await prisma.property.findUnique({
      where: { id },
      select: { id: true, title: true, price: true, status: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: 'Unit properti tidak ditemukan.' },
        { status: 404 },
      );
    }

    const slugConflict = await prisma.property.findFirst({
      where: {
        slug: input.slug,
        id: { not: id },
      },
      select: { id: true },
    });

    if (slugConflict) {
      return NextResponse.json(
        {
          error: 'Slug properti sudah dipakai unit lain.',
          fieldErrors: { slug: 'Slug sudah digunakan.' },
        },
        { status: 409 },
      );
    }

    if (input.agentId) {
      const agentExists = await prisma.user.findFirst({
        where: { id: input.agentId, role: { in: ['agen', 'admin'] } },
        select: { id: true },
      });
      if (!agentExists) {
        return NextResponse.json(
          { error: 'Agen PIC yang dipilih tidak valid.' },
          { status: 400 },
        );
      }
    }

    const hotspots =
      input.hotspotIds.length > 0
        ? await prisma.hotspot.findMany({
            where: { id: { in: input.hotspotIds } },
          })
        : [];

    const updated = await prisma.$transaction(async (tx) => {
      const prop = await tx.property.update({
        where: { id },
        data: {
          title: input.title,
          slug: input.slug,
          area: input.area,
          clusterName: input.clusterName,
          category: input.category,
          status: input.status,
          price: BigInt(input.price),
          landArea: input.landArea,
          buildingArea: input.buildingArea,
          floors: input.floors,
          bedrooms: input.bedrooms,
          bathrooms: input.bathrooms,
          condition: input.condition,
          description: input.description,
          metaTitle: input.metaTitle,
          metaDescription: input.metaDescription,
          extraSpecs: input.extraSpecs ? (input.extraSpecs as Prisma.InputJsonValue) : Prisma.DbNull,
          facilities: input.facilities as Prisma.InputJsonValue,
          images: input.images as Prisma.InputJsonValue,
          latitude: input.latitude,
          longitude: input.longitude,
          agentId: input.agentId,
        },
      });

      await tx.propertyHotspot.deleteMany({
        where: { propertyId: prop.id },
      });

      if (hotspots.length > 0) {
        await tx.propertyHotspot.createMany({
          data: hotspots.map((hs) => {
            const dist = haversineKm(
              prop.latitude,
              prop.longitude,
              hs.latitude,
              hs.longitude,
            );
            return {
              propertyId: prop.id,
              hotspotId: hs.id,
              distanceKm: dist,
              driveMinutes: estimateDriveMinutes(dist),
            };
          }),
        });
      }

      return tx.property.findUniqueOrThrow({
        where: { id: prop.id },
        include: {
          agent: { select: { id: true, name: true, email: true } },
          hotspots: { select: { hotspotId: true } },
          _count: { select: { leads: true, surveys: true } },
        },
      });
    });

    const serialized = serializeProperty(updated);
    const priceChanged = Number(existing.price) !== input.price;
    const statusChanged = existing.status !== input.status;

    if (priceChanged || statusChanged) {
      const changes: string[] = [];
      if (priceChanged) {
        changes.push(
          `harga ${formatRupiahHuman(existing.price)} -> ${formatRupiahHuman(input.price)}`,
        );
      }
      if (statusChanged) {
        changes.push(`status ${existing.status} -> ${input.status}`);
      }
      await recordAuditLog({
        actorId: auth.user.id,
        actorEmail: auth.user.email,
        action: 'property.updated',
        targetType: 'Property',
        targetId: updated.id,
        summary: `Admin mengubah ${changes.join(' dan ')} pada unit "${updated.title}".`,
        metadata: {
          previousPrice: Number(existing.price),
          newPrice: input.price,
          previousStatus: existing.status,
          newStatus: input.status,
        },
      });
    }

    return NextResponse.json(
      {
        data: {
          ...serialized,
          metaTitle: updated.metaTitle ?? null,
          metaDescription: updated.metaDescription ?? null,
          extraSpecs: parseExtraSpecs(updated.extraSpecs),
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString(),
          agent: updated.agent,
          hotspotIds: updated.hotspots.map((h) => h.hotspotId),
          leadCount: updated._count.leads,
          surveyCount: updated._count.surveys,
        },
        message: 'Perubahan properti berhasil disimpan.',
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal memperbarui data properti.' },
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
      { error: 'ID properti tidak valid.' },
      { status: 400 },
    );
  }

  try {
    const existing = await prisma.property.findUnique({
      where: { id },
      select: { id: true, title: true, area: true, category: true, price: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: 'Properti tidak ditemukan.' },
        { status: 404 },
      );
    }

    await prisma.property.delete({ where: { id } });

    await recordAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      action: 'property.deleted',
      targetType: 'Property',
      targetId: existing.id,
      summary: `Admin menghapus unit "${existing.title}" (${existing.area} • ${existing.category} • ${formatRupiahHuman(existing.price)}).`,
      metadata: {
        title: existing.title,
        area: existing.area,
        category: existing.category,
        price: Number(existing.price),
      },
    });

    return NextResponse.json(
      { message: 'Properti berhasil dihapus.' },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal menghapus properti.' },
      { status: 500 },
    );
  }
}
