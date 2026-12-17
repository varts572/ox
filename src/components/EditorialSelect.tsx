'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { AppIcon, type AppIconName } from '@/components/AppIcon';

export interface EditorialSelectOption {
  value: string;
  label: string;
  description?: string;
  icon?: AppIconName;
}

export interface EditorialSelectProps {
  label: string;
  sheetTitle?: string;
  value: string;
  options: EditorialSelectOption[];
  onChange: (value: string) => void;
  icon?: AppIconName;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

export function EditorialSelect({
  label,
  sheetTitle,
  value,
  options,
  onChange,
  icon = 'sliders',
  placeholder = 'Pilih opsi',
  className = '',
  disabled = false,
}: EditorialSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxId = useId();
  const labelId = useId();

  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)');
    const syncViewport = () => setIsDesktop(media.matches);
    syncViewport();
    media.addEventListener('change', syncViewport);
    return () => media.removeEventListener('change', syncViewport);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleOutsideClick = (event: MouseEvent) => {
      if (!isDesktop) return;
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isOpen, isDesktop]);

  useEffect(() => {
    if (!isOpen || isDesktop) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, isDesktop]);

  const handleSelect = (optionValue: string) => {
    onChange(optionValue);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const renderOptionsList = (mobileSheet: boolean) => (
    <ul
      id={listboxId}
      role="listbox"
      aria-labelledby={labelId}
      className={mobileSheet ? 'space-y-1.5 max-h-[60dvh] overflow-y-auto px-4 py-2' : 'space-y-1'}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        const optIcon = opt.icon ?? icon;
        return (
          <li key={opt.value} role="option" aria-selected={active}>
            <button
              type="button"
              onClick={() => handleSelect(opt.value)}
              className={`w-full ${
                mobileSheet ? 'min-h-[56px]' : 'min-h-[52px]'
              } px-3.5 py-2.5 rounded-[14px] flex items-center justify-between gap-3 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
                active
                  ? 'bg-brand-primary-soft text-ink-primary'
                  : 'bg-transparent text-ink-primary hover:bg-surface-hover'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-[11px] bg-brand-secondary-soft text-brand-secondary-text flex items-center justify-center shrink-0">
                  <AppIcon name={optIcon} size={20} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold text-ink-primary leading-snug">
                    {opt.label}
                  </span>
                  {opt.description ? (
                    <span className="block text-[12px] text-ink-muted leading-snug mt-0.5">
                      {opt.description}
                    </span>
                  ) : null}
                </span>
              </span>

              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                  active
                    ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                    : 'border-line-strong bg-surface text-transparent'
                }`}
              >
                <AppIcon name="check" size={14} />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listboxId : undefined}
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full min-h-[48px] px-3.5 py-2 rounded-[16px] bg-surface border-[1.5px] border-line-strong hover:border-brand-secondary disabled:bg-surface-subtle disabled:text-ink-muted disabled:cursor-not-allowed flex items-center justify-between gap-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
      >
        <span className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-[11px] bg-brand-secondary-soft text-brand-secondary-text flex items-center justify-center shrink-0">
            <AppIcon name={selectedOption?.icon ?? icon} size={20} />
          </span>
          <span className="min-w-0">
            <span
              id={labelId}
              className="block text-[11px] font-bold tracking-[0.08em] uppercase text-ink-muted leading-none"
            >
              {label}
            </span>
            <span className="block text-[15px] font-bold text-ink-primary truncate mt-1 leading-tight">
              {selectedOption?.label ?? placeholder}
            </span>
          </span>
        </span>

        <span
          className={`w-7 h-7 rounded-full bg-surface-subtle text-ink-secondary flex items-center justify-center shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        >
          <AppIcon name="chevron-down" size={16} />
        </span>
      </button>

      {isOpen && isDesktop ? (
        <div className="absolute left-0 top-[calc(100%+8px)] min-w-[300px] w-full rounded-[20px] bg-surface border border-line-subtle shadow-floating p-2.5 z-[65]">
          {renderOptionsList(false)}
        </div>
      ) : null}

      {isOpen && !isDesktop ? (
        <div className="fixed inset-0 z-[70] flex flex-col justify-end lg:hidden">
          <button
            type="button"
            aria-label="Tutup pilihan"
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 bg-[#171512]/50 backdrop-blur-[2px]"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={labelId}
            className="relative z-10 rounded-t-[24px] bg-surface shadow-floating pb-[calc(16px+env(safe-area-inset-bottom))]"
          >
            <div className="pt-3 pb-2 flex justify-center">
              <span className="w-10 h-1.5 rounded-full bg-line-strong" />
            </div>
            <div className="px-4 pb-3 border-b border-line-subtle flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold tracking-[0.08em] uppercase text-ink-muted">
                  {label}
                </p>
                <h3 className="text-[18px] font-bold text-ink-primary">
                  {sheetTitle ?? `Pilih ${label}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="min-h-[48px] px-4 rounded-pill border-[1.5px] border-line-strong bg-surface hover:bg-surface-subtle text-[15px] font-semibold text-ink-primary inline-flex items-center gap-1.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
              >
                <AppIcon name="close" size={18} />
                <span>Tutup</span>
              </button>
            </div>
            {renderOptionsList(true)}
          </div>
        </div>
      ) : null}
    </div>
  );
}
