import React, { useMemo, useState } from 'react';
import {
  BranchCode,
  BranchNode,
  NodeStockItem,
  PartCatalogItem,
} from '../types/inventory';

interface StokSinkronisasiViewProps {
  branches: BranchNode[];
  catalog: PartCatalogItem[];
  stock: NodeStockItem[];
  onSyncAllNodes: () => void;
}

export const StokSinkronisasiView: React.FC<StokSinkronisasiViewProps> = ({
  branches,
  catalog,
  stock,
  onSyncAllNodes,
}) => {
  const [selectedBranch, setSelectedBranch] = useState<'ALL' | BranchCode>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showLowStockOnly, setShowLowStockOnly] = useState<boolean>(false);

  const enrichedRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return stock
      .map((row) => {
        const part = catalog.find((p) => p.code === row.partCode);
        const branch = branches.find((b) => b.code === row.branchCode);
        const stokTersedia = Math.max(0, row.stokFisik - row.stokDipesan);
        const isLow = stokTersedia < row.minStock;
        return {
          ...row,
          partName: part?.name ?? row.partCode,
          category: part?.category ?? 'Suku Cadang',
          unit: part?.unit ?? 'Pcs',
          branchName: branch?.name ?? row.branchCode,
          stokTersedia,
          isLow,
        };
      })
      .filter((row) => {
        if (selectedBranch !== 'ALL' && row.branchCode !== selectedBranch) return false;
        if (showLowStockOnly && !row.isLow) return false;
        if (query) {
          return (
            row.partCode.toLowerCase().includes(query) ||
            row.partName.toLowerCase().includes(query) ||
            row.branchCode.toLowerCase().includes(query)
          );
        }
        return true;
      });
  }, [stock, catalog, branches, selectedBranch, searchQuery, showLowStockOnly]);

  const summary = useMemo(() => {
    const totalFisik = enrichedRows.reduce((sum, r) => sum + r.stokFisik, 0);
    const totalDipesan = enrichedRows.reduce((sum, r) => sum + r.stokDipesan, 0);
    const totalTersedia = enrichedRows.reduce((sum, r) => sum + r.stokTersedia, 0);
    const lowCount = enrichedRows.filter((r) => r.isLow).length;
    return { totalFisik, totalDipesan, totalTersedia, lowCount };
  }, [enrichedRows]);

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Node Summary Strip (clean border-divided grid, no nested cards) */}
      <section
        aria-label="Ringkasan stok terdistribusi"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-light-outline-variant"
      >
        <div className="p-gutter-lg">
          <p className="font-label text-label-md text-light-on-surface-variant">
            Total Stok Fisik
          </p>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums mt-1">
            {summary.totalFisik.toLocaleString('id-ID')}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
            Unit tercatat di database node
          </p>
        </div>

        <div className="p-gutter-lg">
          <p className="font-label text-label-md text-light-on-surface-variant">
            Terkunci Transfer (<span className="font-mono">stok_dipesan</span>)
          </p>
          <p className="font-headline text-headline-lg text-warning tabular-nums mt-1">
            {summary.totalDipesan.toLocaleString('id-ID')}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
            Dialokasikan untuk pengiriman aktif
          </p>
        </div>

        <div className="p-gutter-lg">
          <p className="font-label text-label-md text-light-on-surface-variant">
            Stok Tersedia Jual
          </p>
          <p className="font-headline text-headline-lg text-light-primary tabular-nums mt-1">
            {summary.totalTersedia.toLocaleString('id-ID')}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
            Siap untuk transaksi kasir &amp; transfer
          </p>
        </div>

        <div className="p-gutter-lg">
          <p className="font-label text-label-md text-light-on-surface-variant">
            Item Di Bawah Batas Minimum
          </p>
          <p className="font-headline text-headline-lg text-light-error tabular-nums mt-1">
            {summary.lowCount}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
            Perlu pengajuan restock cabang
          </p>
        </div>
      </section>

      {/* Filter & Sync Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-light-surface-container rounded-lg">
          <button
            type="button"
            onClick={() => setSelectedBranch('ALL')}
            className={`px-3 py-1.5 rounded-md font-label text-label-md whitespace-nowrap transition-colors ${
              selectedBranch === 'ALL'
                ? 'bg-light-surface-container-lowest text-light-on-surface shadow-xs'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Semua Node
          </button>
          {branches.map((b) => (
            <button
              key={b.code}
              type="button"
              onClick={() => setSelectedBranch(b.code)}
              className={`px-3 py-1.5 rounded-md font-label text-label-md whitespace-nowrap transition-colors ${
                selectedBranch === b.code
                  ? 'bg-light-surface-container-lowest text-light-on-surface shadow-xs'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              {b.code} · {b.city}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari kode part atau nama barang..."
            className="w-64 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md focus:outline-2 focus:outline-light-primary"
          />
          <button
            type="button"
            onClick={() => setShowLowStockOnly((prev) => !prev)}
            className={`px-gutter-md py-gutter-sm rounded border font-label text-label-md whitespace-nowrap transition-colors ${
              showLowStockOnly
                ? 'bg-warning-container border-warning text-on-warning-container'
                : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
            }`}
          >
            Stok Menipis Saja
          </button>
          <button
            type="button"
            onClick={onSyncAllNodes}
            className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container whitespace-nowrap transition-colors"
          >
            Sinkronkan Semua Node
          </button>
        </div>
      </div>

      {/* Distributed Inventory Table */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">
                  Node Cabang
                </th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">
                  Kode Part
                </th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">
                  Nama Suku Cadang
                </th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant text-right">
                  Stok Fisik
                </th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant text-right">
                  Stok Dipesan
                </th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant text-right">
                  Stok Tersedia
                </th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">
                  Kondisi
                </th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant text-right">
                  Sinkronisasi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {enrichedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-gutter-lg py-gutter-xl text-center font-body text-body-md text-light-on-surface-variant"
                  >
                    Tidak ada data suku cadang yang cocok dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                enrichedRows.map((row) => (
                  <tr
                    key={`${row.branchCode}-${row.partCode}`}
                    className="hover:bg-light-surface-container-low/50"
                  >
                    <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                      <span className="font-mono text-mono-sm text-light-primary">
                        {row.branchCode}
                      </span>{' '}
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        · {row.branchName}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-primary whitespace-nowrap">
                      {row.partCode}
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      <p className="font-body text-body-md text-light-on-surface">
                        {row.partName}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {row.category} · Satuan {row.unit}
                      </p>
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-right tabular-nums">
                      {row.stokFisik}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-right tabular-nums text-warning">
                      {row.stokDipesan}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-right tabular-nums font-semibold">
                      {row.stokTersedia}
                    </td>
                    <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                      {row.isLow ? (
                        <span className="px-gutter-sm py-0.5 rounded-sm bg-warning-container text-on-warning-container font-label text-label-md">
                          Stok Menipis (Min {row.minStock})
                        </span>
                      ) : (
                        <span className="px-gutter-sm py-0.5 rounded-sm bg-success-container text-on-success-container font-label text-label-md">
                          Aman
                        </span>
                      )}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-right text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      {row.updatedAt}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
