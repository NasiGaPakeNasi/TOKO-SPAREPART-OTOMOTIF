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
const MASTER_NODE: BranchCode = 'BKS-01';

const OFFLINE_BRANCHES: BranchNode[] = [
  { code: 'BKS-01', name: 'Pusat Bekasi', role: 'Pusat', city: 'Bekasi', lastSync: '-', status: 'Sinkronisasi' },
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
  const [activeNode, setActiveNode] = useState<BranchCode>(MASTER_NODE);
  const [activeNav, setActiveNav] = useState<NavSection>('stok');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [branches, setBranches] = useState<BranchNode[]>(OFFLINE_BRANCHES);
  const [catalog, setCatalog] = useState<PartCatalogItem[]>(FALLBACK_CATALOG);
  const [stock, setStock] = useState<NodeStockItem[]>([]);
  const [requests, setRequests] = useState<TransferRequest[]>([]);
  const [shipments, setShipments] = useState<ShipmentItem[]>([]);
  const [sales, setSales] = useState<SalesTransaction[]>([]);
  const [highlightedQcShipmentId, setHighlightedQcShipmentId] = useState<string | null>(null);
  const [lastSyncedLabel, setLastSyncedLabel] = useState<string>('Menghubungkan...');
  const [toast, setToast] = useState<{ msg: string; isError?: boolean } | null>(null);

  const isMaster = activeNode === MASTER_NODE;

  const showToast = (msg: string, isError = false) => {
    setToast({ msg, isError });
    setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, 5500);
  };

  const fetchClusterData = async (targetNode: BranchCode = activeNode) => {
    try {
      const res = await fetch(`${API_URL}/sync`, {
        cache: 'no-store',
        headers: {
          'x-active-node': targetNode,
        },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (data.branches?.length) {
        setBranches(data.branches);
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        const ss = String(now.getSeconds()).padStart(2, '0');
        setLastSyncedLabel(`Sinkron: ${hh}:${mm}:${ss} WIB`);
      } else {
        setBranches(OFFLINE_BRANCHES);
        setLastSyncedLabel('MongoDB Terputus');
      }

      if (data.catalog?.length) setCatalog(data.catalog);
      setStock(data.stock || []);
      setRequests(data.requests || []);
      setShipments(data.shipments || []);
      setSales(data.sales || []);
    } catch {
      setBranches(OFFLINE_BRANCHES);
      setStock([]);
      setLastSyncedLabel('Backend / DB Offline');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchClusterData(activeNode);
    const interval = setInterval(() => fetchClusterData(activeNode), 5000);
    return () => clearInterval(interval);
  }, [activeNode]);

  const handleSwitchNode = (nextNode: BranchCode) => {
    setActiveNode(nextNode);
    setIsLoading(true);
    fetchClusterData(nextNode);
    const roleLabel =
      nextNode === MASTER_NODE
        ? 'MASTER (Global Read · Local Write)'
        : 'SLAVE (Local Read · Local Write)';
    showToast(`Identitas node aktif diubah ke ${nextNode} — Mode ${roleLabel}`);
  };

  const handleReviseRequest = async (
    requestId: string,
    updatedItems: TransferRequestLine[]
  ) => {
    try {
      const res = await fetch(`${API_URL}/requests/${requestId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-active-node': activeNode,
        },
        body: JSON.stringify({ items: updatedItems }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Gagal revisi');
      await fetchClusterData(activeNode);
      showToast(`Jumlah disetujui untuk ${requestId} berhasil diperbarui.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan revisi';
      showToast(msg, true);
    }
  };

  const handleApproveAndDispatch = async ({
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

    try {
      const res = await fetch(`${API_URL}/dispatch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-active-node': activeNode,
        },
        body: JSON.stringify({ requestId, shipment: newShipment }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Gagal kirim');
      await fetchClusterData(activeNode);
      showToast(
        `Permintaan ${requestId} disetujui! stok_dipesan di ${targetReq.providerBranch} dikunci & resi ${newShipmentId} dibuat.`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memproses pengiriman';
      showToast(msg, true);
    }
  };

  const handleCreateRequest = async ({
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

    try {
      const res = await fetch(`${API_URL}/requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-active-node': activeNode,
        },
        body: JSON.stringify(newReq),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Gagal simpan');
      await fetchClusterData(activeNode);
      showToast(`Permintaan ${newId} berhasil disimpan ke database.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim permintaan';
      showToast(msg, true);
    }
  };

  const handleMarkShipmentArrived = async (shipmentId: string) => {
    try {
      const res = await fetch(`${API_URL}/shipments/${shipmentId}/arrive`, {
        method: 'PATCH',
        headers: {
          'x-active-node': activeNode,
        },
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Gagal update');
      await fetchClusterData(activeNode);
      showToast(`Pengiriman ${shipmentId} ditandai Tiba di Tujuan dan siap masuk QC.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal update status tiba';
      showToast(msg, true);
    }
  };

  const handleGoToQc = (shipmentId: string) => {
    setHighlightedQcShipmentId(shipmentId);
    setActiveNav('qc');
  };

  const handleConfirmQc = async ({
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

    try {
      const res = await fetch(`${API_URL}/qc`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-active-node': activeNode,
        },
        body: JSON.stringify({ shipment: targetShp, receivedQtys, inspectorName, notes }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Gagal QC');
      await fetchClusterData(activeNode);
      showToast(
        `QC ${shipmentId} selesai. Stok fisik ${targetShp.destinationBranch} bertambah & stok_dipesan di ${targetShp.originBranch} dilepas.`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal konfirmasi QC';
      showToast(msg, true);
    }
  };

  const handleCompleteSale = async ({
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

    try {
      const res = await fetch(`${API_URL}/sales`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-active-node': activeNode,
        },
        body: JSON.stringify({ invoice: newInvoice }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Gagal simpan transaksi');
      await fetchClusterData(activeNode);
      showToast(`Transaksi ${newInvoice.id} berhasil tercatat di database ${branchCode}.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Transaksi ditolak';
      showToast(msg, true);
    }
  };

  const handleSyncAllNodes = async () => {
    await fetchClusterData(activeNode);
    showToast(`Sinkronisasi node selesai (${isMaster ? 'Global Read' : `Local Read ${activeNode}`}).`);
  };

  const pendingRequestsCount = requests.filter(
    (r) => r.status === 'Menunggu Persetujuan'
  ).length;
  const pendingQcCount = shipments.filter(
    (s) => s.status === 'Tiba di Tujuan'
  ).length;

  const currentHeader = HEADER_META[activeNav];

  // Pembatasan tampilan UI berdasarkan Read Policy:
  // Master melihat semua cabang; Slave hanya melihat cabang miliknya sendiri
  const ownBranchOnly = branches.filter((b) => b.code === activeNode);
  const stockViewBranches = isMaster ? branches : ownBranchOnly;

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

        {/* Bar Simulasi Identitas Node & Read/Write Policy */}
        <div className="bg-white border-b border-slate-200 px-gutter-lg py-3">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-label text-label-md font-semibold text-slate-700">
                Identitas Node Aktif:
              </span>
              <select
                aria-label="Pilih Identitas Node Aktif"
                value={activeNode}
                onChange={(e) => handleSwitchNode(e.target.value as BranchCode)}
                className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-medium bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {branches.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.code} · {b.name} ({b.code === MASTER_NODE ? 'MASTER' : 'SLAVE'})
                  </option>
                ))}
              </select>

              <span
                className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                  isMaster
                    ? 'bg-blue-100 text-blue-800 border border-blue-200'
                    : 'bg-amber-100 text-amber-800 border border-amber-200'
                }`}
              >
                {isMaster
                  ? 'MASTER · Global Read (Semua Node) | Local Write'
                  : `SLAVE · Local Read & Write (Hanya ${activeNode})`}
              </span>
            </div>

            <p className="text-xs text-slate-500">
              {isMaster
                ? 'Akses penuh pemantauan seluruh cabang; aksi tulis dibatasi ke node BKS-01.'
                : `Data stok, kasir, dan persetujuan cabang lain dikunci dari ${activeNode}.`}
            </p>
          </div>
        </div>

        <main className="flex-1 p-gutter-lg max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg">
          {toast && (
            <div
              role="status"
              aria-live="polite"
              className={`${
                toast.isError ? 'bg-red-700 text-white' : 'bg-light-primary text-light-on-primary'
              } px-gutter-lg py-gutter-md rounded-xl flex items-center justify-between gap-gutter-md`}
            >
              <div className="flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  {toast.isError ? 'error' : 'check_circle'}
                </span>
                <p className="font-body text-body-md">{toast.msg}</p>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="font-label text-label-md underline shrink-0"
              >
                Tutup
              </button>
            </div>
          )}

          {isLoading ? (
            <div className="p-8 text-center font-body text-body-md">
              Menarik data sesuai policy node {activeNode}...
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
                  branches={stockViewBranches}
                  catalog={catalog}
                  stock={stock}
                  onSyncAllNodes={handleSyncAllNodes}
                />
              )}

              {activeNav === 'kasir' && (
                <KasirPenjualanView
                  branches={ownBranchOnly}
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
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}