import { formatIndonesianDate, SURVEY_TIME_SLOTS, type SurveyTimeSlot } from '@/lib/validators';

export const ACTIVE_SURVEY_SLOT_STATUSES = ['Menunggu', 'Dikonfirmasi'] as const;

export interface SurveySlotCandidate {
  propertyId: string;
  agentId: string | null;
  surveyTime: string;
  status: string;
}

export function findConflictingSlots(
  existingSurveys: readonly SurveySlotCandidate[],
  targetPropertyId: string,
  targetAgentId: string | null,
): SurveyTimeSlot[] {
  const booked = new Set<SurveyTimeSlot>();

  for (const sv of existingSurveys) {
    if (
      !ACTIVE_SURVEY_SLOT_STATUSES.includes(
        sv.status as (typeof ACTIVE_SURVEY_SLOT_STATUSES)[number],
      )
    ) {
      continue;
    }

    const sameProperty = sv.propertyId === targetPropertyId;
    const sameAgent =
      Boolean(targetAgentId) &&
      Boolean(sv.agentId) &&
      sv.agentId === targetAgentId;

    if (
      (sameProperty || sameAgent) &&
      SURVEY_TIME_SLOTS.includes(sv.surveyTime as SurveyTimeSlot)
    ) {
      booked.add(sv.surveyTime as SurveyTimeSlot);
    }
  }

  return SURVEY_TIME_SLOTS.filter((slot) => booked.has(slot));
}

export function isSurveySlotConflicting(
  existingSurveys: readonly SurveySlotCandidate[],
  targetPropertyId: string,
  targetAgentId: string | null,
  targetTime: string,
): boolean {
  const booked = findConflictingSlots(
    existingSurveys,
    targetPropertyId,
    targetAgentId,
  );
  return booked.includes(targetTime as SurveyTimeSlot);
}

export function buildSurveyConfirmationWaMessage(params: {
  customerName: string;
  propertyTitle: string;
  surveyDateIso: string;
  surveyTime: string;
  status: string;
  brandName?: string;
}): string {
  const brand = params.brandName || 'Oxa Noble';
  const dateLabel = formatIndonesianDate(params.surveyDateIso);

  const statusText =
    params.status === 'Dikonfirmasi'
      ? 'Survei Dikonfirmasi'
      : params.status === 'Menunggu'
        ? 'Menunggu Konfirmasi'
        : params.status === 'Selesai'
          ? 'Survei Selesai'
          : params.status;

  const closing =
    params.status === 'Dikonfirmasi'
      ? 'Tim pendamping kami siap menyambut kehadiran Bapak/Ibu di lokasi. Jika ada perubahan waktu, silakan balas pesan ini.'
      : params.status === 'Menunggu'
        ? 'Mohon konfirmasi kesediaan waktu Bapak/Ibu agar kami dapat menyiapkan akses cluster dan titik temu.'
        : 'Terima kasih telah berkunjung bersama kami. Silakan hubungi kami bila memerlukan informasi tambahan.';

  return [
    `Halo ${params.customerName}, saya dari tim ${brand} ingin mengonfirmasi/mengingatkan jadwal survei properti Anda:`,
    `• Unit: ${params.propertyTitle}`,
    `• Tanggal: ${dateLabel}`,
    `• Jam: ${params.surveyTime}`,
    `• Status Jadwal: ${statusText}`,
    '',
    closing,
  ].join('\n');
}
