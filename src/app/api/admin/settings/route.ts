import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { recordAuditLog } from '@/lib/audit-log';
import { adminSettingsUpdateSchema } from '@/lib/crm-validators';
import { requireApiRole } from '@/lib/guards';
import { prisma } from '@/lib/prisma';
import { getSiteSettings } from '@/lib/settings';

export async function GET() {
  const auth = await requireApiRole(['admin']);
  if (!auth.ok) return auth.response;

  const settings = await getSiteSettings();
  return NextResponse.json({ data: settings }, { status: 200 });
}

export async function PUT(request: NextRequest) {
  const auth = await requireApiRole(['admin']);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format pengaturan situs tidak valid.' },
      { status: 400 },
    );
  }

  const parsed = adminSettingsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || 'Periksa kembali isian pengaturan.',
        fieldErrors,
      },
      { status: 400 },
    );
  }

  const entries: Array<{ key: string; value: string }> = [
    { key: 'brand_name', value: parsed.data.brand_name },
    { key: 'brand_logo_url', value: parsed.data.brand_logo_url },
    { key: 'admin_wa_number', value: parsed.data.admin_wa_number },
    { key: 'cs_wa_number', value: parsed.data.cs_wa_number },
  ];

  try {
    const previous = await getSiteSettings();
    const waChanged =
      previous.admin_wa_number !== parsed.data.admin_wa_number ||
      previous.cs_wa_number !== parsed.data.cs_wa_number;

    await prisma.$transaction(
      entries.map((entry) =>
        prisma.siteSetting.upsert({
          where: { key: entry.key },
          update: { value: entry.value },
          create: { key: entry.key, value: entry.value },
        }),
      ),
    );

    revalidatePath('/', 'layout');
    revalidatePath('/admin', 'layout');
    revalidatePath('/agen', 'layout');

    await recordAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      action: waChanged ? 'settings.wa_updated' : 'settings.updated',
      targetType: 'SiteSetting',
      summary: waChanged
        ? `Admin memperbarui nomor WhatsApp situs (Admin WA: ${parsed.data.admin_wa_number}, CS WA: ${parsed.data.cs_wa_number}).`
        : `Admin memperbarui pengaturan brand situs (${parsed.data.brand_name}).`,
      metadata: {
        brandName: parsed.data.brand_name,
        adminWaChanged: previous.admin_wa_number !== parsed.data.admin_wa_number,
        csWaChanged: previous.cs_wa_number !== parsed.data.cs_wa_number,
        previousAdminWa: previous.admin_wa_number,
        newAdminWa: parsed.data.admin_wa_number,
        previousCsWa: previous.cs_wa_number,
        newCsWa: parsed.data.cs_wa_number,
      },
    });

    return NextResponse.json(
      {
        data: parsed.data,
        message:
          'Pengaturan brand dan nomor WhatsApp berhasil diperbarui di seluruh situs.',
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal menyimpan pengaturan situs.' },
      { status: 500 },
    );
  }
}
