import { AppIcon, type AppIconName } from '@/components/AppIcon';

export type BadgeStatusType =
  | 'Tersedia'
  | 'Terjual'
  | 'Menunggu'
  | 'Dikonfirmasi'
  | 'Selesai'
  | 'Dibatalkan'
  | 'Sehat'
  | 'Perlu Perhatian'
  | 'Kritis'
  | 'Siap'
  | 'Belum Siap'
  | 'Kekurangan Stok'
  | 'Seimbang'
  | 'Stok Berlebih'
  | string;

interface StatusStyle {
  bg: string;
  text: string;
  icon: AppIconName;
  label: string;
}

function resolveStatusStyle(status: BadgeStatusType): StatusStyle {
  switch (status) {
    case 'Tersedia':
      return {
        bg: 'bg-[var(--status-available-bg)]',
        text: 'text-[var(--status-available-text)]',
        icon: 'check-circle',
        label: 'Tersedia',
      };
    case 'Terjual':
      return {
        bg: 'bg-[var(--status-sold-bg)]',
        text: 'text-[var(--status-sold-text)]',
        icon: 'shield-check',
        label: 'Terjual',
      };
    case 'Menunggu':
      return {
        bg: 'bg-[var(--status-pending-bg)]',
        text: 'text-[var(--status-pending-text)]',
        icon: 'clock',
        label: 'Menunggu Konfirmasi',
      };
    case 'Dikonfirmasi':
      return {
        bg: 'bg-[var(--status-confirmed-bg)]',
        text: 'text-[var(--status-confirmed-text)]',
        icon: 'calendar',
        label: 'Survei Dikonfirmasi',
      };
    case 'Selesai':
      return {
        bg: 'bg-[var(--status-completed-bg)]',
        text: 'text-[var(--status-completed-text)]',
        icon: 'check-circle',
        label: 'Survei Selesai',
      };
    case 'Dibatalkan':
      return {
        bg: 'bg-[var(--status-cancelled-bg)]',
        text: 'text-[var(--status-cancelled-text)]',
        icon: 'x-circle',
        label: 'Dibatalkan',
      };
    case 'Sehat':
    case 'Siap':
    case 'Seimbang':
      return {
        bg: 'bg-[var(--status-available-bg)]',
        text: 'text-[var(--status-available-text)]',
        icon: 'check-circle',
        label: status,
      };
    case 'Perlu Perhatian':
    case 'Stok Berlebih':
      return {
        bg: 'bg-[var(--status-pending-bg)]',
        text: 'text-[var(--status-pending-text)]',
        icon: 'alert-circle',
        label: status,
      };
    case 'Kritis':
    case 'Belum Siap':
    case 'Kekurangan Stok':
      return {
        bg: 'bg-[var(--status-cancelled-bg)]',
        text: 'text-[var(--status-cancelled-text)]',
        icon: 'x-circle',
        label: status,
      };
    default:
      return {
        bg: 'bg-surface-subtle',
        text: 'text-ink-secondary',
        icon: 'check-circle',
        label: status,
      };
  }
}

export interface StatusBadgeProps {
  status: BadgeStatusType;
  customLabel?: string;
  className?: string;
}

export function StatusBadge({
  status,
  customLabel,
  className = '',
}: StatusBadgeProps) {
  const style = resolveStatusStyle(status);

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-[13px] font-bold leading-none ${style.bg} ${style.text} ${className}`}
    >
      <AppIcon name={style.icon} size={16} />
      <span>{customLabel ?? style.label}</span>
    </span>
  );
}
