import React from 'react';
import { Printer, Trash2 } from 'lucide-react';
import { FormerTenant } from '../types/domain';
import { formatDateTR, formatMoney } from '../utils/format';

interface FormerTenantsViewProps {
  formerTenants: FormerTenant[];
  onPrintFormer: (item: FormerTenant) => void;
  onDeleteFormer: (id: string) => void;
}

export const FormerTenantsView: React.FC<FormerTenantsViewProps> = ({
  formerTenants,
  onPrintFormer,
  onDeleteFormer,
}) => {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Eski Kiracılar</h1>
        <p className="text-sm text-slate-500 mt-1">
          &ldquo;Mülkü Boşalt&rdquo; işlemi yapılan kiracılar ve ödeme özetleri burada saklanır.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Mülk</th>
                <th className="px-4 py-3">Eski Kiracı</th>
                <th className="px-4 py-3 hidden md:table-cell">Telefon</th>
                <th className="px-4 py-3">Giriş</th>
                <th className="px-4 py-3">Çıkış</th>
                <th className="px-4 py-3 text-right">Ödenen</th>
                <th className="px-4 py-3 text-right">Kalan</th>
                <th className="px-4 py-3 hidden lg:table-cell">Not</th>
                <th className="px-4 py-3 text-right no-print">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {formerTenants.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-500">
                    Henüz eski kiracı kaydı yok.
                  </td>
                </tr>
              ) : (
                formerTenants.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {f.propertyName}
                    </td>
                    <td className="px-4 py-3 text-slate-800 whitespace-nowrap">{f.tenantName}</td>
                    <td className="px-4 py-3 text-slate-600 hidden md:table-cell whitespace-nowrap tabular-nums">
                      {f.tenantPhone || '-'}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap tabular-nums">
                      {formatDateTR(f.leaseStart)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap tabular-nums">
                      {formatDateTR(f.vacatedDate)}
                    </td>
                    <td className="px-4 py-3 text-right text-emerald-700 font-medium whitespace-nowrap tabular-nums">
                      {formatMoney(f.totalPaid)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium whitespace-nowrap tabular-nums">
                      <span className={f.remainingDebt > 0.01 ? 'text-red-700' : 'text-slate-500'}>
                        {formatMoney(f.remainingDebt)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 hidden lg:table-cell">{f.note || '-'}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap no-print">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onPrintFormer(f)}
                          title="Ödeme detayını yazdır"
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Yazdır
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`${f.tenantName} kaydını silmek istiyor musunuz?`)) {
                              onDeleteFormer(f.id);
                            }
                          }}
                          title="Sil"
                          className="p-1 text-slate-400 hover:text-red-700 rounded cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
