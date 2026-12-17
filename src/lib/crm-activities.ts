import { z } from 'zod';
import { buildWhatsAppUrl, formatRupiahHuman } from '@/lib/format';

export const LEAD_ACTIVITY_TYPES = [
  'note',
  'stage_change',
  'wa_sent',
  'survey_created',
] as const;

export type LeadActivityType = (typeof LEAD_ACTIVITY_TYPES)[number];

export const crmLeadActivityCreateSchema = z.object({
  type: z.enum(['note', 'wa_sent']).default('note'),
  content: z
    .string()
    .trim()
    .min(1, 'Isi catatan aktivitas wajib diisi.')
    .max(1500, 'Catatan maksimal 1.500 karakter.'),
});

export type CrmLeadActivityCreateInput = z.infer<
  typeof crmLeadActivityCreateSchema
>;

export interface CrmWaTemplateInput {
  customerName: string;
  customerPhone: string;
  stage: string;
  propertyTitle?: string | null;
  propertyArea?: string | null;
  propertyPrice?: number | null;
  brandName?: string;
}

export interface CrmWaTemplateResult {
  buttonLabel: string;
  summaryText: string;
  message: string;
  waUrl: string;
}

export function buildCrmWaTemplate(
  lead: CrmWaTemplateInput,
): CrmWaTemplateResult {
  const brand = lead.brandName || 'Oxa Noble';
  const unitLabel = lead.propertyTitle
    ? `${lead.propertyTitle}${lead.propertyArea ? ` (${lead.propertyArea})` : ''}`
    : 'properti di kawasan PIK 1 & PIK 2';

  let buttonLabel: string;
  let summaryText: string;
  let message: string;

  switch (lead.stage) {
    case 'New Lead':
      buttonLabel = 'WA Sapaan & Konfirmasi Minat';
      summaryText = 'Template WA Sapaan & Konfirmasi Minat dikirim';
      message = [
        `Halo ${lead.customerName}, saya dari tim konsultan ${brand}.`,
        `Terima kasih telah menghubungi kami mengenai ${unitLabel}.`,
        'Apakah Bapak/Ibu berkenan jika saya kirimkan rincian unit dan denah lengkapnya, atau ada kriteria khusus yang sedang dicari?',
      ].join('\n');
      break;

    case 'Contacted':
    case 'Interested':
      buttonLabel = 'WA Tawarkan Jadwal Survei';
      summaryText = 'Template WA Penawaran Jadwal Survei dikirim';
      message = [
        `Halo ${lead.customerName}, menindaklanjuti ketertarikan Bapak/Ibu pada ${unitLabel}.`,
        'Unit ini masih tersedia untuk dilihat langsung. Kapan kira-kira waktu yang nyaman bagi Bapak/Ibu untuk jadwal survei lokasi (pilihan jam 09:00, 11:00, 14:00, atau 16:00 WIB)?',
      ].join('\n');
      break;

    case 'Survey Scheduled':
      buttonLabel = 'WA Pengingat Jadwal Survei';
      summaryText = 'Template WA Pengingat Jadwal Survei dikirim';
      message = [
        `Halo ${lead.customerName}, kami mengingatkan jadwal survei lokasi untuk ${unitLabel}.`,
        'Tim pendamping kami siap menyambut Bapak/Ibu sesuai jadwal. Mohon kabari apabila membutuhkan panduan titik temu cluster atau penyesuaian jam.',
      ].join('\n');
      break;

    case 'Negotiation': {
      const priceText = lead.propertyPrice
        ? ` (harga penawaran ${formatRupiahHuman(lead.propertyPrice)})`
        : '';
      buttonLabel = 'WA Follow-Up Penawaran';
      summaryText = 'Template WA Follow-Up Penawaran & Negosiasi dikirim';
      message = [
        `Halo ${lead.customerName}, saya ingin menindaklanjuti diskusi penawaran untuk ${unitLabel}${priceText}.`,
        'Apakah ada informasi tambahan yang Bapak/Ibu perlukan terkait skema pembayaran atau proses selanjutnya agar dapat segera kami bantu proses dengan pemilik?',
      ].join('\n');
      break;
    }

    default:
      buttonLabel = 'Kirim Follow-Up WhatsApp';
      summaryText = `Template WA Follow-Up (${lead.stage}) dikirim`;
      message = `Halo ${lead.customerName}, saya dari tim ${brand} ingin menyapa dan memastikan apakah masih ada kebutuhan properti di PIK 1 & PIK 2 yang dapat kami bantu.`;
      break;
  }

  return {
    buttonLabel,
    summaryText,
    message,
    waUrl: buildWhatsAppUrl(lead.customerPhone, message),
  };
}
