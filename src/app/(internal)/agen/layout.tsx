import type { ReactNode } from 'react';
import { InternalShell } from '@/components/InternalShell';
import { requirePageRole } from '@/lib/guards';
import { getSiteSettings } from '@/lib/settings';

export default async function AgenLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [user, settings] = await Promise.all([
    requirePageRole(['agen'], '/agen'),
    getSiteSettings(),
  ]);

  return (
    <InternalShell user={user} settings={settings} panel="agen">
      {children}
    </InternalShell>
  );
}
