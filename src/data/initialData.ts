import {
  BranchNode,
  NodeStockItem,
  PartCatalogItem,
  SalesTransaction,
  ShipmentItem,
  TransferRequest,
} from '../types/inventory';

export const BRANCH_NODES: BranchNode[] = [
  {
    code: 'BKS-01',
    name: 'Bekasi Pusat',
    role: 'Pusat',
    city: 'Bekasi',
    lastSync: '01 Des 2026, 00:20 WIB',
    status: 'Online',
  },
  {
    code: 'BDG-03',
    name: 'Cabang Bandung',
    role: 'Cabang',
    city: 'Bandung',
    lastSync: '01 Des 2026, 00:19 WIB',
    status: 'Online',
  },
  {
    code: 'SBY-02',
    name: 'Cabang Surabaya',
    role: 'Cabang',
    city: 'Surabaya',
    lastSync: '01 Des 2026, 00:18 WIB',
    status: 'Online',
  },
  {
    code: 'SMG-04',
    name: 'Cabang Semarang',
    role: 'Cabang',
    city: 'Semarang',
    lastSync: '01 Des 2026, 00:20 WIB',
    status: 'Online',
  },
];

export const PARTS_CATALOG: PartCatalogItem[] = [
  {
    code: 'PRT-0041',
    name: 'Busi Iridium IX Brio',
    category: 'Pengapian',
    unit: 'Pcs',
    unitPrice: 115000,
  },
  {
    code: 'PRT-0014',
    name: 'Kampas Rem Depan Avanza',
    category: 'Sistem Rem',
    unit: 'Set',
    unitPrice: 245000,
  },
  {
    code: 'PRT-0028',
    name: 'Filter Oli Mesin Ertiga',
    category: 'Filtrasi',
    unit: 'Pcs',
    unitPrice: 68000,
  },
  {
    code: 'PRT-0055',
    name: 'Shockbreaker Belakang Innova',
    category: 'Suspensi',
    unit: 'Set',
    unitPrice: 780000,
  },
  {
    code: 'PRT-0082',
    name: 'Van Belt Alternator Xpander',
    category: 'Penggerak',
    unit: 'Pcs',
    unitPrice: 195000,
  },
  {
    code: 'PRT-0093',
    name: 'Minyak Rem DOT-4 500ml',
    category: 'Fluida',
    unit: 'Botol',
    unitPrice: 54000,
  },
];

export const INITIAL_STOCK: NodeStockItem[] = [
  // BKS-01 (Bekasi Pusat) - includes stokDipesan locked by SHP-BKS-2026-109 & SHP-BKS-2026-104
  { branchCode: 'BKS-01', partCode: 'PRT-0041', stokFisik: 240, stokDipesan: 30, minStock: 50, updatedAt: '00:20 WIB' },
  { branchCode: 'BKS-01', partCode: 'PRT-0014', stokFisik: 145, stokDipesan: 15, minStock: 30, updatedAt: '00:20 WIB' },
  { branchCode: 'BKS-01', partCode: 'PRT-0028', stokFisik: 310, stokDipesan: 20, minStock: 60, updatedAt: '00:20 WIB' },
  { branchCode: 'BKS-01', partCode: 'PRT-0055', stokFisik: 48, stokDipesan: 6, minStock: 12, updatedAt: '00:20 WIB' },
  { branchCode: 'BKS-01', partCode: 'PRT-0082', stokFisik: 95, stokDipesan: 0, minStock: 20, updatedAt: '00:20 WIB' },
  { branchCode: 'BKS-01', partCode: 'PRT-0093', stokFisik: 180, stokDipesan: 0, minStock: 40, updatedAt: '00:20 WIB' },

  // BDG-03 (Cabang Bandung)
  { branchCode: 'BDG-03', partCode: 'PRT-0041', stokFisik: 12, stokDipesan: 0, minStock: 30, updatedAt: '00:19 WIB' },
  { branchCode: 'BDG-03', partCode: 'PRT-0014', stokFisik: 8, stokDipesan: 0, minStock: 20, updatedAt: '00:19 WIB' },
  { branchCode: 'BDG-03', partCode: 'PRT-0028', stokFisik: 64, stokDipesan: 0, minStock: 25, updatedAt: '00:19 WIB' },
  { branchCode: 'BDG-03', partCode: 'PRT-0055', stokFisik: 14, stokDipesan: 0, minStock: 8, updatedAt: '00:19 WIB' },
  { branchCode: 'BDG-03', partCode: 'PRT-0082', stokFisik: 32, stokDipesan: 0, minStock: 15, updatedAt: '00:19 WIB' },
  { branchCode: 'BDG-03', partCode: 'PRT-0093', stokFisik: 45, stokDipesan: 0, minStock: 20, updatedAt: '00:19 WIB' },

  // SBY-02 (Cabang Surabaya)
  { branchCode: 'SBY-02', partCode: 'PRT-0041', stokFisik: 58, stokDipesan: 0, minStock: 25, updatedAt: '00:18 WIB' },
  { branchCode: 'SBY-02', partCode: 'PRT-0014', stokFisik: 42, stokDipesan: 0, minStock: 20, updatedAt: '00:18 WIB' },
  { branchCode: 'SBY-02', partCode: 'PRT-0028', stokFisik: 75, stokDipesan: 0, minStock: 25, updatedAt: '00:18 WIB' },
  { branchCode: 'SBY-02', partCode: 'PRT-0055', stokFisik: 9, stokDipesan: 0, minStock: 8, updatedAt: '00:18 WIB' },
  { branchCode: 'SBY-02', partCode: 'PRT-0082', stokFisik: 44, stokDipesan: 0, minStock: 15, updatedAt: '00:18 WIB' },
  { branchCode: 'SBY-02', partCode: 'PRT-0093', stokFisik: 60, stokDipesan: 0, minStock: 20, updatedAt: '00:18 WIB' },

  // SMG-04 (Cabang Semarang)
  { branchCode: 'SMG-04', partCode: 'PRT-0041', stokFisik: 36, stokDipesan: 0, minStock: 20, updatedAt: '00:20 WIB' },
  { branchCode: 'SMG-04', partCode: 'PRT-0014', stokFisik: 29, stokDipesan: 0, minStock: 15, updatedAt: '00:20 WIB' },
  { branchCode: 'SMG-04', partCode: 'PRT-0028', stokFisik: 14, stokDipesan: 0, minStock: 25, updatedAt: '00:20 WIB' },
  { branchCode: 'SMG-04', partCode: 'PRT-0055', stokFisik: 16, stokDipesan: 0, minStock: 8, updatedAt: '00:20 WIB' },
  { branchCode: 'SMG-04', partCode: 'PRT-0082', stokFisik: 28, stokDipesan: 0, minStock: 12, updatedAt: '00:20 WIB' },
  { branchCode: 'SMG-04', partCode: 'PRT-0093', stokFisik: 11, stokDipesan: 0, minStock: 20, updatedAt: '00:20 WIB' },
];

export const INITIAL_REQUESTS: TransferRequest[] = [
  {
    id: 'REQ-BDG-2026-042',
    requesterBranch: 'BDG-03',
    providerBranch: 'BKS-01',
    dateLabel: '27 Nov 2026',
    priority: 'Tinggi',
    status: 'Menunggu Persetujuan',
    items: [
      {
        partCode: 'PRT-0041',
        partName: 'Busi Iridium IX Brio',
        unit: 'Pcs',
        requestedQty: 40,
        approvedQty: 40,
      },
      {
        partCode: 'PRT-0014',
        partName: 'Kampas Rem Depan Avanza',
        unit: 'Set',
        requestedQty: 20,
        approvedQty: 20,
      },
    ],
  },
  {
    id: 'REQ-SMG-2026-043',
    requesterBranch: 'SMG-04',
    providerBranch: 'BKS-01',
    dateLabel: '28 Nov 2026',
    priority: 'Normal',
    status: 'Menunggu Persetujuan',
    items: [
      {
        partCode: 'PRT-0028',
        partName: 'Filter Oli Mesin Ertiga',
        unit: 'Pcs',
        requestedQty: 30,
        approvedQty: 30,
      },
      {
        partCode: 'PRT-0093',
        partName: 'Minyak Rem DOT-4 500ml',
        unit: 'Botol',
        requestedQty: 24,
        approvedQty: 24,
      },
    ],
  },
];

export const INITIAL_SHIPMENTS: ShipmentItem[] = [
  {
    id: 'SHP-BKS-2026-109',
    requestId: 'REQ-SBY-2026-039',
    originBranch: 'BKS-01',
    destinationBranch: 'SBY-02',
    courier: 'JNE Trucking',
    trackingNumber: 'JTR-884120991',
    dispatchedBy: 'Hendra Wijaya',
    dispatchedDate: '29 Nov 2026',
    status: 'Dalam Perjalanan',
    items: [
      { partCode: 'PRT-0041', partName: 'Busi Iridium IX Brio', unit: 'Pcs', qty: 30 },
      { partCode: 'PRT-0055', partName: 'Shockbreaker Belakang Innova', unit: 'Set', qty: 6 },
    ],
  },
  {
    id: 'SHP-BKS-2026-104',
    requestId: 'REQ-SMG-2026-037',
    originBranch: 'BKS-01',
    destinationBranch: 'SMG-04',
    courier: 'Armada Internal',
    trackingNumber: 'INT-BKS-0048',
    dispatchedBy: 'Budi Santoso',
    dispatchedDate: '28 Nov 2026',
    status: 'Tiba di Tujuan',
    items: [
      { partCode: 'PRT-0014', partName: 'Kampas Rem Depan Avanza', unit: 'Set', qty: 15 },
      { partCode: 'PRT-0028', partName: 'Filter Oli Mesin Ertiga', unit: 'Pcs', qty: 20 },
    ],
  },
];

export const INITIAL_SALES: SalesTransaction[] = [
  {
    id: 'INV-BKS-2026-881',
    branchCode: 'BKS-01',
    customerName: 'Bengkel Mitra Jaya Bekasi',
    paymentMethod: 'Transfer Bank',
    dateLabel: '30 Nov 2026 · 16:40',
    totalAmount: 1960000,
    items: [
      { partCode: 'PRT-0014', partName: 'Kampas Rem Depan Avanza', unit: 'Set', qty: 8, unitPrice: 245000 },
    ],
  },
  {
    id: 'INV-BDG-2026-412',
    branchCode: 'BDG-03',
    customerName: 'AutoCare Dago Bandung',
    paymentMethod: 'QRIS',
    dateLabel: '30 Nov 2026 · 14:15',
    totalAmount: 816000,
    items: [
      { partCode: 'PRT-0028', partName: 'Filter Oli Mesin Ertiga', unit: 'Pcs', qty: 12, unitPrice: 68000 },
    ],
  },
];
