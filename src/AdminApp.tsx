import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowRight,
  Award,
  Download,
  Flame,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  auth,
  checkIsAdminUser,
  fetchTopUsersByCategory,
  fetchWinnerContactEmail,
  formatFirebaseAuthError,
  logOut,
  signInAdminWithEmail,
} from './firebase';
import {
  sortTopTenByCategory,
  type LeaderboardCategory,
  type LeaderboardEntry,
  type StageId,
} from './utils/muslimLogic';
import { ErrorBoundary } from './components/ErrorBoundary';
import { markAdminExited } from './utils/storageSync';

const STAGE_LABELS: Record<StageId, string> = {
  rajab: 'رجب (الغرس)',
  shaban: 'شعبان (السقيا)',
  ramadan: 'رمضان (الحصاد)',
};

const PERIOD_TABS: { id: LeaderboardCategory; label: string }[] = [
  { id: 'rajab_shaban', label: 'رجب + شعبان' },
  { id: 'ramadan', label: 'رمضان' },
  { id: 'total', label: 'الإجمالي' },
];

const SECONDARY_SORTS: { id: LeaderboardCategory; label: string }[] = [
  { id: 'wird', label: 'الورد اليومي' },
  { id: 'hadith', label: 'الأحاديث' },
  { id: 'stories', label: 'قصص الأنبياء' },
  { id: 'streak', label: 'أطول انتظام' },
];

function csvCell(value: string | number): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function AdminApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [category, setCategory] = useState<LeaderboardCategory>('total');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [revealedEmails, setRevealedEmails] = useState<Record<string, string>>({});

  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser && !nextUser.isAnonymous) {
        const adminOk = await checkIsAdminUser(nextUser);
        setIsAdmin(adminOk);
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadLeaderboard = useCallback(
    async (selectedCategory: LeaderboardCategory) => {
      if (!authReady || !user || !isAdmin) return;
      setLoading(true);
      setErrorMsg(null);
      try {
        const rows = await fetchTopUsersByCategory(selectedCategory);
        setEntries(sortTopTenByCategory(rows, selectedCategory));
      } catch {
        setErrorMsg(
          'تعذر تحميل قائمة الترتيب من Firestore. تأكد من نشر قواعد الأمان (firestore.rules) وإدراج بريد الأدمن واتصال الشبكة.'
        );
      } finally {
        setLoading(false);
      }
    },
    [authReady, user, isAdmin]
  );

  useEffect(() => {
    void loadLeaderboard(category);
  }, [category, loadLeaderboard]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = emailInput.trim();
    if (!trimmedEmail) {
      setLoginError('يرجى إدخال البريد الإلكتروني.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setLoginError('صيغة البريد الإلكتروني غير صحيحة.');
      return;
    }
    if (!passwordInput) {
      setLoginError('يرجى إدخال كلمة المرور.');
      return;
    }

    setLoginError(null);
    setLoginBusy(true);
    try {
      await signInAdminWithEmail(trimmedEmail, passwordInput);
      setPasswordInput('');
    } catch (err) {
      setLoginError(formatFirebaseAuthError(err));
    } finally {
      setLoginBusy(false);
    }
  };

  const handleReturnToApp = () => {
    window.location.assign('./');
  };

  const handleExitAdminAccount = async () => {
    if (isExiting) return;
    setIsExiting(true);
    try {
      markAdminExited();
      await logOut();
    } catch {
      // Proceed to main app even if sign-out encounters a transient error
    } finally {
      window.location.replace('./');
    }
  };

  const handleRevealEmail = async (uid: string) => {
    if (revealedEmails[uid]) return;
    try {
      const email = await fetchWinnerContactEmail(uid);
      setRevealedEmails((prev) => ({
        ...prev,
        [uid]: email || 'غير متوفر',
      }));
    } catch {
      setRevealedEmails((prev) => ({
        ...prev,
        [uid]: 'تعذر الجلب',
      }));
    }
  };

  const handleExportCsv = () => {
    const header = [
      'الترتيب',
      'الاسم',
      'نقاط_رجب_وشعبان',
      'نقاط_رمضان',
      'نقاط_الورد',
      'نقاط_الأحاديث',
      'نقاط_القصص',
      'نقاط_الأذكار_والتسبيح',
      'الإجمالي',
      'الانتظام_أيام',
      'المرحلة',
      'البريد',
    ];
    const rows = entries.map((e, idx) => [
      csvCell(idx + 1),
      csvCell(e.displayName || ''),
      csvCell(e.rajabShabanPoints ?? 0),
      csvCell(e.ramadanPoints ?? 0),
      csvCell(e.wirdPoints),
      csvCell(e.hadithPoints),
      csvCell(e.storiesPoints),
      csvCell((e.adhkarPoints ?? 0) + (e.tasbihPoints ?? 0)),
      csvCell(e.totalPoints),
      csvCell(e.streak),
      csvCell(STAGE_LABELS[e.stage]),
      csvCell(revealedEmails[e.uid] || ''),
    ]);
    const csv = '\uFEFF' + [header.map(csvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `muslim-top10-${category}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const needsAdminLogin = !user || user.isAnonymous;
  const isSecondaryCategory = SECONDARY_SORTS.some((s) => s.id === category);

  const activeColClass = (col: LeaderboardCategory) =>
    category === col
      ? 'bg-[#eef6f1] dark:bg-[#192f24] text-[#1b4332] dark:text-[#6fd1a2] font-bold'
      : '';

  return (
    <ErrorBoundary>
      <div
        dir="rtl"
        className="min-h-screen bg-[#f7f4ed] dark:bg-[#0f1714] text-[#1c241e] dark:text-[#ece8df] flex flex-col"
      >
        {/* Top Bar: 3 clean zones */}
        <header className="sticky top-0 z-30 bg-[#f7f4ed]/90 dark:bg-[#0f1714]/90 backdrop-blur-md border-b border-[#e6dfd1] dark:border-[#223029]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 md:gap-8">
            <a
              href="./admin.html"
              className="text-xl font-bold font-quran text-[#1b4332] dark:text-[#52b788] whitespace-nowrap shrink-0"
            >
              مُسلِم · لوحة الأدمن
            </a>

            <div className="flex items-center gap-2 shrink-0">
              <a
                href="./"
                onClick={(e) => {
                  e.preventDefault();
                  handleReturnToApp();
                }}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[#d6cdbc] dark:border-[#2c4037] px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium text-[#1c241e] dark:text-[#ece8df] hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25] whitespace-nowrap"
              >
                <ArrowRight className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">العودة للتطبيق</span>
                <span className="sm:hidden">التطبيق</span>
              </a>
              {!needsAdminLogin && (
                <button
                  type="button"
                  onClick={() => void handleExitAdminAccount()}
                  disabled={isExiting}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium hover:bg-[#143326] disabled:opacity-60 whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>{isExiting ? 'جاري الخروج...' : 'خروج الأدمن'}</span>
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
          <section className="rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#7b6024] dark:text-[#d4af37]">
                توزيع الهدايا · وصول مقصور على الأدمن
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#1c241e] dark:text-[#ece8df] text-balance">
                أعلى 10 منتظمين حسب الفترة والفئة
              </h1>
              <p className="text-sm text-[#556157] dark:text-[#a6b5ac] text-balance">
                استعرض ترتيب أعلى 10 مستخدمين لفترة رجب + شعبان، أو رمضان، أو الإجمالي الكلي، مع
                إمكانية تصدير القائمة كملف CSV.
              </p>
            </div>

            {isAdmin && (
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => void loadLeaderboard(category)}
                  disabled={loading}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#d6cdbc] dark:border-[#2c4037] px-4 py-2 text-xs sm:text-sm font-medium hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25]"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  <span>تحديث</span>
                </button>
                {entries.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] px-4 py-2 text-xs sm:text-sm font-medium hover:bg-[#143326]"
                  >
                    <Download className="w-4 h-4" />
                    <span>تصدير CSV</span>
                  </button>
                )}
              </div>
            )}
          </section>

          {isExiting ? (
            <div className="rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-10 text-center text-sm text-[#556157] dark:text-[#a6b5ac]">
              جاري الخروج من وضع الأدمن والعودة إلى التطبيق...
            </div>
          ) : !authReady ? (
            <div className="rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-10 text-center text-sm text-[#556157] dark:text-[#a6b5ac]">
              جاري التحقق من الجلسة...
            </div>
          ) : needsAdminLogin ? (
            <div className="rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-6 sm:p-8 space-y-5 max-w-md mx-auto">
              <div className="text-center space-y-2">
                <div className="mx-auto h-12 w-12 rounded-2xl bg-[#efe9dc] dark:bg-[#223029] flex items-center justify-center text-[#1b4332] dark:text-[#52b788]">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <h2 className="text-xl font-bold">تسجيل دخول الأدمن</h2>
                <p className="text-xs sm:text-sm text-[#556157] dark:text-[#a6b5ac] leading-relaxed">
                  أدخل البريد الإلكتروني وكلمة المرور لحساب الأدمن المسجّل في لوحة المصادقة
                </p>
              </div>

              <form onSubmit={handleAdminLogin} noValidate className="space-y-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-email"
                    className="block text-xs font-semibold text-[#424d44] dark:text-[#a6b5ac]"
                  >
                    البريد الإلكتروني
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    autoComplete="email"
                    dir="ltr"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="admin@example.com"
                    className="w-full min-h-[44px] rounded-xl bg-[#f7f4ed] dark:bg-[#0f1714] border border-[#e0d8c8] dark:border-[#25352e] px-3.5 text-sm text-[#1c241e] dark:text-[#ece8df] focus:outline-none focus:ring-2 focus:ring-[#1b4332]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-semibold text-[#424d44] dark:text-[#a6b5ac]"
                  >
                    كلمة المرور
                  </label>
                  <input
                    id="admin-password"
                    type="password"
                    autoComplete="current-password"
                    dir="ltr"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[44px] rounded-xl bg-[#f7f4ed] dark:bg-[#0f1714] border border-[#e0d8c8] dark:border-[#25352e] px-3.5 text-sm text-[#1c241e] dark:text-[#ece8df] focus:outline-none focus:ring-2 focus:ring-[#1b4332]"
                  />
                </div>

                {loginError && (
                  <p
                    role="alert"
                    data-testid="admin-login-error"
                    className="rounded-xl bg-[#f9e7e7] dark:bg-[#381d1d] px-3 py-2 text-xs font-medium text-[#9e2a2b] dark:text-[#f28482]"
                  >
                    {loginError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loginBusy}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] px-6 py-2.5 text-sm font-semibold hover:bg-[#143326] disabled:opacity-50"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{loginBusy ? 'جاري التحقق...' : 'دخول الأدمن'}</span>
                </button>
              </form>

              <div className="pt-2 border-t border-[#efe9dc] dark:border-[#223029] text-center">
                <a
                  href="./"
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium text-[#556157] dark:text-[#a6b5ac] hover:text-[#1b4332] dark:hover:text-[#52b788]"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>العودة إلى واجهة الموقع الرئيسية</span>
                </a>
              </div>
            </div>
          ) : !isAdmin ? (
            <div className="rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-8 text-center space-y-4 max-w-lg mx-auto">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-[#f9e7e7] dark:bg-[#381d1d] flex items-center justify-center text-[#9e2a2b] dark:text-[#f28482]">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold">الوصول مقتصر على الأدمن فقط</h2>
              <p className="text-sm text-[#556157] dark:text-[#a6b5ac] leading-relaxed">
                الحساب الحالي ({user.email}) غير مدرج ضمن صلاحيات الأدمن المصرّح لها بقراءة الترتيب
                العام للمستخدمين.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void logOut()}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#d6cdbc] dark:border-[#2c4037] px-5 py-2.5 text-sm font-medium hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25]"
                >
                  <LogOut className="w-4 h-4" />
                  <span>تبديل الحساب</span>
                </button>
                <a
                  href="./"
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1b4332] text-white px-5 py-2.5 text-sm font-medium"
                >
                  العودة إلى التطبيق
                </a>
              </div>
            </div>
          ) : (
            <>
              {/* Prominent 3-Period Selector + Secondary Category Sort */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div
                  role="group"
                  aria-label="اختيار فترة الترتيب"
                  className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-[#ece6d9] dark:bg-[#16211c] border border-[#e0d8c8] dark:border-[#25352e]"
                >
                  {PERIOD_TABS.map((tab) => {
                    const active = tab.id === category;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCategory(tab.id)}
                        aria-pressed={active}
                        className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] shadow-sm'
                            : 'text-[#424d44] dark:text-[#a6b5ac] hover:bg-[#e3dccb]/60 dark:hover:bg-[#1d2c25]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <label
                    htmlFor="admin-secondary-sort"
                    className="text-xs font-medium text-[#556157] dark:text-[#a6b5ac] whitespace-nowrap"
                  >
                    أو ترتيب حسب:
                  </label>
                  <select
                    id="admin-secondary-sort"
                    value={isSecondaryCategory ? category : ''}
                    onChange={(e) => {
                      const val = e.target.value as LeaderboardCategory | '';
                      if (val) setCategory(val);
                    }}
                    className="min-h-[44px] rounded-xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e0d8c8] dark:border-[#25352e] px-3 py-2 text-xs sm:text-sm font-medium text-[#1c241e] dark:text-[#ece8df] focus:outline-none focus:ring-2 focus:ring-[#1b4332]"
                  >
                    <option value="">اختر فئة...</option>
                    {SECONDARY_SORTS.map((sort) => (
                      <option key={sort.id} value={sort.id}>
                        {sort.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-2xl bg-[#f9e7e7] dark:bg-[#381d1d] p-4 text-sm text-[#9e2a2b] dark:text-[#f28482]"
                >
                  {errorMsg}
                </div>
              )}

              {loading ? (
                <div className="rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-10 text-center text-sm text-[#556157]">
                  جاري تحميل أعلى 10 مستخدمين...
                </div>
              ) : entries.length === 0 ? (
                <div className="rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-10 text-center space-y-2">
                  <Award className="w-8 h-8 mx-auto text-[#a67c2e]" />
                  <p className="text-base font-bold">لا توجد بيانات مستخدمين متزامنة بعد</p>
                  <p className="text-sm text-[#556157] dark:text-[#a6b5ac]">
                    عندما يستخدم المشاركون التطبيق وتتم مزامنة نقاطهم، سيظهر أعلى 10 منتظمين هنا
                    تلقائيًا.
                  </p>
                </div>
              ) : (
                <div className="rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-right border-collapse">
                      <thead>
                        <tr className="border-b border-[#efe9dc] dark:border-[#223029] text-xs text-[#556157] dark:text-[#a6b5ac] bg-[#f7f4ed]/70 dark:bg-[#0f1714]/60">
                          <th className="py-3.5 px-3 font-semibold whitespace-nowrap">الترتيب</th>
                          <th className="py-3.5 px-3 font-semibold whitespace-nowrap">المتسابق</th>
                          <th
                            className={`py-3.5 px-3 font-semibold whitespace-nowrap ${activeColClass('rajab_shaban')}`}
                          >
                            رجب + شعبان
                          </th>
                          <th
                            className={`py-3.5 px-3 font-semibold whitespace-nowrap ${activeColClass('ramadan')}`}
                          >
                            رمضان
                          </th>
                          <th
                            className={`py-3.5 px-3 font-semibold whitespace-nowrap ${activeColClass('wird')}`}
                          >
                            الورد
                          </th>
                          <th
                            className={`py-3.5 px-3 font-semibold whitespace-nowrap ${activeColClass('hadith')}`}
                          >
                            الأحاديث
                          </th>
                          <th
                            className={`py-3.5 px-3 font-semibold whitespace-nowrap ${activeColClass('stories')}`}
                          >
                            القصص
                          </th>
                          <th className="py-3.5 px-3 font-semibold whitespace-nowrap">
                            الأذكار والسبحة
                          </th>
                          <th
                            className={`py-3.5 px-3 font-semibold whitespace-nowrap ${activeColClass('total')}`}
                          >
                            الإجمالي
                          </th>
                          <th
                            className={`py-3.5 px-3 font-semibold whitespace-nowrap ${activeColClass('streak')}`}
                          >
                            الانتظام
                          </th>
                          <th className="py-3.5 px-3 font-semibold whitespace-nowrap">المرحلة</th>
                          <th className="py-3.5 px-3 font-semibold whitespace-nowrap">التواصل</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#efe9dc] dark:divide-[#223029] text-sm">
                        {entries.map((entry, idx) => (
                          <tr
                            key={entry.uid}
                            className="hover:bg-[#f7f4ed]/60 dark:hover:bg-[#1b2922]/60 transition-colors"
                          >
                            <td className="py-3.5 px-3 tabular-nums font-bold text-[#7b6024] dark:text-[#d4af37]">
                              #{idx + 1}
                            </td>
                            <td className="py-3.5 px-3 font-semibold text-[#1c241e] dark:text-[#ece8df] whitespace-nowrap">
                              {entry.displayName}
                            </td>
                            <td
                              className={`py-3.5 px-3 tabular-nums font-semibold ${activeColClass('rajab_shaban')}`}
                            >
                              {entry.rajabShabanPoints ?? 0}
                            </td>
                            <td
                              className={`py-3.5 px-3 tabular-nums font-semibold ${activeColClass('ramadan')}`}
                            >
                              {entry.ramadanPoints ?? 0}
                            </td>
                            <td
                              className={`py-3.5 px-3 tabular-nums ${activeColClass('wird')}`}
                            >
                              {entry.wirdPoints}
                            </td>
                            <td
                              className={`py-3.5 px-3 tabular-nums ${activeColClass('hadith')}`}
                            >
                              {entry.hadithPoints}
                            </td>
                            <td
                              className={`py-3.5 px-3 tabular-nums ${activeColClass('stories')}`}
                            >
                              {entry.storiesPoints}
                            </td>
                            <td className="py-3.5 px-3 tabular-nums">
                              {(entry.adhkarPoints ?? 0) + (entry.tasbihPoints ?? 0)}
                            </td>
                            <td
                              className={`py-3.5 px-3 tabular-nums font-bold ${activeColClass('total')}`}
                            >
                              {entry.totalPoints}
                            </td>
                            <td
                              className={`py-3.5 px-3 tabular-nums whitespace-nowrap ${activeColClass('streak')}`}
                            >
                              <span className="inline-flex items-center gap-1 font-semibold">
                                <Flame className="w-3.5 h-3.5 text-[#a67c2e]" />
                                {entry.streak} يوم
                              </span>
                            </td>
                            <td className="py-3.5 px-3 text-xs text-[#556157] dark:text-[#a6b5ac] whitespace-nowrap">
                              {STAGE_LABELS[entry.stage]}
                            </td>
                            <td className="py-3.5 px-3 whitespace-nowrap">
                              {revealedEmails[entry.uid] ? (
                                <span className="text-xs text-[#556157] dark:text-[#a6b5ac]">
                                  {revealedEmails[entry.uid]}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void handleRevealEmail(entry.uid)}
                                  className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-[#d6cdbc] dark:border-[#2c4037] px-2.5 py-1 text-xs font-medium hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25]"
                                >
                                  <Mail className="w-3.5 h-3.5" />
                                  <span>عرض البريد</span>
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </ErrorBoundary>
  );
}
