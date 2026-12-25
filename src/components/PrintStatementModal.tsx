import React from 'react';
import { Printer, X } from 'lucide-react';
import { PromissoryNote, RentPeriodRow } from '../types/domain';
import { computeRowStatus, formatDateTR, formatMoney, todayISO } from '../utils/format';

export interface PrintableStatement {
  title: string;
  subtitle: string;
  tenantName: string;
  tenantPhone: string;
  periodInfo: string;
  payments: RentPeriodRow[];
  notes: PromissoryNote[];
  memo?: string;
}

interface PrintStatementModalProps {
  data: PrintableStatement;
  onClose: () => void;
}

export const PrintStatementModal: React.FC<PrintStatementModalProps> = ({ data, onClose }) => {
  const totalAccrued = data.payments.reduce((s, r) => s + r.amount, 0);
  const totalPaid = data.payments.reduce((s, r) => s + r.paidAmount, 0);
  const totalRem = Math.max(0, totalAccrued - totalPaid);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-start justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
      <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-3xl my-6 print:shadow-none print:border-0 print:my-0 print:max-w-none">
        {/* Toolbar hidden when printing */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 no-print">
          <h2 className="text-base font-semibold text-slate-900">Ödeme Detayı Önizleme</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Yazdır
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable A4 area */}
        <div className="p-8 space-y-6 text-slate-900">
          <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
            <div>
              <h1 className="text-xl font-bold">{data.title}</h1>
              <p className="text-sm text-slate-600 mt-0.5">{data.subtitle}</p>
            </div>
            <div className="text-right text-xs text-slate-500">
              <p>Düzenlenme Tarihi</p>
              <p className="font-semibold text-slate-900 text-sm tabular-nums">
                {formatDateTR(todayISO())}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 text-sm bg-slate-50 p-4 rounded border border-slate-200">
            <div>
              <p className="text-xs text-slate-500">Kiracı</p>
              <p className="font-semibold">{data.tenantName || '-'}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Telefon</p>
              <p className="font-semibold tabular-nums">{data.tenantPhone || '-'}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Dönem</p>
              <p className="font-semibold">{data.periodInfo || '-'}</p>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 mb-2">
              Kira Ödemeleri
            </h3>
            <table className="w-full text-xs border border-slate-300 border-collapse">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-2.5 py-2 text-left">Dönem</th>
                  <th className="border border-slate-300 px-2.5 py-2 text-left">Son Tarih</th>
                  <th className="border border-slate-300 px-2.5 py-2 text-right">Kira Tutarı</th>
                  <th className="border border-slate-300 px-2.5 py-2 text-right">Ödenen</th>
                  <th className="border border-slate-300 px-2.5 py-2 text-right">Kalan</th>
                  <th className="border border-slate-300 px-2.5 py-2 text-left">Yöntem / Tarih</th>
                  <th className="border border-slate-300 px-2.5 py-2 text-center">Durum</th>
                </tr>
              </thead>
              <tbody>
                {data.payments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="border border-slate-300 px-3 py-4 text-center text-slate-500">
                      Ödeme satırı bulunmuyor.
                    </td>
                  </tr>
                ) : (
                  data.payments.map((r) => (
                    <tr key={r.id}>
                      <td className="border border-slate-300 px-2.5 py-1.5">{r.label}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5 tabular-nums">
                        {formatDateTR(r.dueDate)}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right tabular-nums">
                        {formatMoney(r.amount)}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right tabular-nums">
                        {formatMoney(r.paidAmount)}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right tabular-nums">
                        {formatMoney(Math.max(0, r.amount - r.paidAmount))}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5">
                        {r.paymentMethod ? `${r.paymentMethod} (${formatDateTR(r.paymentDate)})` : '-'}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-center">
                        {computeRowStatus(r)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 font-semibold">
                  <td colSpan={2} className="border border-slate-300 px-2.5 py-2 text-right">
                    TOPLAM
                  </td>
                  <td className="border border-slate-300 px-2.5 py-2 text-right tabular-nums">
                    {formatMoney(totalAccrued)}
                  </td>
                  <td className="border border-slate-300 px-2.5 py-2 text-right tabular-nums">
                    {formatMoney(totalPaid)}
                  </td>
                  <td className="border border-slate-300 px-2.5 py-2 text-right tabular-nums">
                    {formatMoney(totalRem)}
                  </td>
                  <td colSpan={2} className="border border-slate-300 px-2.5 py-2" />
                </tr>
              </tfoot>
            </table>
          </div>

          {data.notes.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 mb-2">
                Senet Kayıtları
              </h3>
              <table className="w-full text-xs border border-slate-300 border-collapse">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 px-2.5 py-2 text-left">Seri No</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-left">Vade Tarihi</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-right">Tutar</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-center">Durum</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-left">Not</th>
                  </tr>
                </thead>
                <tbody>
                  {data.notes.map((n) => (
                    <tr key={n.id}>
                      <td className="border border-slate-300 px-2.5 py-1.5">{n.serialNo}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5 tabular-nums">
                        {formatDateTR(n.dueDate)}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right tabular-nums">
                        {formatMoney(n.amount)}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-center">
                        {n.status}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5">{n.note || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {data.memo && (
            <p className="text-xs text-slate-600 border-t border-slate-200 pt-3">
              <strong>Not:</strong> {data.memo}
            </p>
          )}

          <div className="grid grid-cols-2 gap-12 pt-10 text-xs text-slate-600">
            <div className="border-t border-slate-400 pt-2 text-center">Mal Sahibi / Yetkili İmza</div>
            <div className="border-t border-slate-400 pt-2 text-center">Kiracı İmza</div>
          </div>
        </div>
      </div>
    </div>
  );
};
