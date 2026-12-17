import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export const AUDIT_ACTIONS = [
  'settings.wa_updated',
  'settings.updated',
  'property.updated',
  'property.deleted',
  'user.password_reset',
  'user.deleted',
  'promo.csv_exported',
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number] | string;

export interface RecordAuditLogInput {
  actorId?: string | null;
  actorEmail?: string | null;
  action: AuditAction;
  targetType: string;
  targetId?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
}

export async function recordAuditLog(
  input: RecordAuditLogInput,
): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        actorEmail: input.actorEmail ?? null,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId ?? null,
        summary: input.summary,
        metadata: input.metadata
          ? (input.metadata as Prisma.InputJsonValue)
          : undefined,
      },
    });
  } catch (error) {
    console.error(
      '[audit-log] Gagal mencatat audit log:',
      error instanceof Error ? error.message : String(error),
    );
  }
}
