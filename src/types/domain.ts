export type PropertyType = 'Daire' | 'İşyeri' | 'Depo' | 'Diğer';
export type PropertyStatus = 'Dolu' | 'Boş';
export type PaymentMethod = 'Nakit' | 'Banka / EFT' | 'Senet' | 'Diğer';
export type NoteStatus = 'Bekliyor' | 'Ödendi' | 'Karşılıksız';

export interface RentPeriodRow {
  id: string;
  label: string; // Örn: "Ocak 2026"
  dueDate: string; // ISO YYYY-MM-DD
  amount: number;
  paidAmount: number;
  paymentMethod?: PaymentMethod | '';
  paymentDate?: string; // ISO YYYY-MM-DD
  note?: string;
}

export interface PromissoryNote {
  id: string;
  propertyId: string;
  tenantName: string;
  serialNo: string;
  issueDate: string; // ISO
  dueDate: string; // ISO
  amount: number;
  status: NoteStatus;
  note?: string;
}

export interface FixtureItem {
  id: string;
  name: string;
  quantity: number;
  date?: string;
  note?: string;
}

export interface ExpenseItem {
  id: string;
  date: string; // ISO
  description: string;
  amount: number;
  note?: string;
}

export interface Property {
  id: string;
  name: string; // Örn: "Daire 001"
  type: PropertyType;
  address: string;
  status: PropertyStatus;
  // Aktif kiracı bilgileri (Boş ise boş string)
  tenantName: string;
  tenantPhone: string;
  tenantIdNo: string;
  leaseStart: string; // ISO
  leaseEnd: string; // ISO
  monthlyRent: number;
  deposit: number;
  tenantNote: string;
  // Mülke ait kayıtlar
  payments: RentPeriodRow[];
  fixtures: FixtureItem[];
  expenses: ExpenseItem[];
}

export interface FormerTenant {
  id: string;
  propertyId: string;
  propertyName: string;
  tenantName: string;
  tenantPhone: string;
  tenantIdNo: string;
  leaseStart: string;
  vacatedDate: string; // Çıkış tarihi (ISO)
  monthlyRent: number;
  deposit: number;
  totalAccrued: number;
  totalPaid: number;
  remainingDebt: number;
  note: string;
  paymentsSnapshot: RentPeriodRow[];
  notesSnapshot: PromissoryNote[];
}

export interface AppState {
  properties: Property[];
  notes: PromissoryNote[];
  formerTenants: FormerTenant[];
}
