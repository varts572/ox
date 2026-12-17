import { NextResponse } from 'next/server';
import { recordAuditLog } from '@/lib/audit-log';
import { buildCsvDocument } from '@/lib/csv';
import { requireApiRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';

export async function GET() {
  const auth = await requireApiRole(['admin']);
  if (!auth.ok) return auth.response;

  try {
    const optInUsers = await prisma.user.findMany({
      where: { promoOptIn: true },
      select: {
        name: true,
        email: true,
        phone: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const dateFmt = new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Jakarta',
    });

    const csv = buildCsvDocument(
      ['Nama', 'Email', 'No. WhatsApp', 'Tanggal Daftar'],
      optInUsers.map((u) => [
        u.name,
        u.email,
        u.phone ?? '',
        dateFmt.format(u.createdAt),
      ]),
    );

    await recordAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      action: 'promo.csv_exported',
      targetType: 'User',
      summary: `Admin mengunduh file CSV kontak promosi opt-in (${optInUsers.length} kontak).`,
      metadata: { exportedCount: optInUsers.length },
    });

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition':
          'attachment; filename="kontak-promo-optin-oxanoble.csv"',
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Gagal mengekspor CSV kontak promosi.' },
      { status: 500 },
    );
  }
}
