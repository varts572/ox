import { NextRequest, NextResponse } from 'next/server';
import { recordAuditLog } from '@/lib/audit-log';
import { hashPassword } from '@/lib/auth';
import { adminAgentUpdateSchema } from '@/lib/crm-validators';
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
      { error: 'ID pengguna tidak valid.' },
      { status: 400 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format pembaruan akun tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = adminAgentUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Pembaruan akun tidak valid.' },
      { status: 400 },
    );
  }

  try {
    const existing = await prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, role: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: 'Akun pengguna tidak ditemukan.' },
        { status: 404 },
      );
    }

    // Cegah admin menurunkan role dirinya sendiri atau menghilangkan admin terakhir
    if (parsed.data.role && parsed.data.role !== 'admin') {
      if (existing.id === auth.user.id) {
        return NextResponse.json(
          { error: 'Anda tidak dapat menurunkan role akun Anda sendiri.' },
          { status: 400 },
        );
      }
      if (existing.role === 'admin') {
        const adminCount = await prisma.user.count({
          where: { role: 'admin' },
        });
        if (adminCount <= 1) {
          return NextResponse.json(
            { error: 'Tidak dapat mengubah role satu-satunya akun Admin.' },
            { status: 400 },
          );
        }
      }
    }

    const updateData: {
      name?: string;
      phone?: string | null;
      passwordHash?: string;
      tokenVersion?: { increment: number };
      role?: string;
    } = {};

    if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
    if (parsed.data.phone !== undefined) {
      updateData.phone = parsed.data.phone ?? null;
    }
    if (parsed.data.role !== undefined) updateData.role = parsed.data.role;
    if (parsed.data.password) {
      updateData.passwordHash = await hashPassword(parsed.data.password);
      updateData.tokenVersion = { increment: 1 };
    }

    const updated = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        promoOptIn: true,
        createdAt: true,
        _count: {
          select: {
            customerSurveys: true,
            favorites: true,
          },
        },
      },
    });

    if (parsed.data.password) {
      await recordAuditLog({
        actorId: auth.user.id,
        actorEmail: auth.user.email,
        action: 'user.password_reset',
        targetType: 'User',
        targetId: updated.id,
        summary: `Admin mengubah kata sandi akun ${updated.name} (${updated.email}) via edit pengguna.`,
      });
    }

    return NextResponse.json(
      {
        data: {
          id: updated.id,
          name: updated.name,
          email: updated.email,
          phone: updated.phone,
          role: updated.role,
          promoOptIn: updated.promoOptIn,
          createdAt: updated.createdAt.toISOString(),
          surveyCount: updated._count.customerSurveys,
          favoriteCount: updated._count.favorites,
        },
        message: `Akun "${updated.name}" berhasil diperbarui.`,
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal memperbarui akun pengguna.' },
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
      { error: 'ID pengguna tidak valid.' },
      { status: 400 },
    );
  }

  if (id === auth.user.id) {
    return NextResponse.json(
      { error: 'Anda tidak dapat menghapus akun Anda sendiri.' },
      { status: 400 },
    );
  }

  try {
    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, name: true, email: true },
    });

    if (!target) {
      return NextResponse.json(
        { error: 'Akun pengguna tidak ditemukan.' },
        { status: 404 },
      );
    }

    if (target.role === 'admin') {
      const adminCount = await prisma.user.count({
        where: { role: 'admin' },
      });
      if (adminCount <= 1) {
        return NextResponse.json(
          { error: 'Tidak dapat menghapus satu-satunya akun Administrator.' },
          { status: 400 },
        );
      }
    }

    await prisma.user.delete({ where: { id } });

    await recordAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      action: 'user.deleted',
      targetType: 'User',
      targetId: target.id,
      summary: `Admin menghapus akun ${target.role} "${target.name}" (${target.email}).`,
      metadata: { deletedRole: target.role, deletedEmail: target.email },
    });

    return NextResponse.json(
      { message: `Akun "${target.name}" berhasil dihapus.` },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal menghapus akun pengguna.' },
      { status: 500 },
    );
  }
}
