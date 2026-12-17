import type { Metadata } from 'next';
import { getFullBusinessAnalytics } from '@/lib/analytics-service';
import { requirePageRole } from '@/lib/guards';
import { AnalyticsClient } from './AnalyticsClient';

export const metadata: Metadata = {
  title: 'Analitik & Pertumbuhan Bisnis — Admin',
};

export default async function AdminAnalyticsPage() {
  // Proteksi ganda selain middleware: hanya role === 'admin'
  await requirePageRole(['admin'], '/admin/analitik');
  const initialData = await getFullBusinessAnalytics('30d');

  return <AnalyticsClient initialData={initialData} />;
}
