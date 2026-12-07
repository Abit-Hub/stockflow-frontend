export interface User {
  id: string;
  email: string;
  name: string;
  role: 'OWNER' | 'MANAGER' | 'TECHNICIAN';
  isActive: boolean;
  createdAt: string;
  /** Returned by /auth/me */
  business?: Business;
  /** The one location this person works at; null/absent = all */
  locationId?: string | null;
  location?: { id: string; name: string } | null;
}

export type BusinessMode = 'RETAIL' | 'DISTRIBUTION';

export interface Business {
  id: string;
  name: string;
  mode: BusinessMode;
  timezone: string;
}

export interface Location {
  id: string;
  name: string;
  isDefault: boolean;
  isActive: boolean;
}

export interface ProductPriceEntry {
  id: string;
  sellingPrice: string;
  costPrice: string;
  effectiveFrom: string;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  data: {
    user: User;
    token: string;
    refreshToken: string;
  };
}

export interface ApiError {
  success: false;
  message: string;
  errors?: Array<{
    field: string;
    message: string;
  }>;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  description?: string;
  /** Omitted by the API for cashiers (TECHNICIAN) */
  costPrice?: string;
  sellingPrice: string;
  /** Packs on hand across all locations */
  quantity: number;
  reorderLevel: number;
  /** Packs in one carton, for products counted by the carton */
  packsPerCarton?: number | null;
  packWeightGrams?: number | null;
  cartons?: number;
  loosePacks?: number;
  stockByLocation?: { locationId: string; locationName: string; packs: number }[];
  imageUrl?: string;
  barcode?: string;
  isActive: boolean;
  category: {
    id: string;
    name: string;
    code: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  code: string;
  _count: { products: number };
}

export type PaymentMethod = 'CASH' | 'TRANSFER' | 'POS';
export type StockLogType = 'IN' | 'OUT' | 'ADJUSTMENT' | 'TRANSFER';
export type DiscountType = 'AMOUNT' | 'PERCENTAGE';

export interface SaleItem {
  id: string;
  quantity: number;
  unitPrice: string;
  unitCost: string;
  subtotal: string;
  product: { id: string; name: string; sku: string };
}

export interface Sale {
  id: string;
  invoiceNumber: string;
  subtotal: string;
  discount: string;
  discountType: DiscountType;
  total: string;
  /** Omitted by the API for cashiers (TECHNICIAN) */
  totalProfit?: string;
  paymentMethod: PaymentMethod;
  /** Cash sales: what the customer handed over and the change given back */
  amountTendered?: string | null;
  changeGiven?: string | null;
  customerName?: string;
  customerPhone?: string;
  notes?: string;
  isVoid: boolean;
  createdAt: string;
  cashier: { id: string; name: string };
  items: SaleItem[];
  /** Made with no signal: the number is local and the server has not seen it yet */
  provisional?: boolean;
}

export interface SaleSummary {
  totalSales: number;
  totalProfit: number;
  totalTransactions: number;
  averageTransaction: number;
}

export interface StockLog {
  id: string;
  type: StockLogType;
  quantity: number;
  previousQty: number;
  newQty: number;
  reason: string;
  notes?: string;
  createdAt: string;
  product: { id: string; name: string; sku: string };
  user: { id: string; name: string };
  location?: { id: string; name: string };
}

export interface DashboardStats {
  today: { sales: number; profit: number; transactions: number };
  yesterday: { sales: number; transactions: number };
  last7Days: Array<{ date: string; sales: number; transactions: number }>;
  paymentSplit: { CASH: number; TRANSFER: number; POS: number };
  inventory: {
    totalProducts: number;
    outOfStockCount: number;
    lowStockCount: number;
    lowStockProducts: Array<{ id: string; name: string; sku: string; quantity: number; reorderLevel: number }>;
  };
  recentSales: Sale[];
  topProducts: Array<{ id: string; name: string; sku: string; totalSold: number; revenue: number }>;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface BusinessSettings {
  businessName: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  receiptFooter: string;
  paymentDetails?: string | null;
}


export type DispatchStatus = 'OUT' | 'RECONCILED' | 'CANCELLED';

export interface DispatchLine {
  id: string;
  productId: string;
  loadedPacks: number;
  returnedPacks: number;
  soldPacks: number;
  unitPrice: string;
  costPrice: string;
  amount: string;
  product: { id: string; name: string; sku: string; packsPerCarton: number | null };
}

export interface Dispatch {
  id: string;
  number: string;
  /** A past day entered after the fact: it never moved warehouse stock */
  stockUntracked?: boolean;
  date: string;
  status: DispatchStatus;
  repName: string;
  vehicle: string | null;
  area: string | null;
  notes: string | null;
  fromLocation: { id: string; name: string };
  createdAt: string;
  reconciledAt: string | null;
  expectedAmount: string | null;
  cashCollected: string | null;
  transferCollected: string | null;
  sale: { id: string; invoiceNumber: string } | null;
  /** Who bought and how they paid, when the day was recorded that way */
  entries?: DispatchEntry[];
  /** Goods given on credit at reconcile */
  credits?: { id: string; customerId: string; amount: string; customer: { id: string; name: string } }[];
  lines: DispatchLine[];
  lineCount?: number;
  /** Only on a single dispatch: its day is closed, so it is read-only */
  dayClosed?: boolean;
  totals: {
    loadedPacks: number;
    returnedPacks: number;
    soldPacks: number;
    expected: string;
    /** Given on credit (owed, not missing) */
    credit?: number;
    /** Paid by the rep out of the cash collected */
    expensesPaid?: number;
    /** Cash collected minus expenses paid; what the rep hands in. Only once reconciled. */
    cashToHandOver?: number | null;
    /** Positive = short, negative = over. Only once reconciled. */
    shortfall: string | null;
  };
}

export interface DispatchEntry {
  id: string;
  method: "CASH" | "TRANSFER" | "CREDIT" | "POS";
  amount: string;
  /** Transfers only: seen in the bank */
  bankConfirmed: boolean;
  bankConfirmedAt: string | null;
  note: string | null;
  customer: { id: string; name: string };
  lines: { id: string; packs: number; unitPrice: string; product: { id: string; name: string } }[];
}

export interface DayEntryTotals {
  cash: number;
  transfer: number;
  pos: number;
  credit: number;
  /** Collected but not named against anyone */
  unattributedCash: number;
  unattributedTransfer: number;
  unconfirmedTransfers: number;
  unconfirmedAmount: number;
}

export interface DaySheet {
  date: string;
  dispatches: Dispatch[];
  sizes: {
    productId: string;
    name: string;
    packsPerCarton: number | null;
    loadedPacks: number;
    returnedPacks: number;
    soldPacks: number;
    amount: number;
  }[];
  totals: { expected: number; cashCollected: number; transferCollected: number; creditGiven?: number; openDispatches: number };
  closed: { closedAt: string; closedBy: { id: string; name: string }; note: string | null } | null;
  entries?: DayEntryTotals;
  expenses: { total: number; items: Expense[] };
  /** Sold value minus expenses */
  net: number;
}

export type ExpenseCategory = 'FUEL' | 'VEHICLE_REPAIR' | 'OFFICE' | 'LABOUR' | 'OTHER';

export interface Expense {
  id: string;
  date: string;
  category: ExpenseCategory;
  item: string;
  amount: string;
  note: string | null;
  isVoid: boolean;
  voidReason: string | null;
  createdBy: { id: string; name: string };
}

export interface EditRequest {
  id: string;
  kind: 'DISPATCH_CORRECTION' | 'EXPENSE_CHANGE' | 'PAYMENT_VOID';
  entityId: string;
  payload: {
    lines?: { productId: string; loadedPacks?: number; returnedPacks?: number }[];
    cashCollected?: number;
    transferCollected?: number;
    credits?: { customerId: string; amount: number }[];
    category?: ExpenseCategory;
    item?: string;
    amount?: number;
    note?: string | null;
    void?: boolean;
  };
  baseSnapshot: { number: string; repName: string; date: string; amount?: string };
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  requestedBy: { id: string; name: string };
  requestedAt: string;
  decidedBy: { id: string; name: string } | null;
  decidedAt: string | null;
  decisionNote: string | null;
}

/** What the audit log keeps: a dispatch's lines and money, plus reasons. */
export interface AuditData {
  lines?: { productId: string; loadedPacks: number; returnedPacks: number }[];
  expected?: string | number;
  cash?: string | number;
  transfer?: string | number;
  reason?: string;
  note?: string;
  approvedById?: string;
  category?: string;
  item?: string;
  amount?: string | number;
  isVoid?: boolean;
}

export interface AuditEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  before: AuditData | null;
  after: AuditData | null;
  createdAt: string;
  user: { id: string; name: string };
}

export type GroupBy = 'day' | 'week' | 'month';

export interface ReportSize {
  productId: string;
  name: string;
  packsPerCarton: number | null;
  packsSold: number;
  sales: number;
  share: number;
  loadedPacks: number;
  returnedPacks: number;
  returnRate: number | null;
  sellThrough: number | null;
  costMissing: boolean;
  grossProfit: number | null;
}

export interface Report {
  range: { from: string; to: string; groupBy: GroupBy; timezone: string };
  /** Set when the figures are for one location; expenses and credit are still whole-business */
  scope?: { locationId: string | null; wholeBusinessFigures: string[] };
  totals: {
    sales: number;
    expenses: number;
    net: number;
    transactions: number;
    packsSold: number;
    costOfGoods: number | null;
    grossProfit: number | null;
    /** null when a sold size has no cost price yet */
    profit: number | null;
    costComplete: boolean;
    missingCostSizes: { productId: string; name: string }[];
  };
  series: { bucket: string; sales: number; expenses: number; net: number; transactions: number }[];
  sizes: ReportSize[];
  expensesByCategory: { category: string; amount: number }[];
  cash: { cash: number; transfer: number; collected: number; expected: number; onCredit?: number; shortfall: number };
  credit?: { given: number; collected: number; outstanding: number };
  days: { withActivity: number; closed: number };
}

export interface Customer {
  id: string;
  name: string;
  phone: string | null;
  area: string | null;
  creditLimit: number | null;
  notes: string | null;
  isActive: boolean;
  lastRemindedAt: string | null;
  balance: number;
  daysOwing: number;
}

export interface Debtor {
  customerId: string;
  name: string;
  phone: string | null;
  area: string | null;
  creditLimit: number | null;
  balance: number;
  since: string;
  daysOwing: number;
  bucket: '0-30' | '31-60' | '60+';
  lastRemindedAt: string | null;
  message: string;
  /** null when the phone number is missing or not valid */
  whatsappUrl: string | null;
}

export interface Debtors {
  today: string;
  total: number;
  aging: Record<'0-30' | '31-60' | '60+', number>;
  debtors: Debtor[];
}

export type StatementEntry =
  | { type: 'CREDIT'; id: string; date: string; amount: number; isVoid: boolean; note: string | null; balanceAfter: number; invoiceNumber: string | null; dispatchNumber: string | null; saleTotal: number | null; paidAtTill: number | null }
  | { type: 'PAYMENT'; id: string; date: string; amount: number; isVoid: boolean; note: string | null; balanceAfter: number; method: 'CASH' | 'TRANSFER' | 'POS'; voidReason: string | null; by: string };

export interface Statement {
  customer: Omit<Customer, 'balance' | 'daysOwing'>;
  balance: number;
  since: string | null;
  daysOwing: number;
  aging: Record<'0-30' | '31-60' | '60+', number>;
  entries: StatementEntry[];
  message: string | null;
  whatsappUrl: string | null;
}

export type TransferStatus = 'IN_TRANSIT' | 'RECEIVED' | 'CANCELLED';

export interface TransferLine {
  id: string;
  productId: string;
  packsSent: number;
  packsReceived: number | null;
  product: { id: string; name: string; sku: string; packsPerCarton: number | null };
}

export interface Transfer {
  id: string;
  number: string;
  status: TransferStatus;
  note: string | null;
  receiveNote: string | null;
  sentAt: string;
  receivedAt: string | null;
  cancelledAt: string | null;
  fromLocation: { id: string; name: string };
  toLocation: { id: string; name: string };
  createdBy: { id: string; name: string };
  receivedBy: { id: string; name: string } | null;
  fromLocationId: string;
  toLocationId: string;
  lines: TransferLine[];
}

export interface RawMaterial {
  id: string;
  name: string;
  unit: string;
  isMain: boolean;
  isActive: boolean;
  reorderLevel: string | null;
  onHand: number;
  low: boolean;
  levels: { id: string; locationId: string; qty: string; avgCost: string; location: { id: string; name: string } }[];
}

export interface MaterialPurchase {
  id: string;
  qty: string;
  unitCost: string;
  date: string;
  supplier: string | null;
  isVoid: boolean;
  material: { id: string; name: string; unit: string };
  location: { id: string; name: string };
}

export interface ProductionBatch {
  id: string;
  number: string;
  date: string;
  status: 'COMPLETED' | 'VOID';
  locationId: string;
  otherCosts: string;
  totalCost: string;
  note: string | null;
  voidReason: string | null;
  yield: number | null;
  usualYield: number | null;
  belowUsual: boolean;
  location: { id: string; name: string };
  createdBy: { id: string; name: string };
  inputs: { id: string; qty: string; unitCost: string; cost: string; material: { id: string; name: string; unit: string; isMain: boolean } }[];
  outputs: { id: string; packs: number; gramsPerPack: number; allocatedCost: string; costPerPack: string; product: { id: string; name: string; sku: string; packsPerCarton: number | null } }[];
}
