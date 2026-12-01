import React, { useMemo, useState } from 'react';
import {
  BranchCode,
  BranchNode,
  NodeStockItem,
  PartCatalogItem,
  SalesTransaction,
  SalesTransactionLine,
} from '../types/inventory';

interface KasirPenjualanViewProps {
  branches: BranchNode[];
  catalog: PartCatalogItem[];
  stock: NodeStockItem[];
  sales: SalesTransaction[];
  onCompleteSale: (params: {
    branchCode: BranchCode;
    customerName: string;
    paymentMethod: 'Tunai' | 'QRIS' | 'Transfer Bank';
    items: SalesTransactionLine[];
  }) => void;
}

export const KasirPenjualanView: React.FC<KasirPenjualanViewProps> = ({
  branches,
  catalog,
  stock,
  sales,
  onCompleteSale,
}) => {
  const [activeBranch, setActiveBranch] = useState<BranchCode>('BDG-03');
  const [customerName, setCustomerName] = useState<string>('Bengkel Jaya Motor');
  const [paymentMethod, setPaymentMethod] = useState<'Tunai' | 'QRIS' | 'Transfer Bank'>('QRIS');
  const [selectedPartCode, setSelectedPartCode] = useState<string>('PRT-0028');
  const [qtyInput, setQtyInput] = useState<string>('2');
  const [cart, setCart] = useState<SalesTransactionLine[]>([]);
  const [saleError, setSaleError] = useState<string | null>(null);

  const branchParts = useMemo(() => {
    return catalog.map((part) => {
      const entry = stock.find(
        (s) => s.branchCode === activeBranch && s.partCode === part.code
      );
      const stokFisik = entry?.stokFisik ?? 0;
      const stokDipesan = entry?.stokDipesan ?? 0;
      const stokTersedia = Math.max(0, stokFisik - stokDipesan);
      return {
        ...part,
        stokFisik,
        stokDipesan,
        stokTersedia,
      };
    });
  }, [catalog, stock, activeBranch]);

  const currentPartInfo = useMemo(
    () => branchParts.find((p) => p.code === selectedPartCode) ?? branchParts[0],
    [branchParts, selectedPartCode]
  );

  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty * item.unitPrice, 0),
    [cart]
  );

  const handleBranchSwitch = (nextBranch: BranchCode) => {
    setActiveBranch(nextBranch);
    setCart([]);
    setSaleError(null);
  };

  const handleAddToCart = () => {
    setSaleError(null);
    const qty = parseInt(qtyInput, 10);
    if (!qty || qty <= 0) {
      setSaleError('Jumlah penjualan harus lebih dari 0.');
      return;
    }
    const existingQty =
      cart.find((c) => c.partCode === currentPartInfo.code)?.qty ?? 0;
    if (existingQty + qty > currentPartInfo.stokTersedia) {
      setSaleError(
        `Stok tersedia di ${activeBranch} hanya ${currentPartInfo.stokTersedia} ${currentPartInfo.unit} (${currentPartInfo.stokDipesan} unit terkunci untuk transfer).`
      );
      return;
    }

    setCart((prev) => {
      const exists = prev.find((c) => c.partCode === currentPartInfo.code);
      if (exists) {
        return prev.map((c) =>
          c.partCode === currentPartInfo.code ? { ...c, qty: c.qty + qty } : c
        );
      }
      return [
        ...prev,
        {
          partCode: currentPartInfo.code,
          partName: currentPartInfo.name,
          unit: currentPartInfo.unit,
          qty,
          unitPrice: currentPartInfo.unitPrice,
        },
      ];
    });
  };

  const handleSubmitSale = (e: React.FormEvent) => {
    e.preventDefault();
    setSaleError(null);
    if (cart.length === 0) {
      setSaleError('Tambahkan minimal satu suku cadang ke keranjang kasir.');
      return;
    }
    if (!customerName.trim()) {
      setSaleError('Masukkan nama pelanggan atau bengkel.');
      return;
    }

    onCompleteSale({
      branchCode: activeBranch,
      customerName: customerName.trim(),
      paymentMethod,
      items: cart,
    });
    setCart([]);
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* POS Policy Info */}
      <section className="bg-info-container border border-light-outline-variant rounded-xl px-gutter-lg py-gutter-md flex items-center gap-gutter-md">
        <span
          className="material-symbols-outlined text-info text-headline-md shrink-0"
          aria-hidden="true"
        >
          point_of_sale
        </span>
        <div>
          <p className="font-title text-title-md text-on-info-container">
            Transaksi Penjualan Langsung Cabang (POS)
          </p>
          <p className="font-body text-body-sm text-on-info-container">
            Penjualan kasir hanya dapat mengambil dari{' '}
            <span className="font-mono text-mono-sm font-medium">stok_tersedia</span>{' '}
            (<span className="font-mono text-mono-sm">stok_fisik - stok_dipesan</span>) dan langsung memotong stok cabang saat pembayaran selesai.
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left: Cashier Form */}
        <form
          onSubmit={handleSubmitSale}
          className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Input Penjualan Baru
            </h2>
            <select
              value={activeBranch}
              onChange={(e) => handleBranchSwitch(e.target.value as BranchCode)}
              aria-label="Pilih cabang kasir"
              className="rounded border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-1.5 font-mono text-mono-sm text-light-primary"
            >
              {branches.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.code} — {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Pelanggan / Bengkel
              </span>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md focus:outline-2 focus:outline-light-primary"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Metode Pembayaran
              </span>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(
                    e.target.value as 'Tunai' | 'QRIS' | 'Transfer Bank'
                  )
                }
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md focus:outline-2 focus:outline-light-primary"
              >
                <option value="QRIS">QRIS</option>
                <option value="Tunai">Tunai</option>
                <option value="Transfer Bank">Transfer Bank</option>
              </select>
            </label>
          </div>

          <div className="border-t border-light-outline-variant pt-gutter-md flex flex-col gap-gutter-sm">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-gutter-sm items-end">
              <label className="sm:col-span-7 flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Pilih Suku Cadang
                </span>
                <select
                  value={selectedPartCode}
                  onChange={(e) => {
                    setSaleError(null);
                    setSelectedPartCode(e.target.value);
                  }}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md focus:outline-2 focus:outline-light-primary"
                >
                  {branchParts.map((part) => (
                    <option key={part.code} value={part.code}>
                      {part.code} — {part.name} (Tersedia: {part.stokTersedia})
                    </option>
                  ))}
                </select>
              </label>

              <label className="sm:col-span-2 flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Qty
                </span>
                <input
                  type="number"
                  min={1}
                  value={qtyInput}
                  onChange={(e) => setQtyInput(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-mono text-mono-md tabular-nums"
                />
              </label>

              <button
                type="button"
                onClick={handleAddToCart}
                className="sm:col-span-3 px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-low font-label text-label-lg text-light-on-surface hover:bg-light-surface-container whitespace-nowrap"
              >
                + Tambah
              </button>
            </div>

            <p className="font-body text-body-sm text-light-on-surface-variant">
              Harga satuan: Rp {currentPartInfo.unitPrice.toLocaleString('id-ID')} ·
              Stok tersedia di <span className="font-mono">{activeBranch}</span>:{' '}
              <strong className="font-mono tabular-nums text-light-on-surface">
                {currentPartInfo.stokTersedia} {currentPartInfo.unit}
              </strong>
            </p>
          </div>

          {/* Cart Table */}
          <div className="border-t border-light-outline-variant pt-gutter-sm">
            {cart.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant py-gutter-md text-center">
                Keranjang transaksi masih kosong.
              </p>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead className="text-light-on-surface-variant">
                  <tr>
                    <th className="py-1 font-label text-label-md">Item</th>
                    <th className="py-1 font-label text-label-md text-right">Qty</th>
                    <th className="py-1 font-label text-label-md text-right">Subtotal</th>
                    <th className="py-1 font-label text-label-md text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {cart.map((item) => (
                    <tr key={item.partCode}>
                      <td className="py-2">
                        <span className="font-mono text-mono-sm text-light-primary">
                          {item.partCode}
                        </span>{' '}
                        <span className="font-body text-body-md">{item.partName}</span>
                      </td>
                      <td className="py-2 text-right font-mono text-mono-sm tabular-nums">
                        {item.qty} {item.unit}
                      </td>
                      <td className="py-2 text-right font-mono text-mono-sm tabular-nums">
                        Rp {(item.qty * item.unitPrice).toLocaleString('id-ID')}
                      </td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setCart((prev) =>
                              prev.filter((c) => c.partCode !== item.partCode)
                            )
                          }
                          className="text-light-error hover:underline font-label text-label-sm"
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {saleError && (
            <p className="font-body text-body-sm text-light-on-error-container bg-light-error-container px-gutter-md py-gutter-sm rounded">
              {saleError}
            </p>
          )}

          <div className="border-t border-light-outline-variant pt-gutter-md flex items-center justify-between gap-gutter-md">
            <div>
              <p className="font-label text-label-md text-light-on-surface-variant">
                Total Pembayaran
              </p>
              <p className="font-headline text-headline-md text-light-on-surface tabular-nums">
                Rp {cartTotal.toLocaleString('id-ID')}
              </p>
            </div>
            <button
              type="submit"
              className="px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors whitespace-nowrap"
            >
              Selesaikan Penjualan
            </button>
          </div>
        </form>

        {/* Right: Recent Sales History */}
        <div className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Riwayat Transaksi Keluar Terbaru
            </h2>
          </div>
          <div className="divide-y divide-light-outline-variant">
            {sales.map((tx) => (
              <div key={tx.id} className="p-gutter-lg flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="font-mono text-mono-md text-light-primary">
                      {tx.id}
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant">
                      · {tx.branchCode}
                    </span>
                  </div>
                  <span className="px-gutter-sm py-0.5 rounded-sm bg-success-container text-on-success-container font-label text-label-md">
                    Lunas · {tx.paymentMethod}
                  </span>
                </div>
                <p className="font-title text-title-md text-light-on-surface">
                  {tx.customerName}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {tx.items.map((i) => `${i.partName} (${i.qty} ${i.unit})`).join(', ')}
                </p>
                <div className="flex items-center justify-between pt-1">
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    {tx.dateLabel}
                  </span>
                  <span className="font-mono text-mono-md font-semibold tabular-nums text-light-on-surface">
                    Rp {tx.totalAmount.toLocaleString('id-ID')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
