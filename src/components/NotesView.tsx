import React, { useMemo, useState } from 'react';
import { Plus, Printer, Trash2, X } from 'lucide-react';
import { AppState, NoteStatus, PromissoryNote } from '../types/domain';
import { formatDateTR, formatMoney, todayISO, uid } from '../utils/format';

interface NotesViewProps {
  state: AppState;
  onSelectProperty: (id: string) => void;
  onAddNote: (note: PromissoryNote) => void;
  onUpdateStatus: (noteId: string, status: NoteStatus) => void;
  onDeleteNote: (noteId: string) => void;
}

export const NotesView: React.FC<NotesViewProps> = ({
  state,
  onSelectProperty,
  onAddNote,
  onUpdateStatus,
  onDeleteNote,
}) => {
  const [filter, setFilter] = useState<'ALL' | NoteStatus>('ALL');
  const [showAdd, setShowAdd] = useState(false);

  const [propId, setPropId] = useState(state.properties[0]?.id ?? '');
  const [serial, setSerial] = useState('');
  const [issueDate, setIssueDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState(todayISO());
  const [amount, setAmount] = useState('');
  const [memo, setMemo] = useState('');

  const totals = useMemo(() => {
    const total = state.notes.reduce((s, n) => s + n.amount, 0);
    const paid = state.notes
      .filter((n) => n.status === 'Ödendi')
      .reduce((s, n) => s + n.amount, 0);
    const pending = state.notes
      .filter((n) => n.status === 'Bekliyor')
      .reduce((s, n) => s + n.amount, 0);
    return { total, paid, pending };
  }, [state.notes]);

  const filtered = useMemo(
    () =>
      state.notes
        .filter((n) => filter === 'ALL' || n.status === filter)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [state.notes, filter]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!propId || !serial.trim() || !amt || amt <= 0) return;
    const prop = state.properties.find((p) => p.id === propId);
    onAddNote({
      id: uid('SNT'),
      propertyId: propId,
      tenantName: prop?.tenantName || '-',
      serialNo: serial.trim(),
      issueDate,
      dueDate,
      amount: amt,
      status: 'Bekliyor',
      note: memo.trim(),
    });
    setSerial('');
    setAmount('');
    setMemo('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Senet Takip</h1>
          <p className="text-sm text-slate-500 mt-1">
            Senet ile yapılan tüm ödemeleri ve vade durumlarını buradan takip edin.
          </p>
        </div>
        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Yazdır
          </button>
          <button
            type="button"
            onClick={() => {
              setPropId(state.properties[0]?.id ?? '');
              setShowAdd(true);
            }}
            disabled={state.properties.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Yeni Senet Ekle
          </button>
        </div>
      </div>

      {/* 3 plain numbers */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Toplam Senet</p>
          <p className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">
            {formatMoney(totals.total)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Ödenen Senet</p>
          <p className="text-xl font-semibold text-emerald-700 mt-1 tabular-nums">
            {formatMoney(totals.paid)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Bekleyen Senet</p>
          <p className="text-xl font-semibold text-amber-700 mt-1 tabular-nums">
            {formatMoney(totals.pending)}
          </p>
        </div>
      </div>

      {/* Filter */}
      <div className="inline-flex items-center bg-slate-200/70 p-0.5 rounded-md no-print">
        {(['ALL', 'Bekliyor', 'Ödendi', 'Karşılıksız'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
              filter === st
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {st === 'ALL' ? `Tümü (${state.notes.length})` : st}
          </button>
        ))}
      </div>

      {/* Simple table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Mülk</th>
                <th className="px-4 py-3">Kiracı</th>
                <th className="px-4 py-3">Seri No</th>
                <th className="px-4 py-3">Vade Tarihi</th>
                <th className="px-4 py-3 text-right">Tutar</th>
                <th className="px-4 py-3">Not</th>
                <th className="px-4 py-3 text-center">Durum</th>
                <th className="px-4 py-3 text-right no-print">Sil</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    Kayıtlı senet bulunmuyor.
                  </td>
                </tr>
              ) : (
                filtered.map((n) => {
                  const prop = state.properties.find((p) => p.id === n.propertyId);
                  return (
                    <tr key={n.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium">
                        {prop ? (
                          <button
                            type="button"
                            onClick={() => onSelectProperty(prop.id)}
                            className="text-blue-700 hover:underline cursor-pointer"
                          >
                            {prop.name}
                          </button>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-800">{n.tenantName}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{n.serialNo}</td>
                      <td className="px-4 py-3 tabular-nums text-slate-700">
                        {formatDateTR(n.dueDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-medium tabular-nums text-slate-900">
                        {formatMoney(n.amount)}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{n.note || '-'}</td>
                      <td className="px-4 py-3 text-center">
                        <select
                          value={n.status}
                          onChange={(e) => onUpdateStatus(n.id, e.target.value as NoteStatus)}
                          className={`px-2.5 py-0.5 text-xs font-medium rounded-full border-0 cursor-pointer ${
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
                      <td className="px-4 py-3 text-right no-print">
                        <button
                          type="button"
                          onClick={() => onDeleteNote(n.id)}
                          className="p-1 text-slate-400 hover:text-red-700 rounded cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-slate-900">Yeni Senet Ekle</h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Mülk *</label>
                <select
                  value={propId}
                  onChange={(e) => setPropId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  {state.properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} {p.tenantName ? `— ${p.tenantName}` : '(Boş)'}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Seri No *</label>
                  <input
                    type="text"
                    required
                    value={serial}
                    onChange={(e) => setSerial(e.target.value)}
                    placeholder="SN-301"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tutar (TL) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Düzenleme</label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Vade Tarihi</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Not</label>
                <input
                  type="text"
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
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
          </div>
        </div>
      )}
    </div>
  );
};
