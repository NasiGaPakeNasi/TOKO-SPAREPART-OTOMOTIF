import { useState } from 'react';
import { KasirPenjualanView } from './components/KasirPenjualanView';
import { PenerimaanQcView } from './components/PenerimaanQcView';
import { Sidebar } from './components/Sidebar';
import { StokSinkronisasiView } from './components/StokSinkronisasiView';
import { TopHeader } from './components/TopHeader';
import { TransferAntarCabangView } from './components/TransferAntarCabangView';
import {
  BRANCH_NODES,
  INITIAL_REQUESTS,
  INITIAL_SALES,
  INITIAL_SHIPMENTS,
  INITIAL_STOCK,
  PARTS_CATALOG,
} from './data/initialData';
import {
  BranchCode,
  NavSection,
  NodeStockItem,
  RequestPriority,
  SalesTransaction,
  SalesTransactionLine,
  ShipmentItem,
  TransferRequest,
  TransferRequestLine,
} from './types/inventory';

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
  const [branches] = useState(BRANCH_NODES);
  const [catalog] = useState(PARTS_CATALOG);
  const [stock, setStock] = useState<NodeStockItem[]>(INITIAL_STOCK);
  const [requests, setRequests] = useState<TransferRequest[]>(INITIAL_REQUESTS);
  const [shipments, setShipments] = useState<ShipmentItem[]>(INITIAL_SHIPMENTS);
  const [sales, setSales] = useState<SalesTransaction[]>(INITIAL_SALES);
  const [highlightedQcShipmentId, setHighlightedQcShipmentId] = useState<string | null>(null);
  const [lastSyncedLabel, setLastSyncedLabel] = useState<string>('Sinkron: 00:20 WIB');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 5000);
  };

  const handleReviseRequest = (
    requestId: string,
    updatedItems: TransferRequestLine[]
  ) => {
    setRequests((prev) =>
      prev.map((req) =>
        req.id === requestId ? { ...req, items: updatedItems } : req
      )
    );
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

    // 1. Lock stok_dipesan on providerBranch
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

    // 2. Mark request approved & dispatched
    setRequests((prev) =>
      prev.map((req) =>
        req.id === requestId ? { ...req, status: 'Disetujui & Dikirim' } : req
      )
    );

    // 3. Create new shipment entry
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
      dispatchedDate: '01 Des 2026',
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
      dateLabel: '01 Des 2026',
      priority,
      status: 'Menunggu Persetujuan',
      items,
    };

    setRequests((prev) => [newReq, ...prev]);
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

    // Release stokDipesan + deduct stokFisik from origin, and add received qty to destination stokFisik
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
              qcDate: '01 Des 2026',
            }
          : s
      )
    );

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
      dateLabel: '01 Des 2026 · Baru saja',
      totalAmount,
      items,
    };

    setSales((prev) => [newInvoice, ...prev]);
    showToast(`Transaksi ${newInvoice.id} berhasil dicatat dan stok ${branchCode} diperbarui.`);
  };

  const handleSyncAllNodes = () => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const timeLabel = `${hh}:${mm} WIB`;
    setStock((prev) => prev.map((s) => ({ ...s, updatedAt: timeLabel })));
    setLastSyncedLabel(`Sinkron: ${timeLabel}`);
    showToast(`Seluruh node cabang (BKS-01, BDG-03, SBY-02, SMG-04) tersinkron pada ${timeLabel}.`);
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
          )}
        </main>
      </div>
    </div>
  );
}
