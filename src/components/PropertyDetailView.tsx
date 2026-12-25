import React, { useState } from 'react';
import {
  ArrowLeft,
  CalendarPlus,
  Check,
  FileText,
  LogOut,
  Plus,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import {
  NoteStatus,
  PaymentMethod,
  PromissoryNote,
  Property,
  RentPeriodRow,
} from '../types/domain';
import {
  applyPaymentToProperty,
  computePropertySummary,
  computeRowStatus,
  createPeriodRows,
  formatDateTR,
  formatMoney,
  todayISO,
  uid,
} from '../utils/format';

interface PropertyDetailViewProps {
  property: Property;
  notes: PromissoryNote[];
  onBack: () => void;
  onUpdateProperty: (updated: Property) => void;
  onAddNote: (note: PromissoryNote) => void;
  onUpdateNoteStatus: (noteId: string, status: NoteStatus) => void;
  onDeleteNote: (noteId: string) => void;
  onVacateProperty: (vacatedDate: string, note: string) => void;
  onPrint: () => void;
  onDeleteProperty: () => void;
}

export const PropertyDetailView: React.FC<PropertyDetailViewProps> = ({
  property,
  notes,
  onBack,
  onUpdateProperty,
  onAddNote,
  onUpdateNoteStatus,
  onDeleteNote,
  onVacateProperty,
  onPrint,
  onDeleteProperty,
}) => {
  const summary = computePropertySummary(property, notes);
  const propNotes = notes.filter((n) => n.propertyId === property.id);

  // Modal states
  const [showPayModal, setShowPayModal] = useState(false);
  const [payTargetId, setPayTargetId] = useState<string>('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Banka / EFT');
  const [payDate, setPayDate] = useState(todayISO());
  const [payNote, setPayNote] = useState('');

  const [showNoteModal, setShowNoteModal] = useState(false);
  const [noteSerial, setNoteSerial] = useState('');
  const [noteIssue, setNoteIssue] = useState(todayISO());
  const [noteDue, setNoteDue] = useState(todayISO());
  const [noteAmount, setNoteAmount] = useState('');
  const [noteMemo, setNoteMemo] = useState('');

  const [showPeriodModal, setShowPeriodModal] = useState(false);
  const [periodYear, setPeriodYear] = useState(new Date().getFullYear() + 1);
  const [periodStartMonth, setPeriodStartMonth] = useState(1);
  const [periodMonths, setPeriodMonths] = useState(12);
  const [periodRent, setPeriodRent] = useState(String(property.monthlyRent || ''));

  const [showVacateModal, setShowVacateModal] = useState(false);
  const [vacateDate, setVacateDate] = useState(todayISO());
  const [vacateNote, setVacateNote] = useState('');

  const [showTenantModal, setShowTenantModal] = useState(false);
  const [tName, setTName] = useState(property.tenantName);
  const [tPhone, setTPhone] = useState(property.tenantPhone);
  const [tIdNo, setTIdNo] = useState(property.tenantIdNo);
  const [tStart, setTStart] = useState(property.leaseStart || todayISO());
  const [tEnd, setTEnd] = useState(property.leaseEnd || '');
  const [tRent, setTRent] = useState(String(property.monthlyRent || ''));
  const [tDeposit, setTDeposit] = useState(String(property.deposit || ''));
  const [tNote, setTNote] = useState(property.tenantNote);

  // Inline add rows for fixture / expense / manual payment
  const [fixName, setFixName] = useState('');
  const [fixQty, setFixQty] = useState('1');
  const [fixNote, setFixNote] = useState('');

  const [expDate, setExpDate] = useState(todayISO());
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expNote, setExpNote] = useState('');

  const openTenantEditor = () => {
    setTName(property.tenantName);
    setTPhone(property.tenantPhone);
    setTIdNo(property.tenantIdNo);
    setTStart(property.leaseStart || todayISO());
    setTEnd(property.leaseEnd || '');
    setTRent(String(property.monthlyRent || ''));
    setTDeposit(String(property.deposit || ''));
    setTNote(property.tenantNote);
    setShowTenantModal(true);
  };

  const handleSaveTenant = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = tName.trim();
    if (!cleanName) return;
    onUpdateProperty({
      ...property,
      status: 'Dolu',
      tenantName: cleanName,
      tenantPhone: tPhone.trim(),
      tenantIdNo: tIdNo.trim(),
      leaseStart: tStart,
      leaseEnd: tEnd,
      monthlyRent: Number(tRent) || 0,
      deposit: Number(tDeposit) || 0,
      tenantNote: tNote.trim(),
    });
    setShowTenantModal(false);
  };

  const openPayModal = (row?: RentPeriodRow) => {
    setPayTargetId(row?.id ?? '');
    const suggested = row ? Math.max(0, row.amount - row.paidAmount) : property.monthlyRent || 0;
    setPayAmount(suggested > 0 ? String(suggested) : '');
    setPayMethod('Banka / EFT');
    setPayDate(todayISO());
    setPayNote('');
    setShowPayModal(true);
  };

  const handleSavePayment = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(payAmount);
    if (!amt || amt <= 0) return;
    const updated = applyPaymentToProperty(
      property,
      amt,
      payMethod,
      payDate,
      payNote.trim(),
      payTargetId || undefined
    );
    onUpdateProperty(updated);
    setShowPayModal(false);
  };

  const handleMarkRowPaid = (row: RentPeriodRow) => {
    const updatedRows = property.payments.map((r) =>
      r.id === row.id
        ? {
            ...r,
            paidAmount: r.amount,
            paymentMethod: r.paymentMethod || ('Banka / EFT' as PaymentMethod),
            paymentDate: r.paymentDate || todayISO(),
          }
        : r
    );
    onUpdateProperty({ ...property, payments: updatedRows });
  };

  const handleDeleteRow = (rowId: string) => {
    onUpdateProperty({
      ...property,
      payments: property.payments.filter((r) => r.id !== rowId),
    });
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(noteAmount);
    if (!noteSerial.trim() || !amt || amt <= 0) return;
    onAddNote({
      id: uid('SNT'),
      propertyId: property.id,
      tenantName: property.tenantName || '-',
      serialNo: noteSerial.trim(),
      issueDate: noteIssue,
      dueDate: noteDue,
      amount: amt,
      status: 'Bekliyor',
      note: noteMemo.trim(),
    });
    setNoteSerial('');
    setNoteAmount('');
    setNoteMemo('');
    setShowNoteModal(false);
  };

  const handleAddPeriod = (e: React.FormEvent) => {
    e.preventDefault();
    const rent = Number(periodRent) || property.monthlyRent || 0;
    if (rent <= 0) return;
    const newRows = createPeriodRows(periodYear, periodStartMonth, periodMonths, rent, 5);
    onUpdateProperty({
      ...property,
      monthlyRent: rent,
      payments: [...property.payments, ...newRows],
    });
    setShowPeriodModal(false);
  };

  const handleAddSingleRow = () => {
    const newRow: RentPeriodRow = {
      id: uid('OD'),
      label: 'Yeni Ay / Kalem',
      dueDate: todayISO(),
      amount: property.monthlyRent || 0,
      paidAmount: 0,
      paymentMethod: '',
      paymentDate: '',
      note: '',
    };
    onUpdateProperty({ ...property, payments: [...property.payments, newRow] });
  };

  const handleInlineRowChange = (
    rowId: string,
    patch: Partial<RentPeriodRow>
  ) => {
    onUpdateProperty({
      ...property,
      payments: property.payments.map((r) => (r.id === rowId ? { ...r, ...patch } : r)),
    });
  };

  const handleAddFixture = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fixName.trim()) return;
    onUpdateProperty({
      ...property,
      fixtures: [
        ...property.fixtures,
        {
          id: uid('DMB'),
          name: fixName.trim(),
          quantity: Math.max(1, Number(fixQty) || 1),
          date: todayISO(),
          note: fixNote.trim(),
        },
      ],
    });
    setFixName('');
    setFixQty('1');
    setFixNote('');
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!expDesc.trim() || !amt || amt <= 0) return;
    onUpdateProperty({
      ...property,
      expenses: [
        ...property.expenses,
        {
          id: uid('MSR'),
          date: expDate,
          description: expDesc.trim(),
          amount: amt,
          note: expNote.trim(),
        },
      ],
    });
    setExpDesc('');
    setExpAmount('');
    setExpNote('');
  };

  return (
    <div className="space-y-6">
      {/* Top bar with back link + action buttons */}
      <div className="flex flex-col gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 w-fit cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Ana Sayfaya Dön
        </button>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
                {property.name}
              </h1>
              <span
                className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${
                  property.status === 'Boş'
                    ? 'bg-slate-200 text-slate-700'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {property.status}
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-1">
              {property.type}
              {property.address ? ` · ${property.address}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openPayModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Ödeme Al
            </button>
            <button
              type="button"
              onClick={() => {
                setNoteSerial('');
                setNoteAmount(property.monthlyRent > 0 ? String(property.monthlyRent) : '');
                setNoteDue(todayISO());
                setNoteIssue(todayISO());
                setNoteMemo('');
                setShowNoteModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              Senet Gir
            </button>
            <button
              type="button"
              onClick={() => {
                setPeriodRent(String(property.monthlyRent || ''));
                setShowPeriodModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <CalendarPlus className="w-4 h-4" />
              Yeni Dönem
            </button>
            <button
              type="button"
              onClick={onPrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              Yazdır
            </button>
            {property.status === 'Dolu' && (
              <button
                type="button"
                onClick={() => {
                  setVacateDate(todayISO());
                  setVacateNote('');
                  setShowVacateModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-4 h-4" />
                Mülkü Boşalt
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Clean 4-number summary strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Yapılan Ödemeler</p>
          <p className="text-xl font-semibold text-emerald-700 mt-1 tabular-nums">
            {formatMoney(summary.totalPaid)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Bekleyen Ödemeler</p>
          <p className="text-xl font-semibold text-red-700 mt-1 tabular-nums">
            {formatMoney(summary.remainingDebt)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Bekleyen Senetler</p>
          <p className="text-xl font-semibold text-blue-700 mt-1 tabular-nums">
            {formatMoney(summary.pendingNotesTotal)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Toplam Masraf</p>
          <p className="text-xl font-semibold text-slate-800 mt-1 tabular-nums">
            {formatMoney(summary.totalExpenses)}
          </p>
        </div>
      </div>

      {/* Tenant info card */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-slate-900">Kiracı Bilgileri</h2>
          <button
            type="button"
            onClick={openTenantEditor}
            className="text-sm font-medium text-blue-700 hover:text-blue-900 cursor-pointer"
          >
            {property.status === 'Boş' ? '+ Kiracı Yerleştir' : 'Düzenle'}
          </button>
        </div>
        {property.status === 'Boş' ? (
          <p className="text-sm text-slate-500">
            Bu mülk şu anda boş. Yeni kiracı eklemek için sağ üstteki{' '}
            <strong>+ Kiracı Yerleştir</strong> bağlantısına tıklayın.
          </p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-xs text-slate-500">Kiracı Adı</p>
              <p className="font-medium text-slate-900 mt-0.5">{property.tenantName}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Telefon</p>
              <p className="font-medium text-slate-900 mt-0.5 tabular-nums">
                {property.tenantPhone || '-'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">T.C. / Vergi No</p>
              <p className="font-medium text-slate-900 mt-0.5 tabular-nums">
                {property.tenantIdNo || '-'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Aylık Kira / Depozito</p>
              <p className="font-medium text-slate-900 mt-0.5 tabular-nums">
                {formatMoney(property.monthlyRent)} / {formatMoney(property.deposit)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Başlangıç</p>
              <p className="text-slate-800 mt-0.5 tabular-nums">
                {formatDateTR(property.leaseStart)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Bitiş</p>
              <p className="text-slate-800 mt-0.5 tabular-nums">
                {formatDateTR(property.leaseEnd)}
              </p>
            </div>
            <div className="col-span-2">
              <p className="text-xs text-slate-500">Not</p>
              <p className="text-slate-700 mt-0.5">{property.tenantNote || '-'}</p>
            </div>
          </div>
        )}
      </section>

      {/* Payments table (editable inline just like Excel!) */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Kira Ödemeleri (Yapılan ve Bekleyen)
            </h2>
            <p className="text-xs text-slate-500">
              Hücrelere tıklayarak doğrudan düzenleyebilirsiniz.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAddSingleRow}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
            >
              + Tek Satır Ekle
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2.5">Dönem</th>
                <th className="px-3 py-2.5">Son Tarih</th>
                <th className="px-3 py-2.5 text-right">Kira Tutarı</th>
                <th className="px-3 py-2.5 text-right">Ödenen</th>
                <th className="px-3 py-2.5 text-right">Kalan</th>
                <th className="px-3 py-2.5">Yöntem</th>
                <th className="px-3 py-2.5">Ödeme Tarihi</th>
                <th className="px-3 py-2.5 text-center">Durum</th>
                <th className="px-3 py-2.5 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {property.payments.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-sm text-slate-500">
                    Henüz ödeme satırı yok. <strong>Yeni Dönem</strong> veya{' '}
                    <strong>+ Tek Satır Ekle</strong> ile ekleyebilirsiniz.
                  </td>
                </tr>
              ) : (
                property.payments.map((row) => {
                  const status = computeRowStatus(row);
                  const rem = Math.max(0, row.amount - row.paidAmount);
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="px-2 py-2">
                        <input
                          type="text"
                          value={row.label}
                          onChange={(e) => handleInlineRowChange(row.id, { label: e.target.value })}
                          className="w-32 px-2 py-1 text-sm bg-transparent border border-transparent hover:border-slate-300 focus:border-slate-500 focus:bg-white rounded"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="date"
                          value={row.dueDate}
                          onChange={(e) => handleInlineRowChange(row.id, { dueDate: e.target.value })}
                          className="px-2 py-1 text-xs bg-transparent border border-transparent hover:border-slate-300 focus:border-slate-500 focus:bg-white rounded tabular-nums"
                        />
                      </td>
                      <td className="px-2 py-2 text-right">
                        <input
                          type="number"
                          value={row.amount}
                          onChange={(e) =>
                            handleInlineRowChange(row.id, { amount: Number(e.target.value) || 0 })
                          }
                          className="w-24 text-right px-2 py-1 text-sm bg-transparent border border-transparent hover:border-slate-300 focus:border-slate-500 focus:bg-white rounded tabular-nums"
                        />
                      </td>
                      <td className="px-2 py-2 text-right">
                        <input
                          type="number"
                          value={row.paidAmount}
                          onChange={(e) =>
                            handleInlineRowChange(row.id, {
                              paidAmount: Number(e.target.value) || 0,
                              paymentDate: row.paymentDate || todayISO(),
                            })
                          }
                          className="w-24 text-right px-2 py-1 text-sm font-medium text-emerald-700 bg-transparent border border-transparent hover:border-slate-300 focus:border-slate-500 focus:bg-white rounded tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums font-medium whitespace-nowrap">
                        <span className={rem > 0.01 ? 'text-red-700' : 'text-slate-400'}>
                          {formatMoney(rem)}
                        </span>
                      </td>
                      <td className="px-2 py-2">
                        <select
                          value={row.paymentMethod || ''}
                          onChange={(e) =>
                            handleInlineRowChange(row.id, {
                              paymentMethod: e.target.value as PaymentMethod | '',
                            })
                          }
                          className="px-1.5 py-1 text-xs bg-transparent border border-transparent hover:border-slate-300 focus:border-slate-500 focus:bg-white rounded"
                        >
                          <option value="">-</option>
                          <option value="Nakit">Nakit</option>
                          <option value="Banka / EFT">Banka / EFT</option>
                          <option value="Senet">Senet</option>
                          <option value="Diğer">Diğer</option>
                        </select>
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="date"
                          value={row.paymentDate || ''}
                          onChange={(e) =>
                            handleInlineRowChange(row.id, { paymentDate: e.target.value })
                          }
                          className="px-2 py-1 text-xs bg-transparent border border-transparent hover:border-slate-300 focus:border-slate-500 focus:bg-white rounded tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 text-xs font-medium rounded-full ${
                            status === 'Ödendi'
                              ? 'bg-emerald-50 text-emerald-700'
                              : status === 'Kısmi'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {rem > 0.01 && (
                            <button
                              type="button"
                              onClick={() => handleMarkRowPaid(row)}
                              title="Tamamını ödendi işaretle"
                              className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(row.id)}
                            title="Satırı sil"
                            className="p-1 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Promissory notes for this property */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Bu Mülke Ait Senetler</h2>
          <button
            type="button"
            onClick={() => {
              setNoteSerial('');
              setNoteAmount(property.monthlyRent > 0 ? String(property.monthlyRent) : '');
              setNoteDue(todayISO());
              setNoteIssue(todayISO());
              setNoteMemo('');
              setShowNoteModal(true);
            }}
            className="text-xs font-medium text-blue-700 hover:text-blue-900 cursor-pointer"
          >
            + Senet Ekle
          </button>
        </div>
        {propNotes.length === 0 ? (
          <p className="px-5 py-6 text-sm text-slate-500">Bu mülk için kayıtlı senet yok.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-2.5">Seri No</th>
                  <th className="px-4 py-2.5">Vade Tarihi</th>
                  <th className="px-4 py-2.5 text-right">Tutar</th>
                  <th className="px-4 py-2.5">Not</th>
                  <th className="px-4 py-2.5 text-center">Durum</th>
                  <th className="px-4 py-2.5 text-right">Sil</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {propNotes.map((n) => (
                  <tr key={n.id}>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{n.serialNo}</td>
                    <td className="px-4 py-2.5 tabular-nums text-slate-700">
                      {formatDateTR(n.dueDate)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-medium">
                      {formatMoney(n.amount)}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{n.note || '-'}</td>
                    <td className="px-4 py-2.5 text-center">
                      <select
                        value={n.status}
                        onChange={(e) => onUpdateNoteStatus(n.id, e.target.value as NoteStatus)}
                        className={`px-2 py-0.5 text-xs font-medium rounded-full border-0 cursor-pointer ${
                          n.status === 'Ödendi'
                            ? 'bg-emerald-50 text-emerald-700'
                            : n.status === 'Karşılıksız'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        <option value="Bekliyor">Bekliyor</option>
                        <option value="Ödendi">Ödendi</option>
                        <option value="Karşılıksız">Karşılıksız</option>
                      </select>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteNote(n.id)}
                        className="p-1 text-slate-400 hover:text-red-700 rounded cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Two side-by-side simple manual tables: Demirbaşlar & Masraflar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Demirbaşlar */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Demirbaşlar</h2>
          <div className="space-y-2">
            {property.fixtures.length === 0 ? (
              <p className="text-sm text-slate-500 py-2">Demirbaş kaydı yok.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {property.fixtures.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-3 py-2">
                    <div>
                      <span className="font-medium text-slate-900">{f.name}</span>
                      <span className="text-slate-500 ml-1.5">× {f.quantity}</span>
                      {f.note && <p className="text-xs text-slate-500">{f.note}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProperty({
                          ...property,
                          fixtures: property.fixtures.filter((x) => x.id !== f.id),
                        })
                      }
                      className="p-1 text-slate-400 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <form onSubmit={handleAddFixture} className="pt-2 border-t border-slate-100 grid grid-cols-12 gap-2">
            <input
              type="text"
              placeholder="Demirbaş adı"
              value={fixName}
              onChange={(e) => setFixName(e.target.value)}
              className="col-span-5 px-2.5 py-1.5 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="number"
              min="1"
              placeholder="Adet"
              value={fixQty}
              onChange={(e) => setFixQty(e.target.value)}
              className="col-span-2 px-2 py-1.5 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="text"
              placeholder="Not"
              value={fixNote}
              onChange={(e) => setFixNote(e.target.value)}
              className="col-span-3 px-2.5 py-1.5 text-sm border border-slate-300 rounded-md"
            />
            <button
              type="submit"
              className="col-span-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
            >
              Ekle
            </button>
          </form>
        </section>

        {/* Masraflar */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Masraflar</h2>
            <span className="text-xs font-medium text-slate-600 tabular-nums">
              Toplam: {formatMoney(summary.totalExpenses)}
            </span>
          </div>
          <div className="space-y-2">
            {property.expenses.length === 0 ? (
              <p className="text-sm text-slate-500 py-2">Masraf kaydı yok.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {property.expenses.map((ex) => (
                  <li key={ex.id} className="flex items-center justify-between gap-3 py-2">
                    <div>
                      <span className="font-medium text-slate-900">{ex.description}</span>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {formatDateTR(ex.date)}
                        {ex.note ? ` · ${ex.note}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-medium text-slate-900 tabular-nums">
                        {formatMoney(ex.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateProperty({
                            ...property,
                            expenses: property.expenses.filter((x) => x.id !== ex.id),
                          })
                        }
                        className="p-1 text-slate-400 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <form onSubmit={handleAddExpense} className="pt-2 border-t border-slate-100 grid grid-cols-12 gap-2">
            <input
              type="date"
              value={expDate}
              onChange={(e) => setExpDate(e.target.value)}
              className="col-span-3 px-2 py-1.5 text-xs border border-slate-300 rounded-md"
            />
            <input
              type="text"
              placeholder="Açıklama"
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              className="col-span-4 px-2.5 py-1.5 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="number"
              placeholder="Tutar"
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              className="col-span-3 px-2.5 py-1.5 text-sm border border-slate-300 rounded-md"
            />
            <button
              type="submit"
              className="col-span-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
            >
              Ekle
            </button>
          </form>
        </section>
      </div>

      {/* Subtle delete property footer */}
      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={() => {
            if (window.confirm(`${property.name} kaydını kalıcı olarak silmek istiyor musunuz?`)) {
              onDeleteProperty();
            }
          }}
          className="text-xs text-slate-400 hover:text-red-700 cursor-pointer"
        >
          Bu mülkü sil
        </button>
      </div>

      {/* Modals */}
      {showPayModal && (
        <Modal title="Ödeme Al" onClose={() => setShowPayModal(false)}>
          <form onSubmit={handleSavePayment} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alınan Tutar (TL) *
              </label>
              <input
                type="number"
                required
                autoFocus
                min="1"
                step="0.01"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Ödeme Türü</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="Banka / EFT">Banka / EFT</option>
                  <option value="Nakit">Nakit</option>
                  <option value="Senet">Senet</option>
                  <option value="Diğer">Diğer</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tarih</label>
                <input
                  type="date"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Not</label>
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="İsteğe bağlı açıklama"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPayModal(false)}
                className="px-4 py-2 text-sm border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 cursor-pointer"
              >
                Ödemeyi Kaydet
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showNoteModal && (
        <Modal title="Senet Gir" onClose={() => setShowNoteModal(false)}>
          <form onSubmit={handleSaveNote} className="space-y-4">
            <p className="text-xs text-slate-500">
              Eklenen senet hem bu mülke hem de <strong>Senet Takip</strong> sayfasına kaydedilir.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Seri No *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={noteSerial}
                  onChange={(e) => setNoteSerial(e.target.value)}
                  placeholder="Örn: SN-301"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tutar (TL) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  value={noteAmount}
                  onChange={(e) => setNoteAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Düzenleme</label>
                <input
                  type="date"
                  value={noteIssue}
                  onChange={(e) => setNoteIssue(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Vade Tarihi</label>
                <input
                  type="date"
                  value={noteDue}
                  onChange={(e) => setNoteDue(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Not</label>
              <input
                type="text"
                value={noteMemo}
                onChange={(e) => setNoteMemo(e.target.value)}
                placeholder="Örn: Nisan + Mayıs kirası"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNoteModal(false)}
                className="px-4 py-2 text-sm border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 cursor-pointer"
              >
                Senedi Kaydet
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showPeriodModal && (
        <Modal title="Yeni Kira Dönemi Ekle" onClose={() => setShowPeriodModal(false)}>
          <form onSubmit={handleAddPeriod} className="space-y-4">
            <p className="text-xs text-slate-500">
              Yeni dönemin ayları aynı sayfadaki ödeme tablosunun altına eklenir.
            </p>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Yıl</label>
                <input
                  type="number"
                  value={periodYear}
                  onChange={(e) => setPeriodYear(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Başlangıç Ay</label>
                <input
                  type="number"
                  min="1"
                  max="12"
                  value={periodStartMonth}
                  onChange={(e) => setPeriodStartMonth(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Ay Sayısı</label>
                <input
                  type="number"
                  min="1"
                  max="24"
                  value={periodMonths}
                  onChange={(e) => setPeriodMonths(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Aylık Kira Tutarı (TL) *
              </label>
              <input
                type="number"
                required
                min="1"
                value={periodRent}
                onChange={(e) => setPeriodRent(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPeriodModal(false)}
                className="px-4 py-2 text-sm border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
              >
                Dönemi Ekle
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showVacateModal && (
        <Modal title="Mülkü Boşalt" onClose={() => setShowVacateModal(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onVacateProperty(vacateDate, vacateNote.trim());
              setShowVacateModal(false);
            }}
            className="space-y-4"
          >
            <p className="text-sm text-slate-700 leading-relaxed">
              <strong>{property.tenantName}</strong> adlı kiracı ve mevcut ödeme/senet özeti{' '}
              <strong>Eski Kiracılar</strong> sayfasına aktarılacak. <strong>{property.name}</strong>{' '}
              ana sayfada <strong>Boş</strong> olarak görünecektir.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Çıkış Tarihi</label>
              <input
                type="date"
                value={vacateDate}
                onChange={(e) => setVacateDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Çıkış Notu (depozito durumu vb.)
              </label>
              <textarea
                rows={2}
                value={vacateNote}
                onChange={(e) => setVacateNote(e.target.value)}
                placeholder="Örn: Depozito iade edildi, anahtar teslim alındı."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowVacateModal(false)}
                className="px-4 py-2 text-sm border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-red-700 rounded-md hover:bg-red-800 cursor-pointer"
              >
                Onayla ve Boşalt
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showTenantModal && (
        <Modal
          title={property.status === 'Boş' ? 'Kiracı Yerleştir' : 'Kiracı Bilgilerini Düzenle'}
          onClose={() => setShowTenantModal(false)}
        >
          <form onSubmit={handleSaveTenant} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kiracı Adı Soyadı / Firma *
              </label>
              <input
                type="text"
                required
                autoFocus
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Telefon</label>
                <input
                  type="text"
                  value={tPhone}
                  onChange={(e) => setTPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  T.C. / Vergi No
                </label>
                <input
                  type="text"
                  value={tIdNo}
                  onChange={(e) => setTIdNo(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Başlangıç</label>
                <input
                  type="date"
                  value={tStart}
                  onChange={(e) => setTStart(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Bitiş</label>
                <input
                  type="date"
                  value={tEnd}
                  onChange={(e) => setTEnd(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Aylık Kira (TL)
                </label>
                <input
                  type="number"
                  value={tRent}
                  onChange={(e) => setTRent(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Depozito (TL)
                </label>
                <input
                  type="number"
                  value={tDeposit}
                  onChange={(e) => setTDeposit(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Not</label>
              <input
                type="text"
                value={tNote}
                onChange={(e) => setTNote(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowTenantModal(false)}
                className="px-4 py-2 text-sm border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
              >
                Kaydet
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({
  title,
  onClose,
  children,
}) => (
  <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4 no-print">
    <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-slate-700 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      {children}
    </div>
  </div>
);
