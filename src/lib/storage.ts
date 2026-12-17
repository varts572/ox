import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

export const ALLOWED_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIMES)[number];

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const DEFAULT_BUCKET = 'property-images';

const MIME_TO_EXT: Record<AllowedImageMime, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export interface UploadImageResult {
  url: string;
  path: string;
  storage: 'supabase' | 'local-fallback';
}

function detectMimeFromMagicBytes(buffer: Buffer): AllowedImageMime | null {
  if (buffer.length < 12) return null;

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  const riff = buffer.subarray(0, 4).toString('ascii');
  const webp = buffer.subarray(8, 12).toString('ascii');
  if (riff === 'RIFF' && webp === 'WEBP') {
    return 'image/webp';
  }

  return null;
}

function sanitizeFolder(folder: string): string {
  const cleaned = folder.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
  return cleaned || 'properties';
}

function isSupabaseConfigured(): boolean {
  const url = process.env.SUPABASE_URL?.trim() ?? '';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '';
  return (
    url.startsWith('https://') &&
    !url.includes('PROJECT_REF') &&
    key.length > 20 &&
    !key.includes('ganti_dengan')
  );
}

export async function uploadValidatedImage(
  file: File,
  folder = 'properties',
): Promise<UploadImageResult> {
  if (file.size === 0) {
    throw new Error('File gambar kosong.');
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new Error('Ukuran gambar melebihi batas maksimal 5MB.');
  }
  if (!ALLOWED_IMAGE_MIMES.includes(file.type as AllowedImageMime)) {
    throw new Error('Format gambar harus JPG, PNG, atau WebP.');
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detectedMime = detectMimeFromMagicBytes(buffer);
  if (!detectedMime || detectedMime !== file.type) {
    throw new Error('Isi file tidak cocok dengan format gambar yang diizinkan.');
  }

  const safeFolder = sanitizeFolder(folder);
  const ext = MIME_TO_EXT[detectedMime];
  const objectPath = `${safeFolder}/${Date.now()}-${randomUUID()}.${ext}`;

  if (isSupabaseConfigured()) {
    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );

    const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || DEFAULT_BUCKET;
    const { error } = await supabase.storage.from(bucket).upload(objectPath, buffer, {
      contentType: detectedMime,
      cacheControl: '31536000',
      upsert: false,
    });

    if (error) {
      throw new Error(`Gagal mengunggah gambar ke storage: ${error.message}`);
    }

    const { data } = supabase.storage.from(bucket).getPublicUrl(objectPath);
    return {
      url: data.publicUrl,
      path: objectPath,
      storage: 'supabase',
    };
  }

  // shortcut: fallback lokal hanya untuk dev/tes awal sebelum bucket Supabase aktif
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Konfigurasi Supabase Storage belum lengkap untuk lingkungan produksi.');
  }

  const localDir = path.join(process.cwd(), 'public', 'uploads', safeFolder);
  await mkdir(localDir, { recursive: true });
  const fileName = path.basename(objectPath);
  await writeFile(path.join(localDir, fileName), buffer);

  return {
    url: `/uploads/${safeFolder}/${fileName}`,
    path: objectPath,
    storage: 'local-fallback',
  };
}
