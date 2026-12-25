import React, { useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { Cloud, FileText, LogOut, RefreshCw, ShieldAlert } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { downloadTextFile } from '../utils/excelExport';
import { FIREBASE_SETUP_GUIDE_MD } from '../utils/setupGuide';

function mapAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: string }).code) : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-posta veya şifre hatalı.';
    case 'auth/email-already-in-use':
      return 'Bu e-posta adresi zaten kayıtlı. Giriş yapmayı deneyin.';
    case 'auth/weak-password':
      return 'Şifre en az 6 karakter olmalıdır.';
    case 'auth/invalid-email':
      return 'Geçerli bir e-posta adresi girin.';
    case 'auth/operation-not-allowed':
      return 'E-posta/şifre girişi Firebase konsolunda henüz açılmamış. Google ile hemen giriş yapabilir veya Kurulum Rehberi dosyasındaki 2. adımı uygulayarak açabilirsiniz.';
    case 'auth/popup-closed-by-user':
      return 'Giriş penceresi kapatıldı. Tekrar deneyin.';
    case 'auth/unauthorized-domain':
      return 'Bu alan adı Firebase Authorized domains listesinde değil. Kurulum Rehberi dosyasındaki 3. adımı uygulayın.';
    default:
      return 'Giriş yapılamadı. Lütfen tekrar deneyin.';
  }
}

export const LoginScreen: React.FC = () => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await sendEmailVerification(cred.user);
        setInfo('Doğrulama e-postası gönderildi. Gelen kutunuzu onayladıktan sonra devam edin.');
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl shadow-xs p-7 space-y-6">
        <div className="text-center space-y-1.5">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-slate-900 text-white mb-1">
            <Cloud className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">MülkYönet</h1>
          <p className="text-sm text-slate-500">
            Özel kullanım içindir. Yalnızca yönetici tarafından izin verilen e-posta adresleri giriş
            yapabilir.
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleGoogleLogin}
          className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
        >
          <span className="inline-flex items-center justify-center w-4 h-4 text-xs font-bold text-blue-700">
            G
          </span>
          Google ile Giriş Yap
        </button>

        <div className="relative flex items-center">
          <div className="grow border-t border-slate-200" />
          <span className="mx-3 text-xs text-slate-400">veya e-posta ile</span>
          <div className="grow border-t border-slate-200" />
        </div>

        <form onSubmit={handleEmailSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">E-posta</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ornek@eposta.com"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Şifre</label>
            <input
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="En az 6 karakter"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-500"
            />
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2 leading-relaxed">
              {error}
            </p>
          )}
          {info && (
            <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2 leading-relaxed">
              {info}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
          >
            {mode === 'login' ? 'Giriş Yap' : 'Hesap Oluştur'}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError(null);
              setInfo(null);
            }}
            className="text-blue-700 hover:underline font-medium cursor-pointer"
          >
            {mode === 'login' ? 'Yeni hesap oluştur' : 'Zaten hesabım var'}
          </button>
          <button
            type="button"
            onClick={() => downloadTextFile(FIREBASE_SETUP_GUIDE_MD, 'FIREBASE_KURULUM.md')}
            className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            Kurulum Rehberi
          </button>
        </div>
      </div>
    </div>
  );
};

interface VerifyEmailScreenProps {
  user: User;
  onRefresh: () => Promise<void>;
}

export const VerifyEmailScreen: React.FC<VerifyEmailScreenProps> = ({ user, onRefresh }) => {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleResend = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await sendEmailVerification(user);
      setMsg('Doğrulama bağlantısı tekrar gönderildi. Gelen kutunuzu ve spam klasörünü kontrol edin.');
    } catch {
      setMsg('E-posta gönderilemedi. Biraz bekleyip tekrar deneyin.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl shadow-xs p-7 space-y-4 text-center">
        <h1 className="text-lg font-semibold text-slate-900">E-posta Doğrulaması Gerekli</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Verilerinizin güvenliği için <strong>{user.email}</strong> adresine gönderilen doğrulama
          bağlantısına tıklayın.
        </p>
        {msg && (
          <p className="text-xs text-slate-700 bg-slate-100 rounded-md px-3 py-2">{msg}</p>
        )}
        <div className="space-y-2 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onRefresh();
              setBusy(false);
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Doğruladım, Devam Et
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleResend}
            className="w-full px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
          >
            Bağlantıyı Tekrar Gönder
          </button>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Çıkış Yap
          </button>
        </div>
      </div>
    </div>
  );
};

interface UnauthorizedScreenProps {
  email: string;
  onReturn: () => void;
}

export const UnauthorizedScreen: React.FC<UnauthorizedScreenProps> = ({ email, onReturn }) => {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white border border-red-200 rounded-xl shadow-xs p-7 space-y-4 text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-red-50 text-red-700 mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">Yetkisiz Giriş</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          <strong className="text-slate-900 break-all">{email}</strong> adresi bu uygulamaya giriş
          için yetkilendirilmemiş. Erişim izni almak için sistem yöneticisinden e-posta adresinizi
          eklemesini isteyin.
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={onReturn}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Giriş Ekranına Dön
          </button>
        </div>
      </div>
    </div>
  );
};

