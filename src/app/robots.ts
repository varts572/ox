import type { MetadataRoute } from 'next';

function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  return configured ? configured.replace(/\/$/, '') : 'http://localhost:3000';
}

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/kawasan',
          '/peta',
          '/pencarian-pintar',
          '/bandingkan',
          '/properti/',
          '/kebijakan-privasi',
          '/syarat-ketentuan',
        ],
        disallow: [
          '/admin',
          '/admin/',
          '/agen',
          '/agen/',
          '/api/',
          '/akun',
          '/favorit',
          '/survei-saya',
          '/masuk',
          '/daftar',
          '/lupa-sandi',
          '/reset-sandi',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
