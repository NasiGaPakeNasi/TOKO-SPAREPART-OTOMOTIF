import React from 'react';

interface TopHeaderProps {
  title: string;
  subtitle: string;
  lastSyncedLabel: string;
  onOpenMobileMenu: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  title,
  subtitle,
  lastSyncedLabel,
  onOpenMobileMenu,
}) => {
  return (
    <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
      <div className="flex items-center gap-gutter-md min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low focus-visible:outline-2 focus-visible:outline-light-primary"
          aria-label="Buka navigasi"
        >
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            menu
          </span>
        </button>
        <div className="min-w-0">
          <h1 className="font-headline text-headline-lg text-light-on-surface truncate">
            {title}
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant truncate">
            {subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-gutter-md shrink-0">
        <span className="hidden sm:inline font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
          {lastSyncedLabel}
        </span>
        <span className="inline-flex items-center gap-1.5 px-gutter-sm py-0.5 rounded-sm bg-success-container text-on-success-container whitespace-nowrap shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
          <span className="font-label text-label-md">Master Bekasi Tersinkron</span>
        </span>
      </div>
    </header>
  );
};
