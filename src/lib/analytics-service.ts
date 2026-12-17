import {
  aggregateBusinessAnalytics,
  type AnalyticsRange,
} from '@/lib/analytics-engine';
import {
  buildFullDiagnostics,
  type FullAnalyticsPayload,
} from '@/lib/analytics-insights';

export async function getFullBusinessAnalytics(
  range: AnalyticsRange = '30d',
): Promise<FullAnalyticsPayload> {
  const metrics = await aggregateBusinessAnalytics(range);
  const diagnostics = buildFullDiagnostics(metrics);
  return {
    ...metrics,
    diagnostics,
  };
}
