import React, { useEffect, useState } from 'react';
import { ShieldCheck, Trash2, UserPlus, X } from 'lucide-react';
import {
  ADMIN_EMAIL,
  ALLOWED_NOTE_MAX_LEN,
  isAdminEmail,
  isValidEmail,
  normalizeEmail,
} from '../lib/accessControl';
import {
  AllowedUserRecord,
  addAllowedUserCloud,
  removeAllowedUserCloud,
  subscribeAllowedUsers,
} from '../lib/firestoreStore';

interface AllowedUsersModalProps {
  adminUid: string;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const AllowedUsersModal: React.FC<AllowedUsersModalProps> = ({
  adminUid,
  onClose,
  onToast,
}) => {
  const [users, setUsers] = useState<AllowedUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [emailInput, setEmailInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeAllowedUsers(
      (items) => {
        setUsers(items);
        setLoading(false);
      },
      (err) => {
        console.error(err);
        setError('İzin listesi yüklenemedi. Sayfayı yenileyin.');
        setLoading(false);
      }
    );
    return unsub;
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const email = normalizeEmail(emailInput);
    if (!isValidEmail(email)) {
      setError('Lütfen geçerli bir e-posta adresi girin.');
      return;
    }
    if (isAdminEmail(email)) {
      setError('Yönetici adresi zaten kalıcı olarak yetkilidir.');
      return;
    }
    if (users.some((u) => u.email === email)) {
      setError('Bu e-posta adresi zaten listede bulunuyor.');
      return;
    }
    setBusy(true);
    try {
      await addAllowedUserCloud(adminUid, email, noteInput);
      setEmailInput('');
      setNoteInput('');
      onToast(`${email} giriş listesine eklendi.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'E-posta eklenirken hata oluştu.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (email: string) => {
    setBusy(true);
    setError(null);
    try {
      await removeAllowedUserCloud(email);
      setConfirmEmail(null);
      onToast(`${email} giriş yetkisi kaldırıldı.`);
    } catch {
      setError('Yetki kaldırılırken hata oluştu.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">İzinli Kullanıcılar</h2>
              <p className="text-xs text-slate-500">
                Sadece bu listedeki e-posta adresleri giriş yapabilir.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          <form onSubmit={handleAdd} className="space-y-3 bg-slate-50 border border-slate-200 rounded-lg p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  E-posta Adresi
                </label>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="ornek@gmail.com"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Açıklama (İsteğe bağlı)
                </label>
                <input
                  type="text"
                  maxLength={ALLOWED_NOTE_MAX_LEN}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Örn: Muhasebe, Ortak"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-500"
                />
              </div>
            </div>

            {error && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              E-posta Ekle
            </button>
          </form>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Yetkili Adresler ({users.length + 1})
            </h3>

            <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 overflow-hidden">
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-slate-50/70">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{ADMIN_EMAIL}</p>
                  <p className="text-xs text-slate-500">Yönetici (kalıcı, kaldırılamaz)</p>
                </div>
              </div>

              {loading ? (
                <div className="px-3.5 py-4 text-xs text-slate-500 text-center">
                  Liste yükleniyor…
                </div>
              ) : users.length === 0 ? (
                <div className="px-3.5 py-4 text-xs text-slate-500 text-center">
                  Henüz başka izinli kullanıcı eklenmedi. Şu an sadece yönetici giriş yapabilir.
                </div>
              ) : (
                users.map((u) => (
                  <div
                    key={u.email}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{u.email}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {u.note || 'İzinli kullanıcı'}
                        {u.createdAtMs > 0
                          ? ` · ${new Date(u.createdAtMs).toLocaleDateString('tr-TR')}`
                          : ''}
                      </p>
                    </div>

                    {confirmEmail === u.email ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRemove(u.email)}
                          className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                        >
                          Sil
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmEmail(null)}
                          className="px-2 py-1 text-xs text-slate-600 border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                        >
                          Vazgeç
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmEmail(u.email)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-red-700 border border-red-200 rounded hover:bg-red-50 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Kaldır
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            Bu listede olmayan bir e-posta adresi giriş yapmayı denediğinde sistem{' '}
            <strong className="text-slate-700">Yetkisiz Giriş</strong> uyarısı verir ve veritabanı
            erişimini engeller.
          </p>
        </div>
      </div>
    </div>
  );
};
