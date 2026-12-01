import React, { useEffect, useMemo, useState } from 'react';
import { ShipmentItem } from '../types/inventory';

interface PenerimaanQcViewProps {
  shipments: ShipmentItem[];
  highlightedShipmentId: string | null;
  onMarkArrived: (shipmentId: string) => void;
  onConfirmQc: (params: {
    shipmentId: string;
    inspectorName: string;
    notes: string;
    receivedQtys: Record<string, number>;
  }) => void;
}

export const PenerimaanQcView: React.FC<PenerimaanQcViewProps> = ({
  shipments,
  highlightedShipmentId,
  onMarkArrived,
  onConfirmQc,
}) => {
  const readyForQc = useMemo(
    () => shipments.filter((s) => s.status === 'Tiba di Tujuan'),
    [shipments]
  );
  const inTransit = useMemo(
    () => shipments.filter((s) => s.status === 'Dalam Perjalanan'),
    [shipments]
  );
  const completedQc = useMemo(
    () => shipments.filter((s) => s.status === 'Selesai QC'),
    [shipments]
  );

  const [selectedId, setSelectedId] = useState<string | null>(
    highlightedShipmentId ?? readyForQc[0]?.id ?? null
  );
  const [inspectorName, setInspectorName] = useState<string>('Rizky Pratama');
  const [qcNotes, setQcNotes] = useState<string>('Segel utuh, fisik barang sesuai surat jalan.');
  const [receivedQtys, setReceivedQtys] = useState<Record<string, number>>({});

  useEffect(() => {
    if (highlightedShipmentId) {
      setSelectedId(highlightedShipmentId);
    } else if (!selectedId && readyForQc.length > 0) {
      setSelectedId(readyForQc[0].id);
    }
  }, [highlightedShipmentId, readyForQc, selectedId]);

  const activeShipment = useMemo(
    () => readyForQc.find((s) => s.id === selectedId) ?? readyForQc[0] ?? null,
    [readyForQc, selectedId]
  );

  useEffect(() => {
    if (activeShipment) {
      const defaults: Record<string, number> = {};
      activeShipment.items.forEach((item) => {
        defaults[item.partCode] = item.qty;
      });
      setReceivedQtys(defaults);
    }
  }, [activeShipment]);

  const handleSubmitQc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShipment || !inspectorName.trim()) return;
    onConfirmQc({
      shipmentId: activeShipment.id,
      inspectorName: inspectorName.trim(),
      notes: qcNotes.trim(),
      receivedQtys,
    });
    setSelectedId(null);
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* QC Rule Banner */}
      <section className="bg-success-container border border-light-outline-variant rounded-xl px-gutter-lg py-gutter-md flex items-center gap-gutter-md">
        <span
          className="material-symbols-outlined text-success text-headline-md shrink-0"
          aria-hidden="true"
        >
          fact_check
        </span>
        <div>
          <p className="font-title text-title-md text-on-success-container">
            Penerimaan Barang &amp; Validasi Quality Control
          </p>
          <p className="font-body text-body-sm text-on-success-container">
            Konfirmasi QC membuka kunci <span className="font-mono text-mono-sm">stok_dipesan</span> pada cabang pengirim dan menambahkan kuantitas lolos inspeksi ke <span className="font-mono text-mono-sm">stok_fisik</span> cabang penerima.
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left: Queue of Arrived & In-Transit Shipments */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-md">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Menunggu Pemeriksaan QC ({readyForQc.length})
              </h2>
            </div>

            {readyForQc.length === 0 ? (
              <p className="p-gutter-lg font-body text-body-md text-light-on-surface-variant">
                Tidak ada kiriman yang menunggu pemeriksaan QC saat ini.
              </p>
            ) : (
              <div className="divide-y divide-light-outline-variant">
                {readyForQc.map((shp) => {
                  const isSelected = activeShipment?.id === shp.id;
                  return (
                    <button
                      key={shp.id}
                      type="button"
                      onClick={() => setSelectedId(shp.id)}
                      className={`w-full text-left p-gutter-lg flex flex-col gap-1 transition-colors ${
                        isSelected
                          ? 'bg-light-surface-container-low'
                          : 'hover:bg-light-surface-container-low/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-mono-md text-light-primary font-semibold">
                          {shp.id}
                        </span>
                        <span className="px-gutter-sm py-0.5 rounded-sm bg-warning-container text-on-warning-container font-label text-label-md">
                          Siap QC
                        </span>
                      </div>
                      <p className="font-mono text-mono-sm text-light-on-surface">
                        {shp.originBranch} → {shp.destinationBranch}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {shp.courier} ({shp.trackingNumber}) · {shp.items.length} jenis part
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {inTransit.length > 0 && (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden">
              <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant">
                <h3 className="font-title text-title-lg text-light-on-surface">
                  Masih Dalam Perjalanan ({inTransit.length})
                </h3>
              </div>
              <div className="divide-y divide-light-outline-variant">
                {inTransit.map((shp) => (
                  <div
                    key={shp.id}
                    className="p-gutter-md flex items-center justify-between gap-gutter-sm"
                  >
                    <div>
                      <p className="font-mono text-mono-sm text-light-primary">
                        {shp.id}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {shp.originBranch} → {shp.destinationBranch} · {shp.courier}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onMarkArrived(shp.id);
                        setSelectedId(shp.id);
                      }}
                      className="px-gutter-sm py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md hover:bg-light-surface-container-low whitespace-nowrap"
                    >
                      Konfirmasi Tiba
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Active QC Inspection Form */}
        <div className="lg:col-span-7 flex flex-col gap-gutter-md">
          {activeShipment ? (
            <form
              onSubmit={handleSubmitQc}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md"
            >
              <div className="flex flex-wrap items-start justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-md">
                <div>
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    Formulir Inspeksi QC: {activeShipment.id}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Pengirim: <span className="font-mono">{activeShipment.originBranch}</span> →
                    Penerima: <span className="font-mono">{activeShipment.destinationBranch}</span> ·
                    Resi: <span className="font-mono">{activeShipment.trackingNumber}</span>
                  </p>
                </div>
                <span className="px-gutter-sm py-0.5 rounded-sm bg-warning-container text-on-warning-container font-label text-label-md">
                  {activeShipment.status}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="text-light-on-surface-variant border-b border-light-outline-variant">
                    <tr>
                      <th className="py-2 font-label text-label-md">Kode Part</th>
                      <th className="py-2 font-label text-label-md">Nama Barang</th>
                      <th className="py-2 font-label text-label-md text-right">
                        Dikirim
                      </th>
                      <th className="py-2 font-label text-label-md text-right">
                        Lolos QC
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {activeShipment.items.map((item) => (
                      <tr key={item.partCode}>
                        <td className="py-2.5 font-mono text-mono-sm text-light-primary whitespace-nowrap">
                          {item.partCode}
                        </td>
                        <td className="py-2.5 font-body text-body-md">
                          {item.partName}
                        </td>
                        <td className="py-2.5 font-mono text-mono-sm text-right tabular-nums whitespace-nowrap">
                          {item.qty} {item.unit}
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            <input
                              type="number"
                              min={0}
                              max={item.qty}
                              value={receivedQtys[item.partCode] ?? item.qty}
                              onChange={(e) =>
                                setReceivedQtys((prev) => ({
                                  ...prev,
                                  [item.partCode]: Math.max(
                                    0,
                                    Math.min(
                                      item.qty,
                                      parseInt(e.target.value || '0', 10)
                                    )
                                  ),
                                }))
                              }
                              aria-label={`Jumlah lolos QC untuk ${item.partName}`}
                              className="w-20 text-right rounded border border-light-outline bg-light-surface-container-lowest px-2 py-1 font-mono text-mono-sm tabular-nums"
                            />
                            <span className="font-body text-body-sm text-light-on-surface-variant">
                              {item.unit}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md pt-gutter-sm border-t border-light-outline-variant">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Petugas QC Cabang Penerima
                  </span>
                  <input
                    type="text"
                    required
                    value={inspectorName}
                    onChange={(e) => setInspectorName(e.target.value)}
                    className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Catatan Kondisi Fisik
                  </span>
                  <input
                    type="text"
                    value={qcNotes}
                    onChange={(e) => setQcNotes(e.target.value)}
                    className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md"
                  />
                </label>
              </div>

              <div className="flex justify-end pt-gutter-sm">
                <button
                  type="submit"
                  className="px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors"
                >
                  Konfirmasi QC &amp; Perbarui Stok
                </button>
              </div>
            </form>
          ) : (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-xl text-center">
              <p className="font-title text-title-lg text-light-on-surface">
                Tidak Ada Inspeksi QC Aktif
              </p>
              <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                Pilih kiriman dengan status &ldquo;Siap QC&rdquo; di sebelah kiri atau konfirmasi kedatangan kiriman yang masih dalam perjalanan.
              </p>
            </div>
          )}

          {completedQc.length > 0 && (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden">
              <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant">
                <h3 className="font-title text-title-lg text-light-on-surface">
                  Riwayat Selesai QC ({completedQc.length})
                </h3>
              </div>
              <div className="divide-y divide-light-outline-variant">
                {completedQc.map((shp) => (
                  <div
                    key={shp.id}
                    className="px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm"
                  >
                    <div>
                      <p className="font-mono text-mono-sm text-light-primary">
                        {shp.id} · {shp.originBranch} → {shp.destinationBranch}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        QC oleh {shp.qcBy} ({shp.qcDate}) — {shp.qcNotes}
                      </p>
                    </div>
                    <span className="px-gutter-sm py-0.5 rounded-sm bg-success-container text-on-success-container font-label text-label-md">
                      Selesai QC
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
