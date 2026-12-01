import React, { useMemo, useState } from 'react';
import {
  BranchCode,
  BranchNode,
  NodeStockItem,
  PartCatalogItem,
  RequestPriority,
  ShipmentItem,
  TransferRequest,
  TransferRequestLine,
} from '../types/inventory';

interface TransferAntarCabangViewProps {
  branches: BranchNode[];
  catalog: PartCatalogItem[];
  stock: NodeStockItem[];
  requests: TransferRequest[];
  shipments: ShipmentItem[];
  onReviseRequest: (requestId: string, updatedItems: TransferRequestLine[]) => void;
  onApproveAndDispatch: (params: {
    requestId: string;
    courier: string;
    trackingNumber: string;
    dispatchedBy: string;
  }) => void;
  onCreateRequest: (params: {
    requesterBranch: BranchCode;
    providerBranch: BranchCode;
    priority: RequestPriority;
    items: TransferRequestLine[];
  }) => void;
  onMarkShipmentArrived: (shipmentId: string) => void;
  onGoToQc: (shipmentId: string) => void;
}

export const TransferAntarCabangView: React.FC<TransferAntarCabangViewProps> = ({
  branches,
  catalog,
  stock,
  requests,
  shipments,
  onReviseRequest,
  onApproveAndDispatch,
  onCreateRequest,
  onMarkShipmentArrived,
  onGoToQc,
}) => {
  const [activeTab, setActiveTab] = useState<'permintaan' | 'pengiriman'>('permintaan');
  const [editingRequestId, setEditingRequestId] = useState<string | null>(null);
  const [draftApprovedQtys, setDraftApprovedQtys] = useState<Record<string, number>>({});
  const [dispatchModalReq, setDispatchModalReq] = useState<TransferRequest | null>(null);

  // Dispatch modal fields
  const [courier, setCourier] = useState<string>('JNE Trucking');
  const [trackingNumber, setTrackingNumber] = useState<string>('');
  const [dispatchedBy, setDispatchedBy] = useState<string>('Hendra Wijaya');

  // New request form state
  const [requesterBranch, setRequesterBranch] = useState<BranchCode>('BDG-03');
  const [providerBranch, setProviderBranch] = useState<BranchCode>('BKS-01');
  const [selectedPartCode, setSelectedPartCode] = useState<string>('PRT-0041');
  const [requestedQty, setRequestedQty] = useState<string>('25');
  const [priority, setPriority] = useState<'Tinggi' | 'Normal'>('Tinggi');
  const [extraLines, setExtraLines] = useState<TransferRequestLine[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  // Shipments filter & detail
  const [shipmentFilter, setShipmentFilter] = useState<'ALL' | 'Dalam Perjalanan' | 'Tiba di Tujuan' | 'Selesai QC'>('ALL');
  const [selectedShipmentDetail, setSelectedShipmentDetail] = useState<ShipmentItem | null>(null);

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status === 'Menunggu Persetujuan'),
    [requests]
  );

  const activeShipments = useMemo(
    () => shipments.filter((s) => s.status !== 'Selesai QC'),
    [shipments]
  );

  const filteredShipments = useMemo(() => {
    if (shipmentFilter === 'ALL') return shipments;
    return shipments.filter((s) => s.status === shipmentFilter);
  }, [shipments, shipmentFilter]);

  const getAvailableStock = (branchCode: BranchCode, partCode: string): number => {
    const entry = stock.find(
      (s) => s.branchCode === branchCode && s.partCode === partCode
    );
    if (!entry) return 0;
    return Math.max(0, entry.stokFisik - entry.stokDipesan);
  };

  const selectedCatalogPart = useMemo(
    () => catalog.find((p) => p.code === selectedPartCode) ?? catalog[0],
    [catalog, selectedPartCode]
  );

  const providerAvailableForSelected = getAvailableStock(
    providerBranch,
    selectedCatalogPart.code
  );

  const handleStartEdit = (req: TransferRequest) => {
    const initial: Record<string, number> = {};
    req.items.forEach((item) => {
      initial[item.partCode] = item.approvedQty;
    });
    setDraftApprovedQtys(initial);
    setEditingRequestId(req.id);
  };

  const handleSaveRevision = (req: TransferRequest) => {
    const updatedItems = req.items.map((item) => {
      const avail = getAvailableStock(req.providerBranch, item.partCode);
      const rawVal = draftApprovedQtys[item.partCode] ?? item.approvedQty;
      const clamped = Math.max(0, Math.min(rawVal, avail));
      return {
        ...item,
        approvedQty: clamped,
      };
    });
    onReviseRequest(req.id, updatedItems);
    setEditingRequestId(null);
  };

  const handleOpenDispatchModal = (req: TransferRequest) => {
    const prefix = courier === 'Armada Internal' ? 'INT-BKS-' : 'JTR-';
    const randNum = Math.floor(100000 + Math.random() * 899999);
    setTrackingNumber(`${prefix}${randNum}`);
    setDispatchModalReq(req);
  };

  const handleCourierChange = (nextCourier: string) => {
    setCourier(nextCourier);
    const prefix =
      nextCourier === 'Armada Internal'
        ? 'INT-BKS-'
        : nextCourier === 'SiCepat Cargo'
          ? 'SCP-'
          : 'JTR-';
    const randNum = Math.floor(100000 + Math.random() * 899999);
    setTrackingNumber(`${prefix}${randNum}`);
  };

  const handleConfirmDispatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchModalReq) return;
    if (!trackingNumber.trim() || !dispatchedBy.trim()) return;
    onApproveAndDispatch({
      requestId: dispatchModalReq.id,
      courier,
      trackingNumber: trackingNumber.trim(),
      dispatchedBy: dispatchedBy.trim(),
    });
    setDispatchModalReq(null);
  };

  const handleAddLineToDraft = () => {
    setFormError(null);
    const qtyNum = parseInt(requestedQty, 10);
    if (!qtyNum || qtyNum <= 0) {
      setFormError('Jumlah diminta harus lebih dari 0.');
      return;
    }
    if (extraLines.some((l) => l.partCode === selectedCatalogPart.code)) {
      setFormError(`Part ${selectedCatalogPart.code} sudah ada dalam daftar permintaan.`);
      return;
    }
    setExtraLines((prev) => [
      ...prev,
      {
        partCode: selectedCatalogPart.code,
        partName: selectedCatalogPart.name,
        unit: selectedCatalogPart.unit,
        requestedQty: qtyNum,
        approvedQty: Math.min(qtyNum, providerAvailableForSelected),
      },
    ]);
  };

  const handleSubmitNewRequest = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (requesterBranch === providerBranch) {
      setFormError('Cabang peminta dan cabang penyedia tidak boleh sama.');
      return;
    }

    const qtyNum = parseInt(requestedQty, 10);
    let itemsToSubmit: TransferRequestLine[] = [...extraLines];

    if (itemsToSubmit.length === 0) {
      if (!qtyNum || qtyNum <= 0) {
        setFormError('Masukkan jumlah permintaan yang valid.');
        return;
      }
      itemsToSubmit = [
        {
          partCode: selectedCatalogPart.code,
          partName: selectedCatalogPart.name,
          unit: selectedCatalogPart.unit,
          requestedQty: qtyNum,
          approvedQty: Math.min(qtyNum, Math.max(qtyNum, providerAvailableForSelected)),
        },
      ];
    }

    // Clamp approvedQty cleanly to available stock if provider has less
    itemsToSubmit = itemsToSubmit.map((item) => {
      const avail = getAvailableStock(providerBranch, item.partCode);
      return {
        ...item,
        approvedQty: avail > 0 ? Math.min(item.requestedQty, avail) : item.requestedQty,
      };
    });

    onCreateRequest({
      requesterBranch,
      providerBranch,
      priority,
      items: itemsToSubmit,
    });

    setExtraLines([]);
    setRequestedQty('25');
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Non-Sales Rule Banner */}
      <section
        aria-label="Aturan transfer antar-cabang"
        className="bg-warning-container border border-light-outline-variant rounded-xl px-gutter-lg py-gutter-md flex items-center gap-gutter-md"
      >
        <span
          className="material-symbols-outlined text-warning text-headline-md shrink-0"
          aria-hidden="true"
        >
          swap_horiz
        </span>
        <div>
          <p className="font-title text-title-md text-on-warning-container">
            Transfer Antar-Cabang Bukan Transaksi Penjualan
          </p>
          <p className="font-body text-body-sm text-on-warning-container">
            Tidak ada pembayaran antar-cabang. Persetujuan permintaan mengunci{' '}
            <span className="font-mono text-mono-sm font-medium">stok_dipesan</span>{' '}
            pada cabang penyedia hingga resi pengiriman dikirim.
          </p>
        </div>
      </section>

      {/* Workflow Tabs */}
      <div
        className="flex flex-wrap items-center gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm"
        role="tablist"
        aria-label="Alur Transfer Antar-Cabang"
      >
        <button
          id="tab-permintaan"
          type="button"
          role="tab"
          aria-selected={activeTab === 'permintaan'}
          onClick={() => setActiveTab('permintaan')}
          className={`px-gutter-md py-gutter-sm rounded font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-light-primary ${
            activeTab === 'permintaan'
              ? 'bg-light-primary text-light-on-primary'
              : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
          }`}
        >
          Permintaan Barang ({pendingRequests.length})
        </button>
        <button
          id="tab-pengiriman"
          type="button"
          role="tab"
          aria-selected={activeTab === 'pengiriman'}
          onClick={() => setActiveTab('pengiriman')}
          className={`px-gutter-md py-gutter-sm rounded font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-light-primary ${
            activeTab === 'pengiriman'
              ? 'bg-light-primary text-light-on-primary'
              : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
          }`}
        >
          Pengiriman Berjalan ({activeShipments.length})
        </button>
      </div>

      {/* Panel 1: Permintaan Barang */}
      {activeTab === 'permintaan' && (
        <section
          id="panel-permintaan"
          className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start"
        >
          <div className="lg:col-span-7 flex flex-col gap-gutter-md">
            {pendingRequests.length === 0 ? (
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-display-md text-light-outline"
                  aria-hidden="true"
                >
                  inventory
                </span>
                <p className="font-title text-title-lg text-light-on-surface">
                  Semua Permintaan Telah Diproses
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                  Tidak ada permintaan antar-cabang yang menunggu persetujuan saat ini. Ajukan permintaan baru melalui formulir di samping atau pantau tab Pengiriman Berjalan.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('pengiriman')}
                  className="mt-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors"
                >
                  Lihat Pengiriman Berjalan
                </button>
              </div>
            ) : (
              pendingRequests.map((req) => {
                const isEditing = editingRequestId === req.id;
                return (
                  <article
                    key={req.id}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md"
                  >
                    <header className="flex flex-wrap items-start justify-between gap-gutter-sm">
                      <div>
                        <div className="flex flex-wrap items-center gap-gutter-sm">
                          <h2 className="font-title text-title-lg text-light-on-surface">
                            {req.id}
                          </h2>
                          <span
                            className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-md whitespace-nowrap ${
                              req.priority === 'Tinggi'
                                ? 'bg-warning-container text-on-warning-container'
                                : 'bg-light-surface-container text-light-on-surface-variant'
                            }`}
                          >
                            Prioritas {req.priority}
                          </span>
                        </div>
                        <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                          Peminta: <span className="font-mono">{req.requesterBranch}</span> → Penyedia:{' '}
                          <span className="font-mono">{req.providerBranch}</span> · {req.dateLabel}
                        </p>
                      </div>
                      <span className="px-gutter-sm py-0.5 rounded-sm bg-info-container text-on-info-container font-label text-label-md whitespace-nowrap">
                        {req.status}
                      </span>
                    </header>

                    <div className="border-t border-light-outline-variant pt-gutter-sm overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead className="text-light-on-surface-variant">
                          <tr>
                            <th className="py-gutter-xs pr-gutter-sm font-label text-label-md">
                              Kode Part
                            </th>
                            <th className="py-gutter-xs pr-gutter-sm font-label text-label-md">
                              Nama Barang
                            </th>
                            <th className="py-gutter-xs pr-gutter-sm font-label text-label-md text-right">
                              Diminta
                            </th>
                            <th className="py-gutter-xs font-label text-label-md text-right">
                              Disetujui
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-light-outline-variant">
                          {req.items.map((item) => {
                            const providerAvail = getAvailableStock(
                              req.providerBranch,
                              item.partCode
                            );
                            const currentDraft =
                              draftApprovedQtys[item.partCode] ?? item.approvedQty;
                            return (
                              <tr key={item.partCode}>
                                <td className="py-gutter-xs pr-gutter-sm font-mono text-mono-sm text-light-primary whitespace-nowrap">
                                  {item.partCode}
                                </td>
                                <td className="py-gutter-xs pr-gutter-sm font-body text-body-md">
                                  <div>{item.partName}</div>
                                  {isEditing && (
                                    <div className="font-body text-body-sm text-light-on-surface-variant">
                                      Tersedia di {req.providerBranch}:{' '}
                                      <span className="font-mono tabular-nums">
                                        {providerAvail} {item.unit}
                                      </span>
                                    </div>
                                  )}
                                </td>
                                <td className="py-gutter-xs pr-gutter-sm font-body text-body-md text-right tabular-nums whitespace-nowrap">
                                  {item.requestedQty} {item.unit}
                                </td>
                                <td className="py-gutter-xs font-body text-body-md text-right tabular-nums font-semibold whitespace-nowrap">
                                  {isEditing ? (
                                    <div className="inline-flex items-center gap-1.5 justify-end">
                                      <input
                                        type="number"
                                        min={0}
                                        max={providerAvail}
                                        value={currentDraft}
                                        onChange={(e) =>
                                          setDraftApprovedQtys((prev) => ({
                                            ...prev,
                                            [item.partCode]: Math.max(
                                              0,
                                              parseInt(e.target.value || '0', 10)
                                            ),
                                          }))
                                        }
                                        aria-label={`Jumlah disetujui untuk ${item.partName}`}
                                        className="w-20 text-right rounded border border-light-outline bg-light-surface-container-lowest px-2 py-1 font-mono text-mono-sm tabular-nums focus:outline-2 focus:outline-light-primary"
                                      />
                                      <span className="font-body text-body-sm text-light-on-surface-variant">
                                        {item.unit}
                                      </span>
                                    </div>
                                  ) : (
                                    <span>
                                      {item.approvedQty} {item.unit}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <footer className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setEditingRequestId(null)}
                            className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low whitespace-nowrap"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveRevision(req)}
                            className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container whitespace-nowrap"
                          >
                            Simpan Revisi
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleStartEdit(req)}
                            className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low transition-colors whitespace-nowrap"
                          >
                            Revisi Jumlah
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenDispatchModal(req)}
                            className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors whitespace-nowrap"
                          >
                            Setujui &amp; Buat Pengiriman
                          </button>
                        </>
                      )}
                    </footer>
                  </article>
                );
              })
            )}
          </div>

          {/* Form Ajukan Permintaan Baru */}
          <form
            onSubmit={handleSubmitNewRequest}
            className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Ajukan Permintaan Baru
            </h2>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Cabang Peminta
              </span>
              <select
                value={requesterBranch}
                onChange={(e) => {
                  setFormError(null);
                  setRequesterBranch(e.target.value as BranchCode);
                }}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md focus:outline-2 focus:outline-light-primary"
              >
                {branches.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Cabang Penyedia
              </span>
              <select
                value={providerBranch}
                onChange={(e) => {
                  setFormError(null);
                  setProviderBranch(e.target.value as BranchCode);
                }}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md focus:outline-2 focus:outline-light-primary"
              >
                {branches.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Kode Part
                </span>
                <select
                  value={selectedPartCode}
                  onChange={(e) => {
                    setFormError(null);
                    setSelectedPartCode(e.target.value);
                  }}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-mono text-mono-md focus:outline-2 focus:outline-light-primary"
                >
                  {catalog.map((part) => (
                    <option key={part.code} value={part.code}>
                      {part.code} — {part.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Jumlah Diminta
                </span>
                <input
                  type="number"
                  min={1}
                  value={requestedQty}
                  onChange={(e) => {
                    setFormError(null);
                    setRequestedQty(e.target.value);
                  }}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md tabular-nums focus:outline-2 focus:outline-light-primary"
                />
              </label>
            </div>

            <div className="flex items-center justify-between gap-gutter-sm text-body-sm text-light-on-surface-variant bg-light-surface-container-low px-gutter-md py-gutter-sm rounded">
              <span className="truncate">
                {selectedCatalogPart.name} · Tersedia di{' '}
                <span className="font-mono text-light-on-surface">{providerBranch}</span>:{' '}
                <strong className="font-mono tabular-nums text-light-on-surface">
                  {providerAvailableForSelected} {selectedCatalogPart.unit}
                </strong>
              </span>
              <button
                type="button"
                onClick={handleAddLineToDraft}
                className="font-label text-label-md text-light-primary hover:underline whitespace-nowrap shrink-0"
              >
                + Tambah Baris
              </button>
            </div>

            {extraLines.length > 0 && (
              <div className="border border-light-outline-variant rounded p-gutter-sm flex flex-col gap-1.5">
                <p className="font-label text-label-sm text-light-on-surface-variant">
                  Daftar Item Permintaan ({extraLines.length})
                </p>
                {extraLines.map((line) => (
                  <div
                    key={line.partCode}
                    className="flex items-center justify-between gap-2 text-body-sm"
                  >
                    <span className="truncate">
                      <span className="font-mono text-light-primary">{line.partCode}</span>{' '}
                      {line.partName}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums font-medium">
                        {line.requestedQty} {line.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setExtraLines((prev) =>
                            prev.filter((i) => i.partCode !== line.partCode)
                          )
                        }
                        className="text-light-error hover:underline text-label-sm"
                        aria-label={`Hapus ${line.partName}`}
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Prioritas
              </span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'Tinggi' | 'Normal')}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md focus:outline-2 focus:outline-light-primary"
              >
                <option value="Tinggi">Tinggi (Stok Menipis)</option>
                <option value="Normal">Normal (Restock Rutin)</option>
              </select>
            </label>

            {formError && (
              <p className="font-body text-body-sm text-light-on-error-container bg-light-error-container px-gutter-md py-gutter-sm rounded">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors"
            >
              Kirim Permintaan ke Penyedia
            </button>
          </form>
        </section>
      )}

      {/* Panel 2: Pengiriman Berjalan */}
      {activeTab === 'pengiriman' && (
        <section id="panel-pengiriman" className="flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-light-surface-container rounded-lg">
              {(['ALL', 'Dalam Perjalanan', 'Tiba di Tujuan', 'Selesai QC'] as const).map(
                (statusOption) => (
                  <button
                    key={statusOption}
                    type="button"
                    onClick={() => setShipmentFilter(statusOption)}
                    className={`px-3 py-1.5 rounded-md font-label text-label-md whitespace-nowrap transition-colors ${
                      shipmentFilter === statusOption
                        ? 'bg-light-surface-container-lowest text-light-on-surface shadow-xs'
                        : 'text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    {statusOption === 'ALL' ? 'Semua Status' : statusOption}
                  </button>
                )
              )}
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Klik baris pengiriman untuk melihat manifest suku cadang yang terkunci.
            </p>
          </div>

          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">
                      No. Pengiriman
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">
                      Asal → Tujuan
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">
                      Ekspedisi &amp; Resi
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">
                      Dikirim Oleh
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">
                      Status
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant text-right">
                      Tindak Lanjut
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {filteredShipments.map((shp) => (
                    <tr
                      key={shp.id}
                      onClick={() => setSelectedShipmentDetail(shp)}
                      className="hover:bg-light-surface-container-low/60 cursor-pointer transition-colors"
                    >
                      <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-light-primary whitespace-nowrap">
                        <div>{shp.id}</div>
                        <div className="font-body text-body-sm text-light-on-surface-variant">
                          {shp.requestId}
                        </div>
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm whitespace-nowrap">
                        {shp.originBranch} → {shp.destinationBranch}
                      </td>
                      <td className="px-gutter-md py-gutter-sm">
                        <p className="font-body text-body-md">{shp.courier}</p>
                        <p className="font-mono text-mono-sm text-light-on-surface-variant">
                          {shp.trackingNumber}
                        </p>
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-md whitespace-nowrap">
                        {shp.dispatchedBy}
                      </td>
                      <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                        <span
                          className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-md ${
                            shp.status === 'Dalam Perjalanan'
                              ? 'bg-info-container text-on-info-container'
                              : shp.status === 'Tiba di Tujuan'
                                ? 'bg-warning-container text-on-warning-container'
                                : 'bg-success-container text-on-success-container'
                          }`}
                        >
                          {shp.status}
                        </span>
                      </td>
                      <td
                        className="px-gutter-md py-gutter-sm text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {shp.status === 'Dalam Perjalanan' && (
                          <button
                            type="button"
                            onClick={() => onMarkShipmentArrived(shp.id)}
                            className="px-gutter-sm py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
                          >
                            Tandai Tiba
                          </button>
                        )}
                        {shp.status === 'Tiba di Tujuan' && (
                          <button
                            type="button"
                            onClick={() => onGoToQc(shp.id)}
                            className="px-gutter-sm py-1 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container"
                          >
                            Proses di QC
                          </button>
                        )}
                        {shp.status === 'Selesai QC' && (
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            Terkonfirmasi
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {selectedShipmentDetail && (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-sm">
                <div>
                  <h3 className="font-title text-title-lg text-light-on-surface">
                    Manifest Muatan: {selectedShipmentDetail.id}
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {selectedShipmentDetail.originBranch} →{' '}
                    {selectedShipmentDetail.destinationBranch} ·{' '}
                    {selectedShipmentDetail.courier} ({selectedShipmentDetail.trackingNumber}) ·{' '}
                    Dikirim {selectedShipmentDetail.dispatchedDate}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedShipmentDetail(null)}
                  className="px-gutter-sm py-1 rounded border border-light-outline-variant font-label text-label-md hover:bg-light-surface-container-low"
                >
                  Tutup
                </button>
              </div>
              <div className="border-t border-light-outline-variant pt-gutter-sm">
                <table className="w-full text-left border-collapse">
                  <thead className="text-light-on-surface-variant">
                    <tr>
                      <th className="py-1 font-label text-label-md">Kode Part</th>
                      <th className="py-1 font-label text-label-md">Nama Barang</th>
                      <th className="py-1 font-label text-label-md text-right">Kuantitas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {selectedShipmentDetail.items.map((item) => (
                      <tr key={item.partCode}>
                        <td className="py-1.5 font-mono text-mono-sm text-light-primary">
                          {item.partCode}
                        </td>
                        <td className="py-1.5 font-body text-body-md">{item.partName}</td>
                        <td className="py-1.5 font-body text-body-md text-right tabular-nums font-medium">
                          {item.qty} {item.unit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Modal Persetujuan & Pembuatan Resi Pengiriman */}
      {dispatchModalReq && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dispatch-modal-title"
        >
          <form
            onSubmit={handleConfirmDispatch}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl max-w-lg w-full p-gutter-lg flex flex-col gap-gutter-md shadow-xl"
          >
            <div className="flex items-start justify-between gap-gutter-sm">
              <div>
                <h2
                  id="dispatch-modal-title"
                  className="font-headline text-headline-md text-light-on-surface"
                >
                  Setujui &amp; Buat Pengiriman
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {dispatchModalReq.id} · {dispatchModalReq.providerBranch} →{' '}
                  {dispatchModalReq.requesterBranch}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDispatchModalReq(null)}
                className="p-1 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
                aria-label="Tutup dialog"
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="bg-light-surface-container-low rounded-lg p-gutter-md flex flex-col gap-1.5">
              <p className="font-label text-label-md text-light-on-surface">
                Penguncian <span className="font-mono">stok_dipesan</span> pada node{' '}
                <span className="font-mono">{dispatchModalReq.providerBranch}</span>:
              </p>
              {dispatchModalReq.items.map((item) => (
                <div
                  key={item.partCode}
                  className="flex items-center justify-between text-body-sm"
                >
                  <span>
                    <span className="font-mono text-light-primary">{item.partCode}</span>{' '}
                    {item.partName}
                  </span>
                  <span className="font-mono tabular-nums font-semibold">
                    +{item.approvedQty} {item.unit}
                  </span>
                </div>
              ))}
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Ekspedisi / Armada
              </span>
              <select
                value={courier}
                onChange={(e) => handleCourierChange(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md"
              >
                <option value="JNE Trucking">JNE Trucking</option>
                <option value="Armada Internal">Armada Internal</option>
                <option value="SiCepat Cargo">SiCepat Cargo</option>
              </select>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Nomor Resi
                </span>
                <input
                  type="text"
                  required
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-mono text-mono-md"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Dikirim Oleh
                </span>
                <input
                  type="text"
                  required
                  value={dispatchedBy}
                  onChange={(e) => setDispatchedBy(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => setDispatchModalReq(null)}
                className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
              >
                Konfirmasi &amp; Kunci Stok
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
