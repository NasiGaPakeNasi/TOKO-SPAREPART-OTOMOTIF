import React from 'react';
import { NavSection } from '../types/inventory';

interface SidebarProps {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  pendingRequestsCount: number;
  pendingQcCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItemConfig {
  id: NavSection;
  label: string;
  icon: string;
  badge?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeNav,
  onSelectNav,
  pendingRequestsCount,
  pendingQcCount,
  mobileOpen,
  onCloseMobile,
}) => {
  const navItems: NavItemConfig[] = [
    { id: 'stok', label: 'Stok & Sinkronisasi', icon: 'inventory_2' },
    { id: 'kasir', label: 'Kasir & Penjualan', icon: 'point_of_sale' },
    {
      id: 'transfer',
      label: 'Transfer Antar-Cabang',
      icon: 'local_shipping',
      badge: pendingRequestsCount > 0 ? pendingRequestsCount : undefined,
    },
    {
      id: 'qc',
      label: 'Penerimaan & QC',
      icon: 'fact_check',
      badge: pendingQcCount > 0 ? pendingQcCount : undefined,
    },
  ];

  const handleSelect = (id: NavSection) => {
    onSelectNav(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="w-64 h-full min-h-screen bg-light-surface-container-lowest border-r border-light-outline-variant flex flex-col justify-between">
      <div className="p-gutter-lg flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <div className="w-9 h-9 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                hub
              </span>
            </div>
            <div className="min-w-0">
              <p className="font-headline text-title-lg text-light-on-surface truncate">
                OtoPart Distribusi
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                Basis Data Terdistribusi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded text-light-on-surface-variant hover:bg-light-surface-container-low focus-visible:outline-2 focus-visible:outline-light-primary"
            aria-label="Tutup menu"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <nav aria-label="Navigasi utama" className="flex flex-col gap-gutter-xs">
          {navItems.map((item) => {
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full text-left flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-light-primary ${
                  isActive
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                }`}
              >
                <span className="flex items-center gap-gutter-sm min-w-0">
                  <span className="material-symbols-outlined text-title-lg shrink-0" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="font-label text-label-lg whitespace-nowrap truncate">
                    {item.label}
                  </span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`font-mono text-mono-sm tabular-nums px-1.5 py-0.5 rounded-sm shrink-0 ${
                      isActive
                        ? 'bg-light-primary-container text-light-on-primary-container'
                        : 'bg-light-surface-container text-light-on-surface-variant'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-gutter-md border-t border-light-outline-variant bg-light-surface-container-low">
        <div className="flex items-center justify-between gap-gutter-sm mb-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Node Aktif
          </span>
          <span className="inline-flex items-center gap-1.5 px-gutter-sm py-0.5 rounded-sm bg-success-container text-on-success-container">
            <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
            <span className="font-label text-label-md">Online</span>
          </span>
        </div>
        <p className="font-title text-title-md text-light-on-surface">
          Pusat Bekasi &amp; Cabang
        </p>
        <p className="font-mono text-mono-sm text-light-primary">
          BKS-01 ↔ BDG-03
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{sidebarContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
};
