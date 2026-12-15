import { useCallback, useEffect, useState } from 'react';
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
  logOut,
  signInWithGoogle,
} from './firebase';
import {
  sortTopTenByCategory,
  type LeaderboardCategory,
  type LeaderboardEntry,
  type StageId,
} from './utils/muslimLogic';
import { ErrorBoundary } from './components/ErrorBoundary';

const STAGE_LABELS: Record<StageId, string> = {
  rajab: 'رجب (الغرس)',
  shaban: 'شعبان (السقيا)',
  ramadan: 'رمضان (الحصاد)',
};

const CATEGORIES: { id: LeaderboardCategory; label: string }[] = [
  { id: 'total', label: 'الترتيب العام' },
  { id: 'wird', label: 'الورد اليومي' },
  { id: 'hadith', label: 'الأحاديث' },
  { id: 'stories', label: 'قصص الأنبياء' },
  { id: 'streak', label: 'أطول انتظام' },
];

export default function AdminApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [category, setCategory] = useState<LeaderboardCategory>('total');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [revealedEmails, setRevealedEmails] = useState<Record<string, string>>({});

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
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
        setErrorMsg('تعذر تحميل قائمة الترتيب من Firestore. تأكد من صلاحيات المشرف واتصال الشبكة.');
      } finally {
        setLoading(false);
      }
    },
    [authReady, user, isAdmin]
  );

  useEffect(() => {
    void loadLeaderboard(category);
  }, [category, loadLeaderboard]);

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
      'المرحلة',
      'الانتظام_أيام',
      'نقاط_الورد',
      'نقاط_الأحاديث',
      'نقاط_القصص',
      'نقاط_الأذكار_والتسبيح',
      'المجموع',
      'البريد',
    ];
    const rows = entries.map((e, idx) => [
      String(idx + 1),
      `"${(e.displayName || '').replace(/"/g, '""')}"`,
      STAGE_LABELS[e.stage],
      String(e.streak),
      String(e.wirdPoints),
      String(e.hadithPoints),
      String(e.storiesPoints),
      String((e.adhkarPoints ?? 0) + (e.tasbihPoints ?? 0)),
      String(e.totalPoints),
      `"${revealedEmails[e.uid] || ''}"`,
    ]);
    const csv = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `muslim-top10-${category}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ErrorBoundary>
      <div
        dir="rtl"
        className="min-h-screen bg-[#f7f4ed] dark:bg-[#0f1714] text-[#1c241e] dark:text-[#ece8df] flex flex-col"
      >
        {/* Top Bar Contract: 3 zones */}
        <header className="sticky top-0 z-30 bg-[#f7f4ed]/90 dark:bg-[#0f1714]/90 backdrop-blur-md border-b border-[#e6dfd1] dark:border-[#223029]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 md:gap-8">
            <a
              href="./admin.html"
              className="text-xl font-bold font-quran text-[#1b4332] dark:text-[#52b788] whitespace-nowrap shrink-0"
            >
              مُسلِم · لوحة الأدمن
            </a>

            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#556157] dark:text-[#a6b5ac]">
              <a
                href="./"
                className="inline-flex items-center gap-1.5 hover:text-[#1c241e] dark:hover:text-[#ece8df] whitespace-nowrap"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة للتطبيق</span>
              </a>
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              {user ? (
                <button
                  type="button"
                  onClick={() => void logOut()}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#d6cdbc] dark:border-[#2c4037] px-4 py-2 text-xs sm:text-sm font-medium hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25] whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4" />
                  <span>خروج</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] px-4 py-2 text-xs sm:text-sm font-medium hover:bg-[#143326] whitespace-nowrap"
                >
                  <LogIn className="w-4 h-4" />
                  <span>دخول الأدمن</span>
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
          <section className="rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#7b6024] dark:text-[#d4af37]">
                توزيع الهدايا قبل رمضان · وصول مقصور على المشرفين
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#1c241e] dark:text-[#ece8df] text-balance">
                أعلى 10 مستخدمين انتظامًا في الورد والأحاديث والقصص
              </h1>
              <p className="text-sm text-[#556157] dark:text-[#a6b5ac] text-balance">
                تعرض هذه اللوحة أعلى 10 متسابقين التزامًا وفق قواعد أمان Firestore التي تقصر قراءة الترتيب الكامل على حساب الأدمن فقط.
              </p>
            </div>

            {isAdmin && entries.length > 0 && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void loadLeaderboard(category)}
                  disabled={loading}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#d6cdbc] dark:border-[#2c4037] px-4 py-2 text-xs sm:text-sm font-medium hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25]"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  <span>تحديث</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] px-4 py-2 text-xs sm:text-sm font-medium hover:bg-[#143326]"
                >
                  <Download className="w-4 h-4" />
                  <span>تصدير CSV</span>
                </button>
              </div>
            )}
          </section>

          {!authReady ? (
            <div className="rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-10 text-center text-sm text-[#556157]">
              جاري التحقق من الجلسة...
            </div>
          ) : !user ? (
            <div className="rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-8 text-center space-y-4 max-w-lg mx-auto">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-[#efe9dc] dark:bg-[#223029] flex items-center justify-center text-[#1b4332] dark:text-[#52b788]">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold">تسجيل دخول المشرف مطلوب</h2>
              <p className="text-sm text-[#556157] dark:text-[#a6b5ac] leading-relaxed">
                سجّل الدخول بحساب Google المصرّح له بالإدارة لعرض قائمة أعلى 10 مستخدمين انتظامًا.
              </p>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] px-6 py-2.5 text-sm font-medium hover:bg-[#143326]"
              >
                <LogIn className="w-4 h-4" />
                <span>تسجيل الدخول بحساب Google</span>
              </button>
            </div>
          ) : !isAdmin ? (
            <div className="rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-8 text-center space-y-4 max-w-lg mx-auto">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-[#f9e7e7] dark:bg-[#381d1d] flex items-center justify-center text-[#9e2a2b] dark:text-[#f28482]">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold">الوصول مقتصر على الأدمن فقط</h2>
              <p className="text-sm text-[#556157] dark:text-[#a6b5ac] leading-relaxed">
                الحساب الحالي ({user.email}) لا يملك صلاحية قراءة الترتيب العام للمستخدمين حفاظًا على خصوصية البيانات.
              </p>
              <a
                href="./"
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1b4332] text-white px-6 py-2.5 text-sm font-medium"
              >
                العودة إلى تطبيق مُسلِم
              </a>
            </div>
          ) : (
            <>
              {/* Category Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {CATEGORIES.map((cat) => {
                  const active = cat.id === category;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      aria-pressed={active}
                      className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714]'
                          : 'bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] text-[#424d44] dark:text-[#a6b5ac]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              {errorMsg && (
                <div className="rounded-2xl bg-[#f9e7e7] dark:bg-[#381d1d] p-4 text-sm text-[#9e2a2b] dark:text-[#f28482]">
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
                    عندما يسجل المستخدمون دخولهم وتتم مزامنة تقدمهم، سيظهر أعلى 10 متسابقين هنا تلقائيًا.
                  </p>
                </div>
              ) : (
                <div className="rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-right border-collapse">
                      <thead>
                        <tr className="border-b border-[#efe9dc] dark:border-[#223029] text-xs text-[#556157] dark:text-[#a6b5ac] bg-[#f7f4ed]/70 dark:bg-[#0f1714]/60">
                          <th className="py-3.5 px-4 font-semibold">الترتيب</th>
                          <th className="py-3.5 px-4 font-semibold">المتسابق</th>
                          <th className="py-3.5 px-4 font-semibold">المرحلة</th>
                          <th className="py-3.5 px-4 font-semibold">الانتظام</th>
                          <th className="py-3.5 px-4 font-semibold">الورد</th>
                          <th className="py-3.5 px-4 font-semibold">الأحاديث</th>
                          <th className="py-3.5 px-4 font-semibold">القصص</th>
                          <th className="py-3.5 px-4 font-semibold">الأذكار والسبحة</th>
                          <th className="py-3.5 px-4 font-semibold">المجموع</th>
                          <th className="py-3.5 px-4 font-semibold">التواصل للهدايا</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#efe9dc] dark:divide-[#223029] text-sm">
                        {entries.map((entry, idx) => (
                          <tr
                            key={entry.uid}
                            className="hover:bg-[#f7f4ed]/60 dark:hover:bg-[#1b2922]/60 transition-colors"
                          >
                            <td className="py-3.5 px-4 tabular-nums font-bold text-[#7b6024] dark:text-[#d4af37]">
                              #{idx + 1}
                            </td>
                            <td className="py-3.5 px-4 font-semibold text-[#1c241e] dark:text-[#ece8df]">
                              {entry.displayName}
                            </td>
                            <td className="py-3.5 px-4 text-xs text-[#556157] dark:text-[#a6b5ac] whitespace-nowrap">
                              {STAGE_LABELS[entry.stage]}
                            </td>
                            <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 font-semibold">
                                <Flame className="w-3.5 h-3.5 text-[#a67c2e]" />
                                {entry.streak} يوم
                              </span>
                            </td>
                            <td className="py-3.5 px-4 tabular-nums font-semibold text-[#1b4332] dark:text-[#52b788]">
                              {entry.wirdPoints}
                            </td>
                            <td className="py-3.5 px-4 tabular-nums font-semibold">
                              {entry.hadithPoints}
                            </td>
                            <td className="py-3.5 px-4 tabular-nums font-semibold">
                              {entry.storiesPoints}
                            </td>
                            <td className="py-3.5 px-4 tabular-nums font-semibold">
                              {(entry.adhkarPoints ?? 0) + (entry.tasbihPoints ?? 0)}
                            </td>
                            <td className="py-3.5 px-4 tabular-nums font-bold">
                              {entry.totalPoints}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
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
