import { AppIcon, type AppIconName } from '@/components/AppIcon';

export interface EmptyStateProps {
  icon?: AppIconName;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon = 'search',
  title,
  description,
  actionLabel = 'Reset Semua Filter',
  onAction,
}: EmptyStateProps) {
  return (
    <div className="bg-surface border border-line-subtle rounded-[20px] p-8 text-center max-w-md mx-auto shadow-card">
      <div className="w-12 h-12 rounded-2xl bg-brand-secondary-soft text-brand-secondary-text mx-auto flex items-center justify-center">
        <AppIcon name={icon} size={24} />
      </div>

      <h3 className="mt-4 text-[19px] font-bold text-ink-primary leading-snug">
        {title}
      </h3>

      <p className="mt-2 text-[16px] text-ink-secondary leading-relaxed">
        {description}
      </p>

      {onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-6 min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
        >
          <AppIcon name="sliders" size={20} />
          <span>{actionLabel}</span>
        </button>
      ) : null}
    </div>
  );
}
