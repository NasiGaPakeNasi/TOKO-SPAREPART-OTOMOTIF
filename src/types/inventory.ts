export type BranchCode = 'BKS-01' | 'BDG-03' | 'SBY-02' | 'SMG-04' | 'JKT-05' | 'MLG-06';

export type NavSection =
  | 'stok'
  | 'kasir'
  | 'transfer'
  | 'qc';

export interface BranchNode {
  code: BranchCode;
  name: string;
  role: 'Pusat' | 'Cabang';
  city: string;
  lastSync: string;
  status: 'Online' | 'Sinkronisasi';
}

export interface PartCatalogItem {
  code: string;
  name: string;
  category: string;
  unit: string;
  unitPrice: number;
}

export interface NodeStockItem {
  branchCode: BranchCode;
  partCode: string;
  stokFisik: number;
  stokDipesan: number;
  minStock: number;
  updatedAt: string;
}

export type RequestPriority = 'Tinggi' | 'Normal';
export type RequestStatus = 'Menunggu Persetujuan' | 'Disetujui & Dikirim' | 'Ditolak';

export interface TransferRequestLine {
  partCode: string;
  partName: string;
  unit: string;
  requestedQty: number;
  approvedQty: number;
}

export interface TransferRequest {
  id: string;
  requesterBranch: BranchCode;
  providerBranch: BranchCode;
  dateLabel: string;
  priority: RequestPriority;
  status: RequestStatus;
  notes?: string;
  items: TransferRequestLine[];
}

export type ShipmentStatus = 'Dalam Perjalanan' | 'Tiba di Tujuan' | 'Selesai QC';

export interface ShipmentLine {
  partCode: string;
  partName: string;
  unit: string;
  qty: number;
}

export interface ShipmentItem {
  id: string;
  requestId: string;
  originBranch: BranchCode;
  destinationBranch: BranchCode;
  courier: string;
  trackingNumber: string;
  dispatchedBy: string;
  dispatchedDate: string;
  status: ShipmentStatus;
  items: ShipmentLine[];
  qcNotes?: string;
  qcBy?: string;
  qcDate?: string;
}

export interface SalesTransactionLine {
  partCode: string;
  partName: string;
  unit: string;
  qty: number;
  unitPrice: number;
}

export interface SalesTransaction {
  id: string;
  branchCode: BranchCode;
  customerName: string;
  paymentMethod: 'Tunai' | 'QRIS' | 'Transfer Bank';
  dateLabel: string;
  totalAmount: number;
  items: SalesTransactionLine[];
}