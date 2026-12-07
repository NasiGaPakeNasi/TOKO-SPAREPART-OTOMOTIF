import { useEffect, useState } from 'react';
import { KasirPenjualanView } from './components/KasirPenjualanView';
import { PenerimaanQcView } from './components/PenerimaanQcView';
import { Sidebar } from './components/Sidebar';
import { StokSinkronisasiView } from './components/StokSinkronisasiView';
import { TopHeader } from './components/TopHeader';
import { TransferAntarCabangView } from './components/TransferAntarCabangView';
import {
  BranchCode,
  BranchNode,
  NavSection,
  NodeStockItem,
  PartCatalogItem,
  RequestPriority,
  SalesTransaction,
  SalesTransactionLine,
  ShipmentItem,
  TransferRequest,
  TransferRequestLine,
} from './types/inventory';

const API_URL = 'http://localhost:5000/api';

const FALLBACK_BRANCHES: BranchNode[] = [
  { code: 'BKS-01', name: 'Pusat Bekasi', role: 'Pusat', city: 'Bekasi', lastSync: '-', status: 'Online' },
  { code: 'JKT-05', name: 'Toko Jakarta', role: 'Cabang', city: 'Jakarta', lastSync: '-', status: 'Sinkronisasi' },
  { code: 'SMG-04', name: 'Toko Semarang', role: 'Cabang', city: 'Semarang', lastSync: '-', status: 'Sinkronisasi' },
  { code: 'SBY-02', name: 'Toko Surabaya', role: 'Cabang', city: 'Surabaya', lastSync: '-', status: 'Sinkronisasi' },
  { code: 'BDG-03', name: 'Toko Bandung', role: 'Cabang', city: 'Bandung', lastSync: '-', status: 'Sinkronisasi' },
  { code: 'MLG-06', name: 'Toko Malang', role: 'Cabang', city: 'Malang', lastSync: '-', status: 'Sinkronisasi' },
];

const FALLBACK_CATALOG: PartCatalogItem[] = [
  { code: 'SP001', name: 'Kampas Rem Depan', category: 'Sistem Pengereman', unit: 'Set', unitPrice: 65000 },
  { code: 'SP002', name: 'Busi', category: 'Sistem Pengapian', unit: 'Pcs', unitPrice: 25000 },
  { code: 'SP003', name: 'Filter Udara', category: 'Sistem Penyaringan', unit: 'Pcs', unitPrice: 50000 },
  { code: 'SP004', name: 'V-Belt CVT', category: 'Sistem Transmisi', unit: 'Pcs', unitPrice: 110000 },
  { code: 'SP005', name: 'Kampas Rem Mobil', category: 'Sistem Pengereman', unit: 'Set', unitPrice: 155000 },
  { code: 'SP006', name: 'Filter Oli Mobil', category: 'Sistem Pelumasan', unit: 'Pcs', unitPrice: 45000 },
  { code: 'SP007', name: 'Wiper Mobil', category: 'Aksesoris Kendaraan', unit: 'Set', unitPrice: 75000 },
  { code: 'SP008', name: 'Aki Mobil', category: 'Sistem Kelistrikan', unit: 'Unit', unitPrice: 780000 },
];

const HEADER_META: Record<NavSection, { title: string; subtitle: string }> = {
  transfer: {
    title: 'Permintaan & Pengiriman Antar-Cabang',
    subtitle: 'Alur PERMINTAAN_BARANG ke PENGIRIMAN_BARANG antar-node cabang',
  },
  stok: {
    title: 'Stok & Sinkronisasi Node',
    subtitle: 'Pemantauan stok_fisik, stok_dipesan, dan stok_tersedia di seluruh cabang',
  },
  kasir: {
    title: 'Kasir & Penjualan Cabang',
    subtitle: 'Transaksi penjualan keluar langsung ke pelanggan dan bengkel mitra',
  },
  qc: {
    title: 'Penerimaan Barang & QC',
    subtitle: 'Inspeksi barang masuk antar-cabang dan pelepasan kunci stok_dipesan',
  },
};

export default function App() {
  const [activeNav, setActiveNav] = useState<NavSection>('transfer');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [branches, setBranches] = useState<BranchNode[]>(FALLBACK_BRANCHES);
  const [catalog, setCatalog] = useState<PartCatalogItem[]>(FALLBACK_CATALOG);
  const [stock, setStock] = useState<NodeStockItem[]>([]);
  const [requests, setRequests] = useState<TransferRequest[]>([]);
  const [shipments, setShipments] = useState<ShipmentItem[]>([]);
  const [sales, setSales] = useState<SalesTransaction[]>([]);
  const [highlightedQcShipmentId, setHighlightedQcShipmentId] = useState<string | null>(null);
  const [lastSyncedLabel, setLastSyncedLabel] = useState<string>('Menghubungkan...');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 5000);
  };

  const fetchClusterData = async () => {
    try {
      const res = await fetch(`${API_URL}/sync`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (data.branches?.length) setBranches(data.branches);
      if (data.catalog?.length) setCatalog(data.catalog);
      if (data.stock) setStock(data.stock);
      if (data.requests) setRequests(data.requests);
      if (data.shipments) setShipments(data.shipments);
      if (data.sales) setSales(data.sales);

      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      setLastSyncedLabel(`Sinkron: ${hh}:${mm} WIB`);
    } catch (err) {
      setLastSyncedLabel('Backend Offline');
      console.error('Gagal narik data dari backend:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchClusterData();
  }, []);

  const handleReviseRequest = (
    requestId: string,
    updatedItems: TransferRequestLine[]
  ) => {
    setRequests((prev) =>
      prev.map((req) =>
        req.id === requestId ? { ...req, items: updatedItems } : req
      )
    );

    fetch(`${API_URL}/requests/${requestId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: updatedItems }),
    }).catch((err) => console.error('Gagal simpan revisi:', err));

    showToast(`Jumlah disetujui untuk ${requestId} berhasil diperbarui.`);
  };

  const handleApproveAndDispatch = ({
    requestId,
    courier,
    trackingNumber,
    dispatchedBy,
  }: {
    requestId: string;
    courier: string;
    trackingNumber: string;
    dispatchedBy: string;
  }) => {
    const targetReq = requests.find((r) => r.id === requestId);
    if (!targetReq) return;

    setStock((prevStock) =>
      prevStock.map((item) => {
        if (item.branchCode !== targetReq.providerBranch) return item;
        const matchedLine = targetReq.items.find(
          (l) => l.partCode === item.partCode
        );
        if (!matchedLine || matchedLine.approvedQty <= 0) return item;
        return {
          ...item,
          stokDipesan: item.stokDipesan + matchedLine.approvedQty,
          updatedAt: 'Baru saja',
        };
      })
    );

    setRequests((prev) =>
      prev.map((req) =>
        req.id === requestId ? { ...req, status: 'Disetujui & Dikirim' } : req
      )
    );

    const nextNumber = 110 + shipments.length;
    const providerPrefix = targetReq.providerBranch.split('-')[0];
    const newShipmentId = `SHP-${providerPrefix}-2026-${nextNumber}`;
    const newShipment: ShipmentItem = {
      id: newShipmentId,
      requestId: targetReq.id,
      originBranch: targetReq.providerBranch,
      destinationBranch: targetReq.requesterBranch,
      courier,
      trackingNumber,
      dispatchedBy,
      dispatchedDate: new Date().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      status: 'Dalam Perjalanan',
      items: targetReq.items
        .filter((i) => i.approvedQty > 0)
        .map((i) => ({
          partCode: i.partCode,
          partName: i.partName,
          unit: i.unit,
          qty: i.approvedQty,
        })),
    };

    setShipments((prev) => [newShipment, ...prev]);

    fetch(`${API_URL}/dispatch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestId, shipment: newShipment }),
    }).catch((err) => console.error('Gagal kirim data dispatch:', err));

    showToast(
      `Permintaan ${requestId} disetujui! stok_dipesan di ${targetReq.providerBranch} dikunci & resi ${newShipmentId} dibuat.`
    );
  };

  const handleCreateRequest = ({
    requesterBranch,
    providerBranch,
    priority,
    items,
  }: {
    requesterBranch: BranchCode;
    providerBranch: BranchCode;
    priority: RequestPriority;
    items: TransferRequestLine[];
  }) => {
    const branchPrefix = requesterBranch.split('-')[0];
    const nextSeq = String(44 + requests.length).padStart(3, '0');
    const newId = `REQ-${branchPrefix}-2026-${nextSeq}`;
    const newReq: TransferRequest = {
      id: newId,
      requesterBranch,
      providerBranch,
      dateLabel: new Date().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      priority,
      status: 'Menunggu Persetujuan',
      items,
    };

    setRequests((prev) => [newReq, ...prev]);

    fetch(`${API_URL}/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newReq),
    }).catch((err) => console.error('Gagal simpan permintaan baru:', err));

    showToast(
      `Permintaan ${newId} berhasil dikirim dari ${requesterBranch} ke ${providerBranch}.`
    );
  };

  const handleMarkShipmentArrived = (shipmentId: string) => {
    setShipments((prev) =>
      prev.map((s) =>
        s.id === shipmentId ? { ...s, status: 'Tiba di Tujuan' } : s
      )
    );

    fetch(`${API_URL}/shipments/${shipmentId}/arrive`, {
      method: 'PATCH',
    }).catch((err) => console.error('Gagal update status tiba:', err));

    showToast(`Pengiriman ${shipmentId} ditandai Tiba di Tujuan dan siap masuk QC.`);
  };

  const handleGoToQc = (shipmentId: string) => {
    setHighlightedQcShipmentId(shipmentId);
    setActiveNav('qc');
  };

  const handleConfirmQc = ({
    shipmentId,
    inspectorName,
    notes,
    receivedQtys,
  }: {
    shipmentId: string;
    inspectorName: string;
    notes: string;
    receivedQtys: Record<string, number>;
  }) => {
    const targetShp = shipments.find((s) => s.id === shipmentId);
    if (!targetShp) return;

    setStock((prevStock) =>
      prevStock.map((entry) => {
        const line = targetShp.items.find((i) => i.partCode === entry.partCode);
        if (!line) return entry;
        const receivedGood = receivedQtys[line.partCode] ?? line.qty;

        if (entry.branchCode === targetShp.originBranch) {
          return {
            ...entry,
            stokFisik: Math.max(0, entry.stokFisik - line.qty),
            stokDipesan: Math.max(0, entry.stokDipesan - line.qty),
            updatedAt: 'Baru saja',
          };
        }

        if (entry.branchCode === targetShp.destinationBranch) {
          return {
            ...entry,
            stokFisik: entry.stokFisik + receivedGood,
            updatedAt: 'Baru saja',
          };
        }

        return entry;
      })
    );

    setShipments((prev) =>
      prev.map((s) =>
        s.id === shipmentId
          ? {
              ...s,
              status: 'Selesai QC',
              qcBy: inspectorName,
              qcNotes: notes,
              qcDate: new Date().toLocaleDateString('id-ID', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              }),
            }
          : s
      )
    );

    fetch(`${API_URL}/qc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shipment: targetShp, receivedQtys }),
    }).catch((err) => console.error('Gagal konfirmasi QC ke database:', err));

    showToast(
      `QC ${shipmentId} selesai. Stok fisik ${targetShp.destinationBranch} bertambah & stok_dipesan di ${targetShp.originBranch} dilepas.`
    );
  };

  const handleCompleteSale = ({
    branchCode,
    customerName,
    paymentMethod,
    items,
  }: {
    branchCode: BranchCode;
    customerName: string;
    paymentMethod: 'Tunai' | 'QRIS' | 'Transfer Bank';
    items: SalesTransactionLine[];
  }) => {
    setStock((prevStock) =>
      prevStock.map((entry) => {
        if (entry.branchCode !== branchCode) return entry;
        const line = items.find((i) => i.partCode === entry.partCode);
        if (!line) return entry;
        return {
          ...entry,
          stokFisik: Math.max(0, entry.stokFisik - line.qty),
          updatedAt: 'Baru saja',
        };
      })
    );

    const totalAmount = items.reduce((sum, i) => sum + i.qty * i.unitPrice, 0);
    const branchPrefix = branchCode.split('-')[0];
    const newInvoice: SalesTransaction = {
      id: `INV-${branchPrefix}-2026-${882 + sales.length}`,
      branchCode,
      customerName,
      paymentMethod,
      dateLabel: 'Baru saja',
      totalAmount,
      items,
    };

    setSales((prev) => [newInvoice, ...prev]);

    fetch(`${API_URL}/sales`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invoice: newInvoice }),
    }).catch((err) => console.error('Gagal simpan transaksi kasir:', err));

    showToast(`Transaksi ${newInvoice.id} berhasil dicatat dan stok ${branchCode} diperbarui.`);
  };

  const handleSyncAllNodes = async () => {
    await fetchClusterData();
    showToast('Seluruh node cabang aktif tersinkron.');
  };

  const pendingRequestsCount = requests.filter(
    (r) => r.status === 'Menunggu Persetujuan'
  ).length;
  const pendingQcCount = shipments.filter(
    (s) => s.status === 'Tiba di Tujuan'
  ).length;

  const currentHeader = HEADER_META[activeNav];

  return (
    <div className="min-h-screen flex bg-light-surface text-light-on-surface">
      <Sidebar
        activeNav={activeNav}
        onSelectNav={setActiveNav}
        pendingRequestsCount={pendingRequestsCount}
        pendingQcCount={pendingQcCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopHeader
          title={currentHeader.title}
          subtitle={currentHeader.subtitle}
          lastSyncedLabel={lastSyncedLabel}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 p-gutter-lg max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg">
          {toastMessage && (
            <div
              role="status"
              aria-live="polite"
              className="bg-light-primary text-light-on-primary px-gutter-lg py-gutter-md rounded-xl flex items-center justify-between gap-gutter-md"
            >
              <div className="flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  check_circle
                </span>
                <p className="font-body text-body-md">{toastMessage}</p>
              </div>
              <button
                type="button"
                onClick={() => setToastMessage(null)}
                className="font-label text-label-md underline shrink-0"
              >
                Tutup
              </button>
            </div>
          )}

          {isLoading ? (
            <div className="p-8 text-center font-body text-body-md">
              Menarik data dari node MongoDB Tailscale...
            </div>
          ) : (
            <>
              {activeNav === 'transfer' && (
                <TransferAntarCabangView
                  branches={branches}
                  catalog={catalog}
                  stock={stock}
                  requests={requests}
                  shipments={shipments}
                  onReviseRequest={handleReviseRequest}
                  onApproveAndDispatch={handleApproveAndDispatch}
                  onCreateRequest={handleCreateRequest}
                  onMarkShipmentArrived={handleMarkShipmentArrived}
                  onGoToQc={handleGoToQc}
                />
              )}

              {activeNav === 'stok' && (
                <StokSinkronisasiView
                  branches={branches}
                  catalog={catalog}
                  stock={stock}
                  onSyncAllNodes={handleSyncAllNodes}
                />
              )}

              {activeNav === 'kasir' && (
                <KasirPenjualanView
                  branches={branches}
                  catalog={catalog}
                  stock={stock}
                  sales={sales}
                  onCompleteSale={handleCompleteSale}
                />
              )}

              {activeNav === 'qc' && (
                <PenerimaanQcView
                  shipments={shipments}
                  highlightedShipmentId={highlightedQcShipmentId}
                  onMarkArrived={handleMarkShipmentArrived}
                  onConfirmQc={handleConfirmQc}
                />
              )}[]
            </>
          )}
        </main>
      </div>
    </div>
  );
}