import type { ReactNode } from 'react';
import { CompareProvider } from '@/components/CompareProvider';
import { PublicShell } from '@/components/PublicShell';
import { getSessionUser } from '@/lib/auth';
import { getSiteSettings } from '@/lib/settings';

export default async function PublicLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [settings, user] = await Promise.all([
    getSiteSettings(),
    getSessionUser(),
  ]);

  return (
    <CompareProvider>
      <PublicShell settings={settings} user={user}>
        {children}
      </PublicShell>
    </CompareProvider>
  );
}
