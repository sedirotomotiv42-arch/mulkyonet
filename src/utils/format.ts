import {
  AppState,
  PaymentMethod,
  PromissoryNote,
  Property,
  RentPeriodRow,
} from '../types/domain';

export const TURKISH_MONTHS = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
] as const;

export function formatMoney(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(safe);
  return `${formatted} TL`;
}

export function formatDateTR(isoDate?: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export interface PropertySummary {
  totalAccrued: number;
  totalPaid: number;
  remainingDebt: number;
  totalExpenses: number;
  pendingNotesTotal: number;
  paidNotesTotal: number;
  currentPeriodLabel: string;
}

export function computeRowStatus(row: RentPeriodRow): 'Ödendi' | 'Kısmi' | 'Bekliyor' {
  const remaining = Math.max(0, row.amount - row.paidAmount);
  if (row.amount > 0 && remaining <= 0.01) return 'Ödendi';
  if (row.paidAmount > 0) return 'Kısmi';
  return 'Bekliyor';
}

export function computePropertySummary(
  property: Property,
  allNotes: PromissoryNote[]
): PropertySummary {
  const totalAccrued = property.payments.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const totalPaid = property.payments.reduce((s, r) => s + (Number(r.paidAmount) || 0), 0);
  const remainingDebt = Math.max(0, totalAccrued - totalPaid);
  const totalExpenses = property.expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);

  const propNotes = allNotes.filter((n) => n.propertyId === property.id);
  const pendingNotesTotal = propNotes
    .filter((n) => n.status === 'Bekliyor')
    .reduce((s, n) => s + (Number(n.amount) || 0), 0);
  const paidNotesTotal = propNotes
    .filter((n) => n.status === 'Ödendi')
    .reduce((s, n) => s + (Number(n.amount) || 0), 0);

  const first = property.payments[0]?.label ?? '';
  const last = property.payments[property.payments.length - 1]?.label ?? '';
  const currentPeriodLabel =
    property.status === 'Boş'
      ? '-'
      : first && last && first !== last
        ? `${first} – ${last}`
        : first || (property.leaseStart ? `${formatDateTR(property.leaseStart)}` : '-');

  return {
    totalAccrued,
    totalPaid,
    remainingDebt,
    totalExpenses,
    pendingNotesTotal,
    paidNotesTotal,
    currentPeriodLabel,
  };
}

/**
 * Generates N consecutive monthly rent rows starting from startYear / startMonth (1-12).
 */
export function createPeriodRows(
  startYear: number,
  startMonth: number,
  monthCount: number,
  monthlyRent: number,
  payDay = 5
): RentPeriodRow[] {
  const rows: RentPeriodRow[] = [];
  const safeDay = Math.min(28, Math.max(1, Math.round(payDay)));
  for (let i = 0; i < monthCount; i++) {
    const totalMonthIdx = startMonth - 1 + i;
    const year = startYear + Math.floor(totalMonthIdx / 12);
    const month = (totalMonthIdx % 12) + 1;
    const dueDate = `${year}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
    rows.push({
      id: uid('OD'),
      label: `${TURKISH_MONTHS[month - 1]} ${year}`,
      dueDate,
      amount: monthlyRent,
      paidAmount: 0,
      paymentMethod: '',
      paymentDate: '',
      note: '',
    });
  }
  return rows;
}

/**
 * Applies a payment to the oldest unpaid/partial rent row(s) of a property (FIFO)
 * or appends a new row if there is leftover / no existing unpaid rows.
 */
export function applyPaymentToProperty(
  property: Property,
  amount: number,
  method: PaymentMethod,
  paymentDate: string,
  note: string,
  targetRowId?: string
): Property {
  let remaining = Number(amount) || 0;
  if (remaining <= 0) return property;

  const updatedRows = property.payments.map((row) => ({ ...row }));

  if (targetRowId) {
    const target = updatedRows.find((r) => r.id === targetRowId);
    if (target) {
      const owed = Math.max(0, target.amount - target.paidAmount);
      const applyAmt = owed > 0 ? Math.min(remaining, owed) : remaining;
      target.paidAmount = Math.round((target.paidAmount + applyAmt) * 100) / 100;
      target.paymentMethod = method;
      target.paymentDate = paymentDate;
      if (note) target.note = target.note ? `${target.note} · ${note}` : note;
      remaining = Math.round((remaining - applyAmt) * 100) / 100;
    }
  }

  for (const row of updatedRows) {
    if (remaining <= 0.01) break;
    const owed = Math.max(0, row.amount - row.paidAmount);
    if (owed <= 0.01) continue;
    const applyAmt = Math.min(remaining, owed);
    row.paidAmount = Math.round((row.paidAmount + applyAmt) * 100) / 100;
    row.paymentMethod = method;
    row.paymentDate = paymentDate;
    if (note && !row.note) row.note = note;
    remaining = Math.round((remaining - applyAmt) * 100) / 100;
  }

  if (remaining > 0.01) {
    updatedRows.push({
      id: uid('OD'),
      label: note || `Ek Ödeme (${formatDateTR(paymentDate)})`,
      dueDate: paymentDate,
      amount: remaining,
      paidAmount: remaining,
      paymentMethod: method,
      paymentDate,
      note,
    });
  }

  return { ...property, payments: updatedRows };
}

/**
 * Moves the current tenant & history of a property into formerTenants and resets the property to 'Boş'.
 */
export function vacateProperty(
  state: AppState,
  propertyId: string,
  vacatedDate: string,
  note: string
): AppState {
  const prop = state.properties.find((p) => p.id === propertyId);
  if (!prop || prop.status === 'Boş') return state;

  const summary = computePropertySummary(prop, state.notes);
  const propNotes = state.notes.filter((n) => n.propertyId === propertyId);

  const archived = {
    id: uid('ESK'),
    propertyId: prop.id,
    propertyName: prop.name,
    tenantName: prop.tenantName || 'İsimsiz Kiracı',
    tenantPhone: prop.tenantPhone,
    tenantIdNo: prop.tenantIdNo,
    leaseStart: prop.leaseStart,
    vacatedDate: vacatedDate || todayISO(),
    monthlyRent: prop.monthlyRent,
    deposit: prop.deposit,
    totalAccrued: summary.totalAccrued,
    totalPaid: summary.totalPaid,
    remainingDebt: summary.remainingDebt,
    note: note || prop.tenantNote || '',
    paymentsSnapshot: prop.payments.map((r) => ({ ...r })),
    notesSnapshot: propNotes.map((n) => ({ ...n })),
  };

  return {
    properties: state.properties.map((p) =>
      p.id === propertyId
        ? {
            ...p,
            status: 'Boş',
            tenantName: '',
            tenantPhone: '',
            tenantIdNo: '',
            leaseStart: '',
            leaseEnd: '',
            monthlyRent: 0,
            deposit: 0,
            tenantNote: '',
            payments: [],
            expenses: [],
          }
        : p
    ),
    notes: state.notes.filter((n) => n.propertyId !== propertyId),
    formerTenants: [archived, ...state.formerTenants],
  };
}
