import React, { useState } from 'react';
import {
  Cloud,
  LogIn,
  LogOut,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { PWAInstallButton } from './PWAInstallModal';

interface SyncAccountModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  isAdmin: boolean;
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncMessage: string | null;
  theme: 'light' | 'dark';
  displayName: string;
  onToggleTheme: () => void;
  onUpdateDisplayName: (name: string) => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSyncNow: () => Promise<void>;
}

export const SyncAccountModal: React.FC<SyncAccountModalProps> = ({
  open,
  onClose,
  user,
  isAdmin,
  isOnline,
  isSyncing,
  lastSyncMessage,
  theme,
  displayName,
  onToggleTheme,
  onUpdateDisplayName,
  onSignIn,
  onSignOut,
  onSyncNow,
}) => {
  const [nameInput, setNameInput] = useState(displayName);
  const [authError, setAuthError] = useState<string | null>(null);

  if (!open) return null;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    onUpdateDisplayName(trimmed.slice(0, 80));
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await onSignIn();
    } catch {
      setAuthError('تعذر تسجيل الدخول الآن. تأكد من الاتصال بالإنترنت وحاول مرة أخرى.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2
            id="account-modal-title"
            className="text-lg font-bold text-[#1c241e] dark:text-[#ece8df]"
          >
            الحساب والمزامنة والإعدادات
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الإعدادات"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#556157] hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Display Name */}
        <form onSubmit={handleSaveName} className="space-y-2">
          <label
            htmlFor="user-display-name"
            className="block text-xs font-medium text-[#556157] dark:text-[#a6b5ac]"
          >
            الاسم الظاهر في لوحة الانتظام
          </label>
          <div className="flex gap-2">
            <input
              id="user-display-name"
              type="text"
              maxLength={80}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="flex-1 min-h-[44px] rounded-xl bg-[#f7f4ed] dark:bg-[#0f1714] border border-[#e0d8c8] dark:border-[#25352e] px-3 text-sm text-[#1c241e] dark:text-[#ece8df] focus:outline-none focus:ring-2 focus:ring-[#1b4332]"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-xl bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] text-xs font-medium hover:bg-[#143326] whitespace-nowrap"
            >
              حفظ الاسم
            </button>
          </div>
        </form>

        {/* Cloud Sync / Firebase Auth */}
        <div className="rounded-2xl bg-[#f7f4ed] dark:bg-[#0f1714] border border-[#e6dfd1] dark:border-[#25352e] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Cloud className="w-5 h-5 text-[#1b4332] dark:text-[#52b788]" />
              <div>
                <p className="text-sm font-bold text-[#1c241e] dark:text-[#ece8df]">
                  المزامنة السحابية (Firebase)
                </p>
                <p className="text-xs text-[#556157] dark:text-[#a6b5ac]">
                  {user
                    ? `متصل بحساب: ${user.email || user.displayName}`
                    : 'يعمل التطبيق محليًا بدون إنترنت، ويمكنك تسجيل الدخول لحفظ تقدمك سحابيًا.'}
                </p>
              </div>
            </div>
          </div>

          {authError && (
            <p className="text-xs text-red-700 dark:text-red-400">{authError}</p>
          )}
          {lastSyncMessage && (
            <p className="text-xs text-[#1b4332] dark:text-[#52b788]">
              {lastSyncMessage}
            </p>
          )}

          {user ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void onSyncNow()}
                disabled={!isOnline || isSyncing}
                className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] px-4 py-2 text-xs sm:text-sm font-medium disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'جاري المزامنة...' : 'مزامنة الآن'}</span>
              </button>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#d6cdbc] dark:border-[#2c4037] px-4 py-2 text-xs sm:text-sm font-medium text-[#1c241e] dark:text-[#ece8df]"
              >
                <LogOut className="w-4 h-4" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={!isOnline}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] px-4 py-2.5 text-sm font-medium disabled:opacity-50"
            >
              <LogIn className="w-4 h-4" />
              <span>تسجيل الدخول بحساب Google للمزامنة</span>
            </button>
          )}
        </div>

        {/* Appearance & PWA */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#d6cdbc] dark:border-[#2c4037] px-4 py-2.5 text-sm font-medium text-[#1c241e] dark:text-[#ece8df] hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25]"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-[#d4af37]" />
                <span>الوضع النهاري الهادئ</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-[#1b4332]" />
                <span>وضع القراءة الليلي</span>
              </>
            )}
          </button>

          <PWAInstallButton />
        </div>

        {/* Admin Dashboard Link */}
        <div className="pt-3 border-t border-[#efe9dc] dark:border-[#223029] flex items-center justify-between gap-3">
          <span className="text-xs text-[#556157] dark:text-[#a6b5ac]">
            {isAdmin ? 'حسابك يملك صلاحيات المشرف' : 'لوحة ترتيب أعلى 10 متسابقين (للمشرف)'}
          </span>
          <a
            href="./admin.html"
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#1b4332] dark:text-[#52b788] hover:underline"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>لوحة الأدمن</span>
          </a>
        </div>
      </div>
    </div>
  );
};
