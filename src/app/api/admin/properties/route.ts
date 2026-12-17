import type { Prisma } from '@prisma/client';
import { NextRequest, NextResponse } from 'next/server';
import {
  adminPropertyInputSchema,
  estimateDriveMinutes,
  haversineKm,
} from '@/lib/admin-validators';
import { parseExtraSpecs, serializeProperty } from '@/lib/format';
import { requireApiRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';

export async function GET() {
  const auth = await requireApiRole(['admin']);
  if (!auth.ok) return auth.response;

  try {
    const rows = await prisma.property.findMany({
      include: {
        agent: {
          select: { id: true, name: true, email: true },
        },
        hotspots: {
          select: { hotspotId: true, distanceKm: true, driveMinutes: true },
        },
        _count: {
          select: { leads: true, surveys: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const data = rows.map((row) => {
      const s = serializeProperty(row);
      return {
        ...s,
        metaTitle: row.metaTitle ?? null,
        metaDescription: row.metaDescription ?? null,
        extraSpecs: parseExtraSpecs(row.extraSpecs),
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        agent: row.agent,
        hotspotIds: row.hotspots.map((h) => h.hotspotId),
        leadCount: row._count.leads,
        surveyCount: row._count.surveys,
      };
    });

    return NextResponse.json({ data }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Gagal memuat daftar properti.' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiRole(['admin']);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format payload properti tidak valid.' },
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
        error: parsed.error.issues[0]?.message || 'Data properti belum valid.',
        fieldErrors,
      },
      { status: 400 },
    );
  }

  const input = parsed.data;

  try {
    const duplicateSlug = await prisma.property.findUnique({
      where: { slug: input.slug },
      select: { id: true },
    });

    if (duplicateSlug) {
      return NextResponse.json(
        {
          error: 'Slug properti sudah dipakai unit lain. Gunakan slug berbeda.',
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

    const created = await prisma.$transaction(async (tx) => {
      const prop = await tx.property.create({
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
          extraSpecs: input.extraSpecs ? (input.extraSpecs as Prisma.InputJsonValue) : undefined,
          facilities: input.facilities as Prisma.InputJsonValue,
          images: input.images as Prisma.InputJsonValue,
          latitude: input.latitude,
          longitude: input.longitude,
          agentId: input.agentId,
        },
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

    const serialized = serializeProperty(created);

    return NextResponse.json(
      {
        data: {
          ...serialized,
          metaTitle: created.metaTitle ?? null,
          metaDescription: created.metaDescription ?? null,
          extraSpecs: parseExtraSpecs(created.extraSpecs),
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
          agent: created.agent,
          hotspotIds: created.hotspots.map((h) => h.hotspotId),
          leadCount: created._count.leads,
          surveyCount: created._count.surveys,
        },
        message: 'Properti baru berhasil ditambahkan.',
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal menyimpan properti baru.' },
      { status: 500 },
    );
  }
}
