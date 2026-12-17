import type { Metadata } from 'next';
import { DashboardClient } from '@/components/DashboardClient';
import { getFullBusinessAnalytics } from '@/lib/analytics-service';
import { getDashboardData } from '@/lib/dashboard';
import { requirePageRole } from '@/lib/guards';

export const metadata: Metadata = {
  title: 'Dashboard Admin',
};

export default async function AdminDashboardPage() {
  const user = await requirePageRole(['admin'], '/admin');
  const [data, analytics] = await Promise.all([
    getDashboardData(),
    getFullBusinessAnalytics('30d'),
  ]);

  return (
    <DashboardClient
      panel="admin"
      userName={user.name}
      data={{
        ...data,
        adminAnalytics: {
          propertyViews30d: analytics.traffic.totalPropertyViews,
          waCsClicks30d: analytics.traffic.totalWaCsClicks,
          inquiryRate30d: analytics.traffic.overallInquiryRate,
          overallScore: analytics.diagnostics.executive.overallScore,
          overallStatus: analytics.diagnostics.executive.status,
          situationSummary: analytics.diagnostics.executive.situationSummary,
          topActions: analytics.diagnostics.executive.topImprovements.slice(0, 3),
        },
      }}
    />
  );
}
