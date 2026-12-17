import type { Metadata } from 'next';
import { DashboardClient } from '@/components/DashboardClient';
import { getDashboardData } from '@/lib/dashboard';
import { requirePageRole } from '@/lib/guards';

export const metadata: Metadata = {
  title: 'Dashboard Agen',
};

export default async function AgenDashboardPage() {
  const user = await requirePageRole(['agen'], '/agen');
  // Scope otomatis ke agentId milik agen yang sedang login
  const data = await getDashboardData({ agentId: user.id });

  return <DashboardClient panel="agen" userName={user.name} data={data} />;
}
