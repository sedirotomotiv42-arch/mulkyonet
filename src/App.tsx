import React, { useEffect, useRef, useState } from 'react';
import { User, onAuthStateChanged, signOut } from 'firebase/auth';
import {
  CheckCircle2,
  ChevronDown,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  LogOut,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { AppState, FormerTenant, NoteStatus, PromissoryNote, Property } from './types/domain';
import { createBlankState, createDemoState } from './data/seedData';
import { SIMPLE_VBA_CODE, SIMPLE_VBA_FILENAME } from './data/vbaTemplates';
import { buildSimpleExcelWorkbook, downloadExcelFile, downloadTextFile } from './utils/excelExport';
import { formatDateTR, vacateProperty } from './utils/format';
import { FIREBASE_SETUP_GUIDE_MD } from './utils/setupGuide';
import { auth } from './lib/firebase';
import { isAdminEmail } from './lib/accessControl';
import {
  checkUserAllowed,
  createNoteCloud,
  createPropertyCloud,
  deleteFormerCloud,
  deleteNoteCloud,
  deletePropertyCloud,
  ensureUserProfile,
  importStateToCloud,
  subscribeSelfAllowed,
  subscribeUserState,
  updateNoteStatusCloud,
  updatePropertyCloud,
  vacatePropertyCloud,
} from './lib/firestoreStore';
import { DashboardView } from './components/DashboardView';
import { PropertyDetailView } from './components/PropertyDetailView';
import { NotesView } from './components/NotesView';
import { FormerTenantsView } from './components/FormerTenantsView';
import { PrintStatementModal, PrintableStatement } from './components/PrintStatementModal';
import { LoginScreen, UnauthorizedScreen, VerifyEmailScreen } from './components/LoginScreen';
import { AllowedUsersModal } from './components/AllowedUsersModal';

const LEGACY_LOCAL_KEY = 'mulkyonet_simple_v1';

type ViewKey = 'home' | 'property' | 'notes' | 'former';

function readLegacyLocalState(): AppState | null {
  try {
    const raw = localStorage.getItem(LEGACY_LOCAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppState;
    if (parsed && Array.isArray(parsed.properties) && parsed.properties.length > 0) {
      return {
        properties: parsed.properties,
        notes: Array.isArray(parsed.notes) ? parsed.notes : [],
        formerTenants: Array.isArray(parsed.formerTenants) ? parsed.formerTenants : [],
      };
    }
  } catch {
    // Ignore parse error
  }
  return null;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [accessState, setAccessState] = useState<'idle' | 'checking' | 'allowed' | 'denied'>('idle');
  const [rejectedEmail, setRejectedEmail] = useState<string | null>(null);
  const [usersModalOpen, setUsersModalOpen] = useState(false);
  const [cloudLoaded, setCloudLoaded] = useState(false);

  const [state, setState] = useState<AppState>(() => createBlankState());
  const [view, setView] = useState<ViewKey>('home');
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);
  const [printData, setPrintData] = useState<PrintableStatement | null>(null);
  const [excelMenuOpen, setExcelMenuOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [legacyLocal, setLegacyLocal] = useState<AppState | null>(() => readLegacyLocalState());

  const menuRef = useRef<HTMLDivElement>(null);
  const propSaveTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const latestPropsRef = useRef<Map<string, Property>>(new Map());
  const loadedPartsRef = useRef({ props: false, notes: false, former: false });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setState(createBlankState());
        setCloudLoaded(false);
        setAccessState('idle');
        setUsersModalOpen(false);
        setView('home');
        setSelectedPropertyId(null);
      } else {
        setRejectedEmail(null);
      }
    });
    return unsub;
  }, []);

  // Allowlist gate for verified users (runs BEFORE attaching any data listeners)
  const verifiedUid = user?.emailVerified ? user.uid : null;
  const verifiedEmail = user?.emailVerified ? (user.email ?? '') : '';
  useEffect(() => {
    if (!authReady || !verifiedUid || !user) return;
    let cancelled = false;
    setAccessState('checking');

    void checkUserAllowed(user).then((allowed) => {
      if (cancelled) return;
      if (allowed) {
        setAccessState('allowed');
      } else {
        setAccessState('denied');
        setRejectedEmail(verifiedEmail || 'Bu hesap');
        void signOut(auth);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [authReady, verifiedUid, verifiedEmail, user]);

  // Real-time revocation watcher for non-admin allowed users
  useEffect(() => {
    if (accessState !== 'allowed' || !verifiedEmail || isAdminEmail(verifiedEmail)) return;
    return subscribeSelfAllowed(verifiedEmail, (stillAllowed) => {
      if (!stillAllowed) {
        setAccessState('denied');
        setRejectedEmail(verifiedEmail);
        setCloudLoaded(false);
        setState(createBlankState());
        void signOut(auth);
      }
    });
  }, [accessState, verifiedEmail]);

  // Firestore real-time sync gated strictly on verified + allowlisted user
  const uid = accessState === 'allowed' ? verifiedUid : null;
  useEffect(() => {
    if (!authReady || !uid || !user) return;
    loadedPartsRef.current = { props: false, notes: false, former: false };
    setCloudLoaded(false);

    void ensureUserProfile(user).catch((err) => {
      console.error(err);
    });

    const markLoaded = (part: 'props' | 'notes' | 'former') => {
      loadedPartsRef.current[part] = true;
      if (
        loadedPartsRef.current.props &&
        loadedPartsRef.current.notes &&
        loadedPartsRef.current.former
      ) {
        setCloudLoaded(true);
      }
    };

    const unsub = subscribeUserState(uid, {
      onProperties: (items) => {
        setState((prev) => {
          // Preserve any property currently awaiting a debounced save so typing never flickers
          const merged = items.map((remote) => {
            if (propSaveTimers.current.has(remote.id)) {
              return latestPropsRef.current.get(remote.id) ?? remote;
            }
            return remote;
          });
          return { ...prev, properties: merged };
        });
        markLoaded('props');
      },
      onNotes: (items) => {
        setState((prev) => ({ ...prev, notes: items }));
        markLoaded('notes');
      },
      onFormer: (items) => {
        setState((prev) => ({ ...prev, formerTenants: items }));
        markLoaded('former');
      },
      onError: (err) => {
        console.error(err);
        showToast('Bulut bağlantısında hata oluştu. Sayfayı yenileyin.');
      },
    });

    return () => {
      unsub();
      for (const timer of propSaveTimers.current.values()) {
        clearTimeout(timer);
      }
      propSaveTimers.current.clear();
    };
  }, [authReady, uid, user]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setExcelMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Yükleniyor…
      </div>
    );
  }

  if (rejectedEmail) {
    return (
      <UnauthorizedScreen
        email={rejectedEmail}
        onReturn={() => {
          setRejectedEmail(null);
          setAccessState('idle');
        }}
      />
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  if (!user.emailVerified) {
    return (
      <VerifyEmailScreen
        user={user}
        onRefresh={async () => {
          await user.reload();
          setUser(auth.currentUser);
        }}
      />
    );
  }

  if (accessState !== 'allowed') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Yetki kontrol ediliyor…
      </div>
    );
  }

  const isAdmin = isAdminEmail(user.email);
  const activeUid = user.uid;
  const selectedProperty = selectedPropertyId
    ? state.properties.find((p) => p.id === selectedPropertyId) ?? null
    : null;

  const openProperty = (id: string) => {
    setSelectedPropertyId(id);
    setView('property');
    window.scrollTo({ top: 0 });
  };

  const handleAddProperty = (prop: Property) => {
    setState((prev) => ({ ...prev, properties: [...prev.properties, prop] }));
    void createPropertyCloud(activeUid, prop)
      .then(() => showToast(`${prop.name} buluta kaydedildi.`))
      .catch(() => showToast('Mülk kaydedilirken hata oluştu.'));
  };

  // Debounced per-property cloud save (instant UI typing, minimal Firestore writes)
  const handleUpdateProperty = (updated: Property) => {
    latestPropsRef.current.set(updated.id, updated);
    setState((prev) => ({
      ...prev,
      properties: prev.properties.map((p) => (p.id === updated.id ? updated : p)),
    }));
    const existingTimer = propSaveTimers.current.get(updated.id);
    if (existingTimer) clearTimeout(existingTimer);
    const timer = setTimeout(() => {
      propSaveTimers.current.delete(updated.id);
      const latest = latestPropsRef.current.get(updated.id);
      if (!latest) return;
      void updatePropertyCloud(activeUid, latest).catch(() => {
        showToast('Değişiklik buluta kaydedilemedi.');
      });
    }, 900);
    propSaveTimers.current.set(updated.id, timer);
  };

  const handleDeleteProperty = (id: string) => {
    const pending = propSaveTimers.current.get(id);
    if (pending) {
      clearTimeout(pending);
      propSaveTimers.current.delete(id);
    }
    const noteIds = state.notes.filter((n) => n.propertyId === id).map((n) => n.id);
    setState((prev) => ({
      ...prev,
      properties: prev.properties.filter((p) => p.id !== id),
      notes: prev.notes.filter((n) => n.propertyId !== id),
    }));
    setSelectedPropertyId(null);
    setView('home');
    void deletePropertyCloud(activeUid, id, noteIds)
      .then(() => showToast('Mülk buluttan silindi.'))
      .catch(() => showToast('Mülk silinirken hata oluştu.'));
  };

  const handleAddNote = (note: PromissoryNote) => {
    setState((prev) => ({ ...prev, notes: [...prev.notes, note] }));
    void createNoteCloud(activeUid, note)
      .then(() => showToast(`Senet ${note.serialNo} buluta kaydedildi.`))
      .catch(() => showToast('Senet kaydedilirken hata oluştu.'));
  };

  const handleUpdateNoteStatus = (noteId: string, status: NoteStatus) => {
    setState((prev) => ({
      ...prev,
      notes: prev.notes.map((n) => (n.id === noteId ? { ...n, status } : n)),
    }));
    void updateNoteStatusCloud(activeUid, noteId, status).catch(() => {
      showToast('Senet durumu güncellenemedi.');
    });
  };

  const handleDeleteNote = (noteId: string) => {
    setState((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== noteId) }));
    void deleteNoteCloud(activeUid, noteId).catch(() => {
      showToast('Senet silinemedi.');
    });
  };

  const handleVacate = (propertyId: string, vacatedDate: string, note: string) => {
    const pending = propSaveTimers.current.get(propertyId);
    if (pending) {
      clearTimeout(pending);
      propSaveTimers.current.delete(propertyId);
    }
    const noteIdsToRemove = state.notes
      .filter((n) => n.propertyId === propertyId)
      .map((n) => n.id);
    const nextState = vacateProperty(state, propertyId, vacatedDate, note);
    const resetProp = nextState.properties.find((p) => p.id === propertyId);
    const archived = nextState.formerTenants[0];
    setState(nextState);
    setSelectedPropertyId(null);
    setView('home');
    if (resetProp && archived) {
      void vacatePropertyCloud(activeUid, resetProp, archived, noteIdsToRemove)
        .then(() => showToast('Kiracı Eski Kiracılar sayfasına aktarıldı, mülk Boş oldu.'))
        .catch(() => showToast('Mülk boşaltma işlemi buluta yazılamadı.'));
    }
  };

  const handleImportLegacy = async () => {
    if (!legacyLocal || importing) return;
    setImporting(true);
    try {
      await importStateToCloud(activeUid, legacyLocal);
      localStorage.removeItem(LEGACY_LOCAL_KEY);
      setLegacyLocal(null);
      showToast('Yerel kayıtlarınız buluta aktarıldı.');
    } catch {
      showToast('Aktarım sırasında hata oluştu.');
    } finally {
      setImporting(false);
    }
  };

  const handleLoadDemo = async () => {
    if (importing) return;
    setImporting(true);
    try {
      await importStateToCloud(activeUid, createDemoState());
      showToast('Örnek 5 mülk hesabınıza yüklendi.');
    } catch {
      showToast('Örnek veriler yüklenemedi.');
    } finally {
      setImporting(false);
    }
  };

  const openPrintForProperty = (prop: Property) => {
    setPrintData({
      title: `${prop.name} — Ödeme Detayı`,
      subtitle: `${prop.type}${prop.address ? ` · ${prop.address}` : ''}`,
      tenantName: prop.tenantName,
      tenantPhone: prop.tenantPhone,
      periodInfo:
        prop.leaseStart || prop.leaseEnd
          ? `${formatDateTR(prop.leaseStart)} – ${formatDateTR(prop.leaseEnd)}`
          : '-',
      payments: prop.payments,
      notes: state.notes.filter((n) => n.propertyId === prop.id),
      memo: prop.tenantNote,
    });
  };

  const openPrintForFormer = (f: FormerTenant) => {
    setPrintData({
      title: `${f.propertyName} — Eski Kiracı Ödeme Özeti`,
      subtitle: `Tahliye Tarihi: ${formatDateTR(f.vacatedDate)}`,
      tenantName: f.tenantName,
      tenantPhone: f.tenantPhone,
      periodInfo: `${formatDateTR(f.leaseStart)} – ${formatDateTR(f.vacatedDate)}`,
      payments: f.paymentsSnapshot,
      notes: f.notesSnapshot,
      memo: f.note,
    });
  };

  const handleDownloadDemoExcel = () => {
    const wb = buildSimpleExcelWorkbook(state);
    downloadExcelFile(wb, 'MulkYonet_Bulut_Yedek.xlsx');
    setExcelMenuOpen(false);
    showToast('Güncel bulut verileriniz Excel (.xlsx) olarak yedeklendi.');
  };

  const handleDownloadBlankExcel = () => {
    const wb = buildSimpleExcelWorkbook(createBlankState());
    downloadExcelFile(wb, 'MulkYonet_Bos_Excel.xlsx');
    setExcelMenuOpen(false);
    showToast('Boş basit Excel şablonu indirildi.');
  };

  const handleDownloadVba = () => {
    downloadTextFile(SIMPLE_VBA_CODE, SIMPLE_VBA_FILENAME);
    setExcelMenuOpen(false);
    showToast('BasitMulkTakip.bas indirildi.');
  };

  const handleDownloadGuide = () => {
    downloadTextFile(FIREBASE_SETUP_GUIDE_MD, 'FIREBASE_KURULUM.md');
    setExcelMenuOpen(false);
    showToast('Firebase kurulum rehberi indirildi.');
  };

  const navItems: { id: Exclude<ViewKey, 'property'>; label: string; badge?: number }[] = [
    { id: 'home', label: 'Ana Sayfa' },
    {
      id: 'notes',
      label: 'Senet Takip',
      badge: state.notes.filter((n) => n.status === 'Bekliyor').length,
    },
    { id: 'former', label: 'Eski Kiracılar', badge: state.formerTenants.length },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <button
              type="button"
              onClick={() => setView('home')}
              className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap cursor-pointer"
            >
              MülkYönet
            </button>

            <nav className="flex items-center gap-1 overflow-x-auto">
              {navItems.map((item) => {
                const active = view === item.id || (view === 'property' && item.id === 'home');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setView(item.id)}
                    className={`px-3 py-1.5 text-sm font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span
                        className={`ml-1.5 text-xs tabular-nums ${
                          active ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setUsersModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4 text-slate-700" />
                <span className="hidden sm:inline">Kullanıcılar</span>
              </button>
            )}

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setExcelMenuOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Excel İndir
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>
              {excelMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-64 bg-white border border-slate-200 rounded-lg shadow-lg py-1.5 z-40">
                  <button
                    type="button"
                    onClick={handleDownloadDemoExcel}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 flex items-start gap-2.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-slate-900">Excel Yedeği İndir (.xlsx)</p>
                      <p className="text-xs text-slate-500">Güncel bulut kayıtlarınız</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadBlankExcel}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 flex items-start gap-2.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-slate-900">Boş Excel Şablonu (.xlsx)</p>
                      <p className="text-xs text-slate-500">Sıfırdan elle doldurmak için</p>
                    </div>
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={handleDownloadVba}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 flex items-start gap-2.5 cursor-pointer"
                  >
                    <FileCode2 className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-slate-900">Basit Buton Makrosu (.bas)</p>
                      <p className="text-xs text-slate-500">Excel için isteğe bağlı butonlar</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadGuide}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 flex items-start gap-2.5 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-slate-600 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-slate-900">Kurulum Rehberi (.md)</p>
                      <p className="text-xs text-slate-500">Adım adım Firebase & yayınlama</p>
                    </div>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              title={`${user.email ?? 'Hesap'} — Çıkış Yap`}
              onClick={() => signOut(auth)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-sm text-slate-600 border border-slate-200 rounded-md hover:bg-slate-100 hover:text-slate-900 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Çıkış</span>
            </button>
          </div>
        </div>
      </header>

      <main className={`max-w-6xl mx-auto px-4 sm:px-6 py-6 ${printData ? 'no-print' : ''}`}>
        {toast && (
          <div className="mb-4 px-4 py-2.5 rounded-md bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center gap-2 no-print">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {toast}
          </div>
        )}

        {/* First-time empty cloud helper: migrate existing localStorage data OR load optional demo */}
        {cloudLoaded && view === 'home' && state.properties.length === 0 && (
          <div className="mb-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Bulut hesabınız hazır
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {legacyLocal
                  ? `Bu tarayıcıda ${legacyLocal.properties.length} yerel mülk bulundu. Tek tıkla buluta taşıyabilirsiniz.`
                  : 'Yeni mülk ekleyerek başlayabilir veya denemek için örnek 5 mülkü yükleyebilirsiniz.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {legacyLocal && (
                <button
                  type="button"
                  disabled={importing}
                  onClick={handleImportLegacy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Yerel Verileri Buluta Aktar
                </button>
              )}
              <button
                type="button"
                disabled={importing}
                onClick={handleLoadDemo}
                className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                Örnek Verileri Yükle
              </button>
            </div>
          </div>
        )}

        {!cloudLoaded ? (
          <div className="py-16 text-center text-sm text-slate-500">
            Bulut kayıtlarınız yükleniyor…
          </div>
        ) : (
          <>
            {view === 'home' && (
              <DashboardView
                state={state}
                onSelectProperty={openProperty}
                onAddProperty={handleAddProperty}
              />
            )}

            {view === 'property' && selectedProperty && (
              <PropertyDetailView
                property={selectedProperty}
                notes={state.notes}
                onBack={() => setView('home')}
                onUpdateProperty={handleUpdateProperty}
                onAddNote={handleAddNote}
                onUpdateNoteStatus={handleUpdateNoteStatus}
                onDeleteNote={handleDeleteNote}
                onVacateProperty={(date, note) => handleVacate(selectedProperty.id, date, note)}
                onPrint={() => openPrintForProperty(selectedProperty)}
                onDeleteProperty={() => handleDeleteProperty(selectedProperty.id)}
              />
            )}

            {view === 'notes' && (
              <NotesView
                state={state}
                onSelectProperty={openProperty}
                onAddNote={handleAddNote}
                onUpdateStatus={handleUpdateNoteStatus}
                onDeleteNote={handleDeleteNote}
              />
            )}

            {view === 'former' && (
              <FormerTenantsView
                formerTenants={state.formerTenants}
                onPrintFormer={openPrintForFormer}
                onDeleteFormer={(id) => {
                  setState((prev) => ({
                    ...prev,
                    formerTenants: prev.formerTenants.filter((f) => f.id !== id),
                  }));
                  void deleteFormerCloud(activeUid, id).catch(() => {
                    showToast('Kayıt silinemedi.');
                  });
                }}
              />
            )}
          </>
        )}
      </main>

      {printData && (
        <PrintStatementModal data={printData} onClose={() => setPrintData(null)} />
      )}

      {isAdmin && usersModalOpen && (
        <AllowedUsersModal
          adminUid={activeUid}
          onClose={() => setUsersModalOpen(false)}
          onToast={showToast}
        />
      )}
    </div>
  );
}
