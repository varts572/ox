import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './tokens.css';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Oxa Noble — Properti Pilihan PIK 1 & PIK 2',
    template: '%s | Oxa Noble PIK 1 & 2',
  },
  description:
    'Katalog properti terkurasi di kawasan Pantai Indah Kapuk 1 dan PIK 2: Rumah, Apartemen, Ruko, Rukan, Gudang, dan Kavling.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#F6F4EF',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={plusJakarta.variable}>
      <body className="min-h-[100dvh] bg-canvas text-ink-primary font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
