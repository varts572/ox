import type {
  DiagnosticImprovement,
  DiagnosticStatus,
} from '@/lib/analytics-insights';
import { prisma } from '@/lib/prisma';
import { PROPERTY_CATEGORIES } from '@/lib/properties';

export interface DashboardKpis {
  availableUnits: number;
  newLeadsThisWeek: number;
  activeSurveys: number;
  soldUnitsThisMonth: number;
}

export interface AdminTrafficSummary30d {
  propertyViews30d: number;
  waCsClicks30d: number;
  inquiryRate30d: number;
  overallScore: number;
  overallStatus: DiagnosticStatus;
  situationSummary: string;
  topActions: DiagnosticImprovement[];
}

export interface CategoryAreaChartPoint {
  category: string;
  pik1: number;
  pik2: number;
}

export interface PipelineAreaChartPoint {
  stage: string;
  pik1: number;
  pik2: number;
}

export interface DashboardRecentLead {
  id: string;
  customerName: string;
  customerPhone: string;
  source: string;
  stage: string;
  propertyTitle: string | null;
  propertyArea: string | null;
  agentName: string | null;
  createdAt: string;
}

export interface DashboardUpcomingSurvey {
  id: string;
  customerName: string;
  customerPhone: string;
  surveyDate: string;
  surveyTime: string;
  status: string;
  propertyTitle: string;
  propertyArea: string;
  agentName: string | null;
}

export interface DashboardData {
  kpis: DashboardKpis;
  adminAnalytics?: AdminTrafficSummary30d;
  inventoryChart: CategoryAreaChartPoint[];
  pipelineChart: PipelineAreaChartPoint[];
  recentLeads: DashboardRecentLead[];
  upcomingSurveys: DashboardUpcomingSurvey[];
}

const PIPELINE_CHART_STAGES = [
  'New Lead',
  'Contacted',
  'Interested',
  'Survey Scheduled',
  'Negotiation',
  'Closed',
] as const;

export async function getDashboardData(options?: {
  agentId?: string;
}): Promise<DashboardData> {
  const agentId = options?.agentId;
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const startOfMonth = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  );

  const propertyScope = agentId ? { agentId } : {};
  const leadScope = agentId ? { agentId } : {};
  const surveyScope = agentId ? { agentId } : {};

  const [
    availableUnits,
    newLeadsThisWeek,
    activeSurveys,
    soldUnitsThisMonth,
    allScopedProperties,
    allScopedLeads,
    recentLeadRows,
    upcomingSurveyRows,
  ] = await Promise.all([
    prisma.property.count({
      where: { ...propertyScope, status: 'Tersedia' },
    }),
    prisma.lead.count({
      where: { ...leadScope, createdAt: { gte: sevenDaysAgo } },
    }),
    prisma.survey.count({
      where: {
        ...surveyScope,
        status: { in: ['Menunggu', 'Dikonfirmasi'] },
      },
    }),
    prisma.property.count({
      where: {
        ...propertyScope,
        status: 'Terjual',
        updatedAt: { gte: startOfMonth },
      },
    }),
    prisma.property.findMany({
      where: propertyScope,
      select: { category: true, area: true },
    }),
    prisma.lead.findMany({
      where: leadScope,
      select: {
        stage: true,
        property: { select: { area: true } },
      },
    }),
    prisma.lead.findMany({
      where: leadScope,
      include: {
        property: { select: { title: true, area: true } },
        agent: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 6,
    }),
    prisma.survey.findMany({
      where: {
        ...surveyScope,
        status: { in: ['Menunggu', 'Dikonfirmasi'] },
      },
      include: {
        property: { select: { title: true, area: true } },
        agent: { select: { name: true } },
      },
      orderBy: [{ surveyDate: 'asc' }, { createdAt: 'desc' }],
      take: 6,
    }),
  ]);

  const inventoryChart: CategoryAreaChartPoint[] = PROPERTY_CATEGORIES.map(
    (category) => {
      let pik1 = 0;
      let pik2 = 0;
      for (const prop of allScopedProperties) {
        if (prop.category !== category) continue;
        if (prop.area === 'PIK 1') pik1 += 1;
        else if (prop.area === 'PIK 2') pik2 += 1;
      }
      return { category, pik1, pik2 };
    },
  );

  const pipelineChart: PipelineAreaChartPoint[] = PIPELINE_CHART_STAGES.map(
    (stage) => {
      let pik1 = 0;
      let pik2 = 0;
      for (const lead of allScopedLeads) {
        if (lead.stage !== stage) continue;
        if (lead.property?.area === 'PIK 1') pik1 += 1;
        else pik2 += 1;
      }
      return { stage, pik1, pik2 };
    },
  );

  return {
    kpis: {
      availableUnits,
      newLeadsThisWeek,
      activeSurveys,
      soldUnitsThisMonth,
    },
    inventoryChart,
    pipelineChart,
    recentLeads: recentLeadRows.map((row) => ({
      id: row.id,
      customerName: row.customerName,
      customerPhone: row.customerPhone,
      source: row.source,
      stage: row.stage,
      propertyTitle: row.property?.title ?? null,
      propertyArea: row.property?.area ?? null,
      agentName: row.agent?.name ?? null,
      createdAt: row.createdAt.toISOString(),
    })),
    upcomingSurveys: upcomingSurveyRows.map((row) => ({
      id: row.id,
      customerName: row.customerName,
      customerPhone: row.customerPhone,
      surveyDate: row.surveyDate.toISOString(),
      surveyTime: row.surveyTime,
      status: row.status,
      propertyTitle: row.property.title,
      propertyArea: row.property.area,
      agentName: row.agent?.name ?? null,
    })),
  };
}
