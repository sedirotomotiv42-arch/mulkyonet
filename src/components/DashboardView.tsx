import React, { useMemo, useState } from 'react';
import { Plus, Search, ChevronRight, X } from 'lucide-react';
import { AppState, Property, PropertyType } from '../types/domain';
import { computePropertySummary, formatMoney, uid } from '../utils/format';

interface DashboardViewProps {
  state: AppState;
  onSelectProperty: (id: string) => void;
  onAddProperty: (prop: Property) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  onSelectProperty,
  onAddProperty,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'Dolu' | 'Boş'>('ALL');
  const [showAdd, setShowAdd] = useState(false);

  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<PropertyType>('Daire');
  const [newAddress, setNewAddress] = useState('');

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.properties
      .filter((p) => {
        if (filter !== 'ALL' && p.status !== filter) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.tenantName.toLowerCase().includes(q) ||
          p.tenantPhone.toLowerCase().includes(q) ||
          p.address.toLowerCase().includes(q)
        );
      })
      .map((p) => ({ prop: p, summary: computePropertySummary(p, state.notes) }));
  }, [state.properties, state.notes, search, filter]);

  const occupiedCount = state.properties.filter((p) => p.status === 'Dolu').length;
  const vacantCount = state.properties.filter((p) => p.status === 'Boş').length;

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newName.trim();
    if (!cleanName) return;
    const prop: Property = {
      id: uid('M'),
      name: cleanName,
      type: newType,
      address: newAddress.trim(),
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
      fixtures: [],
      expenses: [],
    };
    onAddProperty(prop);
    setNewName('');
    setNewAddress('');
    setNewType('Daire');
    setShowAdd(false);
    onSelectProperty(prop.id);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Kiracı ve Mülk Listesi
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Mülkün üzerine tıklayarak ödeme, senet, demirbaş ve masraf ekranını açın.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Yeni Mülk Ekle
        </button>
      </div>

      {/* Minimal filter & search bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center bg-slate-200/70 p-0.5 rounded-md w-fit">
          {(
            [
              { id: 'ALL', label: `Tümü (${state.properties.length})` },
              { id: 'Dolu', label: `Dolu (${occupiedCount})` },
              { id: 'Boş', label: `Boş (${vacantCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Mülk veya kiracı ara..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-500"
          />
        </div>
      </div>

      {/* Simple clickable tenant/property list */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Mülk</th>
                <th className="px-4 py-3">Kiracı</th>
                <th className="px-4 py-3 hidden md:table-cell">Telefon</th>
                <th className="px-4 py-3 hidden lg:table-cell">Dönem</th>
                <th className="px-4 py-3 text-right">Aylık Kira</th>
                <th className="px-4 py-3 text-right">Kalan Borç</th>
                <th className="px-4 py-3 text-center">Durum</th>
                <th className="px-4 py-3 w-10" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    Kayıt bulunamadı. Sağ üstten <strong>Yeni Mülk Ekle</strong> ile başlayabilirsiniz.
                  </td>
                </tr>
              ) : (
                rows.map(({ prop, summary }) => {
                  const isVacant = prop.status === 'Boş';
                  return (
                    <tr
                      key={prop.id}
                      onClick={() => onSelectProperty(prop.id)}
                      className="hover:bg-slate-50 transition-colors cursor-pointer group"
                    >
                      <td className="px-4 py-3.5 font-semibold text-slate-900 whitespace-nowrap">
                        <div>{prop.name}</div>
                        <div className="text-xs font-normal text-slate-400">{prop.type}</div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-800 whitespace-nowrap">
                        {isVacant ? (
                          <span className="text-slate-400 italic">Kiracı yok</span>
                        ) : (
                          prop.tenantName || '-'
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 hidden md:table-cell whitespace-nowrap tabular-nums">
                        {isVacant ? '-' : prop.tenantPhone || '-'}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 hidden lg:table-cell whitespace-nowrap">
                        {summary.currentPeriodLabel}
                      </td>
                      <td className="px-4 py-3.5 text-right text-slate-800 font-medium whitespace-nowrap tabular-nums">
                        {isVacant ? '-' : formatMoney(prop.monthlyRent)}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums font-medium">
                        {isVacant ? (
                          <span className="text-slate-400">-</span>
                        ) : summary.remainingDebt > 0.01 ? (
                          <span className="text-red-700">{formatMoney(summary.remainingDebt)}</span>
                        ) : (
                          <span className="text-emerald-700">0 TL</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 text-xs font-medium rounded-full ${
                            isVacant
                              ? 'bg-slate-100 text-slate-600'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {prop.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right text-slate-400 group-hover:text-slate-700">
                        <ChevronRight className="w-4 h-4 inline" />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Simple Add Property Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-slate-900">Yeni Mülk Ekle</h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Mülk Adı *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Örn: Daire 004"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tür</label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as PropertyType)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="Daire">Daire</option>
                  <option value="İşyeri">İşyeri</option>
                  <option value="Depo">Depo</option>
                  <option value="Diğer">Diğer</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Adres (isteğe bağlı)
                </label>
                <input
                  type="text"
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  placeholder="İlçe / Mahalle / Adres"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
                >
                  Ekle ve Aç
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
