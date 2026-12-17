import React, { useEffect, useState } from 'react';
import {
  Check,
  Cloud,
  LogOut,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatFirebaseAuthError } from '../firebase';
import { isValidContactEmail } from '../utils/muslimLogic';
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
  contactEmail: string;
  onToggleTheme: () => void;
  onSaveProfile: (name: string, contactEmail: string) => void;
  onEnableAnonymousSync: () => Promise<void>;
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
  contactEmail,
  onToggleTheme,
  onSaveProfile,
  onEnableAnonymousSync,
  onSignOut,
  onSyncNow,
}) => {
  const [nameInput, setNameInput] = useState(displayName);
  const [emailInput, setEmailInput] = useState(contactEmail);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [enablingSync, setEnablingSync] = useState(false);
  const wasOpenRef = React.useRef(false);
  const savedTimerRef = React.useRef<number | null>(null);

  useEffect(() => {
    setNameInput(displayName);
  }, [displayName]);

  useEffect(() => {
    setEmailInput(contactEmail);
  }, [contactEmail]);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setNameInput(displayName);
      setEmailInput(contactEmail);
      setSyncError(null);
      setProfileError(null);
      setProfileSaved(false);
    }
    wasOpenRef.current = open;
  }, [open, displayName, contactEmail]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) {
        window.clearTimeout(savedTimerRef.current);
      }
    };
  }, []);

  if (!open) return null;

  const isAnonymousUser = Boolean(user?.isAnonymous);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = nameInput.trim();
    if (!trimmedName) {
      setProfileError('يرجى إدخال الاسم.');
      return;
    }
    const trimmedEmail = emailInput.trim();
    if (!isValidContactEmail(trimmedEmail)) {
      setProfileError('صيغة البريد الإلكتروني غير صحيحة.');
      return;
    }
    setProfileError(null);
    const normalizedEmail = trimmedEmail.toLowerCase();
    setNameInput(trimmedName.slice(0, 80));
    setEmailInput(normalizedEmail);
    onSaveProfile(trimmedName.slice(0, 80), normalizedEmail);
    setProfileSaved(true);
    if (savedTimerRef.current) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => setProfileSaved(false), 2000);
  };

  const handleEnableSync = async () => {
    setSyncError(null);
    setEnablingSync(true);
    try {
      await onEnableAnonymousSync();
    } catch (err) {
      setSyncError(formatFirebaseAuthError(err));
    } finally {
      setEnablingSync(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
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

        {/* Display Name & Optional Contact-Only Email */}
        <form onSubmit={handleSaveProfile} noValidate className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="user-display-name"
                className="block text-xs font-medium text-[#556157] dark:text-[#a6b5ac]"
              >
                الاسم الظاهر
              </label>
              <input
                id="user-display-name"
                type="text"
                maxLength={80}
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  if (profileError) setProfileError(null);
                }}
                placeholder="مثال: أحمد علي"
                className="w-full min-h-[44px] rounded-xl bg-[#f7f4ed] dark:bg-[#0f1714] border border-[#e0d8c8] dark:border-[#25352e] px-3 text-sm text-[#1c241e] dark:text-[#ece8df] focus:outline-none focus:ring-2 focus:ring-[#1b4332]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="user-contact-email"
                className="block text-xs font-medium text-[#556157] dark:text-[#a6b5ac]"
              >
                إيميل للتواصل فقط{' '}
                <span className="text-[11px] font-normal text-[#78847a] dark:text-[#8fa096]">
                  (اختياري)
                </span>
              </label>
              <input
                id="user-contact-email"
                type="email"
                autoComplete="email"
                dir="ltr"
                maxLength={120}
                value={emailInput}
                onChange={(e) => {
                  setEmailInput(e.target.value);
                  if (profileError) setProfileError(null);
                }}
                placeholder="name@example.com"
                className="w-full min-h-[44px] rounded-xl bg-[#f7f4ed] dark:bg-[#0f1714] border border-[#e0d8c8] dark:border-[#25352e] px-3 text-sm text-[#1c241e] dark:text-[#ece8df] focus:outline-none focus:ring-2 focus:ring-[#1b4332]"
              />
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-[#647066] dark:text-[#93a499]">
            البريد الإلكتروني اختياري ويُستخدم للتواصل فقط (مثل تنسيق الهدايا)، ولا يُستخدم لتسجيل
            الدخول أو إنشاء حساب.
          </p>

          {profileError && (
            <p
              role="alert"
              data-testid="profile-save-error"
              className="rounded-xl bg-[#f9e7e7] dark:bg-[#381d1d] px-3 py-2 text-xs font-medium text-[#9e2a2b] dark:text-[#f28482]"
            >
              {profileError}
            </p>
          )}

          <button
            type="submit"
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] text-xs sm:text-sm font-medium hover:bg-[#143326]"
          >
            {profileSaved ? (
              <>
                <Check className="w-4 h-4" />
                <span>تم الحفظ</span>
              </>
            ) : (
              <span>حفظ البيانات</span>
            )}
          </button>
        </form>

        {/* Cloud Sync / Anonymous Auth */}
        <div className="rounded-2xl bg-[#f7f4ed] dark:bg-[#0f1714] border border-[#e6dfd1] dark:border-[#25352e] p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <Cloud className="w-5 h-5 text-[#1b4332] dark:text-[#52b788] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-[#1c241e] dark:text-[#ece8df]">
                المزامنة السحابية التلقائية
              </p>
              <p className="text-xs text-[#556157] dark:text-[#a6b5ac] leading-relaxed">
                {user
                  ? isAnonymousUser
                    ? 'متصل بجلسة مجهولة آمنة لحفظ نقاطك تلقائيًا في السحابة بدون إنشاء حساب.'
                    : `متصل بحساب: ${user.email || displayName}`
                  : 'يعمل التطبيق محليًا بدون إنترنت، ويمكنك تفعيل المزامنة السحابية التلقائية لحفظ نقاطك.'}
              </p>
            </div>
          </div>

          {syncError && (
            <p role="alert" className="text-xs text-red-700 dark:text-red-400">
              {syncError}
            </p>
          )}
          {lastSyncMessage && (
            <p className="text-xs text-[#1b4332] dark:text-[#52b788]">{lastSyncMessage}</p>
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
              {!isAnonymousUser && !isAdmin && (
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#d6cdbc] dark:border-[#2c4037] px-4 py-2 text-xs sm:text-sm font-medium text-[#1c241e] dark:text-[#ece8df]"
                >
                  <LogOut className="w-4 h-4" />
                  <span>تسجيل الخروج</span>
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void handleEnableSync()}
              disabled={!isOnline || enablingSync}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] px-4 py-2.5 text-sm font-medium disabled:opacity-50"
            >
              <Cloud className="w-4 h-4" />
              <span>{enablingSync ? 'جاري التفعيل...' : 'تفعيل المزامنة السحابية'}</span>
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

        {/* Active Admin Controls (hidden completely from regular users) */}
        {isAdmin && (
          <div className="pt-4 border-t border-[#efe9dc] dark:border-[#223029]">
            <div className="rounded-2xl bg-[#eef6f1] dark:bg-[#172b21] border border-[#b7dcc6] dark:border-[#2a543f] p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#1b4332] dark:text-[#52b788] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-[#1b4332] dark:text-[#8de0b6]">
                    وضع الأدمن مفعّل
                  </p>
                  <p className="text-xs text-[#424d44] dark:text-[#b4c2b9]">
                    {user?.email} · جميع المراحل مفتوحة للمعاينة والتنقل بدون قيود.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href="./admin.html"
                  className="min-h-[42px] flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] px-4 py-2 text-xs font-semibold hover:bg-[#143326]"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>فتح لوحة الأدمن</span>
                </a>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#b7dcc6] dark:border-[#2a543f] px-3.5 py-2 text-xs font-medium text-[#1b4332] dark:text-[#8de0b6] hover:bg-[#e1efe6] dark:hover:bg-[#1d382b]"
                >
                  <LogOut className="w-4 h-4" />
                  <span>خروج الأدمن</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
