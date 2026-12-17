import { NextRequest, NextResponse } from 'next/server';
import { requireApiRole } from '@/lib/guards';
import { uploadValidatedImage } from '@/lib/storage';

const ALLOWED_FOLDERS = ['properties', 'brand'] as const;

export async function POST(request: NextRequest) {
  const auth = await requireApiRole(['admin']);
  if (!auth.ok) return auth.response;

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const rawFolder = formData.get('folder');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'File gambar wajib disertakan pada field "file".' },
        { status: 400 },
      );
    }

    const folder =
      typeof rawFolder === 'string' &&
      ALLOWED_FOLDERS.includes(rawFolder as (typeof ALLOWED_FOLDERS)[number])
        ? rawFolder
        : 'properties';

    const uploaded = await uploadValidatedImage(file, folder);

    return NextResponse.json(
      {
        data: uploaded,
        message: 'Gambar berhasil diunggah.',
      },
      { status: 201 },
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Gagal mengunggah gambar ke storage.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
