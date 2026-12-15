import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BookOpen,
  CheckSquare,
  ScrollText,
  Sparkles,
  User as UserIcon,
  WifiOff,
} from 'lucide-react';
import {
  auth,
  checkIsAdminUser,
  loadUserProgressFromFirestore,
  logOut,
  signInWithGoogle,
  syncUserProgressToFirestore,
} from './firebase';
import {
  getDhikrPoints,
  getEffectiveStage,
  getHijriDateInfo,
  getLocalDateKey,
  incrementDhikrProgress,
  incrementTasbih,
  markLibraryRead,
  resetDhikrProgress,
  resetTasbih,
  saveQuranBookmark,
  setStage,
  setTasbihTarget,
  toggleWirdTask,
  type StageId,
  type UserProgressState,
} from './utils/muslimLogic';
import {
  loadLocalProgress,
  mergeRemoteAndLocalProgress,
  saveLocalProgress,
} from './utils/storageSync';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PWAInstallButton } from './components/PWAInstallModal';
import { WirdSection } from './components/WirdSection';
import { QuranSection } from './components/QuranSection';
import { AdhkarTasbihSection } from './components/AdhkarTasbihSection';
import { LibrarySection } from './components/LibrarySection';
import { SyncAccountModal } from './components/SyncAccountModal';

type MainTab = 'wird' | 'quran' | 'adhkar' | 'library';

export default function App() {
  const [progress, setProgress] = useState<UserProgressState>(() => loadLocalProgress());
  const [activeTab, setActiveTab] = useState<MainTab>('wird');
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);
  const isOnline = useOnlineStatus();
  const syncTimerRef = useRef<number | null>(null);

  // Apply theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (progress.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [progress.theme]);

  // Persist to localStorage on every state update
  useEffect(() => {
    saveLocalProgress(progress);
  }, [progress]);

  // Pre-warm full 114-Surah offline Quran cache in background
  useEffect(() => {
    if (typeof window !== 'undefined' && navigator.onLine) {
      fetch('./quran.json').catch(() => {
        // Ignore offline prefetch failures
      });
    }
  }, []);

  // Firebase Auth listener & initial cloud merge
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        return;
      }
      const adminFlag = await checkIsAdminUser(nextUser);
      setIsAdmin(adminFlag);

      if (navigator.onLine) {
        try {
          const remote = await loadUserProgressFromFirestore(nextUser.uid);
          setProgress((prev) => {
            const merged = mergeRemoteAndLocalProgress(
              {
                ...prev,
                uid: nextUser.uid,
                displayName:
                  prev.displayName === 'مستخدم مُسلِم' && nextUser.displayName
                    ? nextUser.displayName
                    : prev.displayName,
              },
              remote
            );
            return merged;
          });
        } catch {
          // Offline or permission fallback; local state stays intact
        }
      }
    });
    return unsub;
  }, []);

  // Debounced cloud sync when signed in & online
  const scheduleCloudSync = useCallback(
    (nextState: UserProgressState) => {
      if (!user || !isOnline) return;
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
      }
      syncTimerRef.current = window.setTimeout(async () => {
        try {
          setIsSyncing(true);
          await syncUserProgressToFirestore(user, nextState);
          setLastSyncMessage('تمت المزامنة السحابية بنجاح');
        } catch {
          setLastSyncMessage('تم الحفظ محليًا وستتم المزامنة لاحقًا');
        } finally {
          setIsSyncing(false);
        }
      }, 1200);
    },
    [user, isOnline]
  );

  const updateProgress = useCallback(
    (updater: (prev: UserProgressState) => UserProgressState) => {
      setProgress((prev) => {
        const next = updater(prev);
        scheduleCloudSync(next);
        return next;
      });
    },
    [scheduleCloudSync]
  );

  const handleManualSync = async () => {
    if (!user || !isOnline) return;
    setIsSyncing(true);
    try {
      await syncUserProgressToFirestore(user, progress);
      setLastSyncMessage('تمت المزامنة مع السحابة بنجاح');
    } catch {
      setLastSyncMessage('تعذرت المزامنة حاليًا، بياناتك محفوظة محليًا');
    } finally {
      setIsSyncing(false);
    }
  };

  const todayKey = getLocalDateKey();
  const hijriDate = getHijriDateInfo();
  const effectiveStage = getEffectiveStage(progress.stage, hijriDate.month);

  const navItems: { id: MainTab; label: string; icon: React.ReactNode }[] = [
    { id: 'wird', label: 'الورد اليومي', icon: <CheckSquare className="w-5 h-5" /> },
    { id: 'quran', label: 'المصحف الشريف', icon: <BookOpen className="w-5 h-5" /> },
    { id: 'adhkar', label: 'الأذكار والسبحة', icon: <Sparkles className="w-5 h-5" /> },
    { id: 'library', label: 'المكتبة', icon: <ScrollText className="w-5 h-5" /> },
  ];

  return (
    <ErrorBoundary>
      <div
        dir="rtl"
        className="min-h-screen bg-[#f7f4ed] dark:bg-[#0f1714] text-[#1c241e] dark:text-[#ece8df] flex flex-col"
      >
        {/* Top Bar Contract: 3 zones (Brand — 4 single-line links — 1 primary action) */}
        <header className="sticky top-0 z-30 bg-[#f7f4ed]/90 dark:bg-[#0f1714]/90 backdrop-blur-md border-b border-[#e6dfd1] dark:border-[#223029]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 md:gap-8">
            <div className="flex items-center gap-3 min-w-0 shrink-0">
              <a
                href="./"
                onClick={(e) => {
                  e.preventDefault();
                  setActiveTab('wird');
                }}
                className="text-xl sm:text-2xl font-bold font-quran text-[#1b4332] dark:text-[#52b788] whitespace-nowrap shrink-0"
              >
                مُسلِم
              </a>
              <span
                data-testid="header-hijri-date"
                className="text-[11px] sm:text-xs font-medium text-[#7b6024] dark:text-[#d4af37] bg-[#f5ecd7]/80 dark:bg-[#2a2515] px-2.5 py-1 rounded-lg whitespace-nowrap"
              >
                {hijriDate.formattedShort}
              </span>
            </div>

            <nav
              aria-label="التنقل الرئيسي"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-[#424d44] dark:text-[#a6b5ac]"
            >
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`min-h-[44px] px-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                      isActive
                        ? 'text-[#1b4332] dark:text-[#52b788] border-[#1b4332] dark:border-[#52b788] font-semibold'
                        : 'border-transparent hover:text-[#1c241e] dark:hover:text-[#ece8df]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden sm:block">
                <PWAInstallButton compact />
              </div>
              <button
                type="button"
                onClick={() => setAccountOpen(true)}
                aria-label="الحساب والمزامنة"
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium hover:bg-[#143326] whitespace-nowrap shrink-0"
              >
                <UserIcon className="w-4 h-4" />
                <span>{user ? 'حسابي' : 'المزامنة'}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Offline Banner (only shown when offline) */}
        {!isOnline && (
          <div
            role="status"
            className="bg-[#f5ecd7] dark:bg-[#2a2515] border-b border-[#e0cda0] dark:border-[#493f20] px-4 py-2 text-center text-xs font-medium text-[#6e531b] dark:text-[#e4c66d] flex items-center justify-center gap-2"
          >
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>أنت الآن بدون اتصال بالإنترنت — جميع الأقسام تعمل محليًا ويتم حفظ تقدمك تلقائيًا.</span>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-8 pb-24 md:pb-10">
          {activeTab === 'wird' && (
            <WirdSection
              progress={progress}
              effectiveStage={effectiveStage}
              hijriDate={hijriDate}
              onSelectStage={(stage: StageId) =>
                updateProgress((prev) => setStage(prev, stage, hijriDate.month))
              }
              onToggleTask={(taskId, points) =>
                updateProgress((prev) => toggleWirdTask(prev, taskId, points, todayKey))
              }
              onOpenLibrary={() => setActiveTab('library')}
            />
          )}

          {activeTab === 'quran' && (
            <QuranSection
              bookmarkSurah={progress.quranBookmarkSurah}
              bookmarkAyah={progress.quranBookmarkAyah}
              onSaveBookmark={(surahNumber, ayahNumber) =>
                updateProgress((prev) => saveQuranBookmark(prev, surahNumber, ayahNumber))
              }
            />
          )}

          {activeTab === 'adhkar' && (
            <AdhkarTasbihSection
              progress={progress}
              onIncrementDhikr={(dhikrId, repeat) =>
                updateProgress((prev) =>
                  incrementDhikrProgress(prev, dhikrId, repeat, getDhikrPoints(repeat), todayKey)
                )
              }
              onResetDhikr={(dhikrId) =>
                updateProgress((prev) => resetDhikrProgress(prev, dhikrId))
              }
              onIncrementTasbih={() =>
                updateProgress((prev) => incrementTasbih(prev, todayKey))
              }
              onResetTasbih={() => updateProgress((prev) => resetTasbih(prev))}
              onSelectTasbihTarget={(target) =>
                updateProgress((prev) => setTasbihTarget(prev, target))
              }
              onSelectTasbihPhrase={(phraseId) =>
                updateProgress((prev) => ({ ...prev, tasbihPhraseId: phraseId }))
              }
            />
          )}

          {activeTab === 'library' && (
            <LibrarySection
              progress={progress}
              onMarkRead={(kind, itemId, points) =>
                updateProgress((prev) =>
                  markLibraryRead(prev, kind, itemId, points, todayKey)
                )
              }
            />
          )}
        </main>

        {/* Mobile Bottom Tab Bar (Thumb Zone) */}
        <nav
          aria-label="التنقل السفلي"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#fffdf9]/95 dark:bg-[#16211c]/95 backdrop-blur-md border-t border-[#e6dfd1] dark:border-[#25352e] pb-safe"
        >
          <div className="grid grid-cols-4 h-16 items-center">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                    isActive
                      ? 'text-[#1b4332] dark:text-[#52b788] font-semibold'
                      : 'text-[#647066] dark:text-[#93a499]'
                  }`}
                >
                  {item.icon}
                  <span className="text-[11px] leading-none whitespace-nowrap">
                    {item.id === 'wird'
                      ? 'الورد'
                      : item.id === 'quran'
                        ? 'المصحف'
                        : item.id === 'adhkar'
                          ? 'الأذكار'
                          : 'المكتبة'}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        <SyncAccountModal
          open={accountOpen}
          onClose={() => setAccountOpen(false)}
          user={user}
          isAdmin={isAdmin}
          isOnline={isOnline}
          isSyncing={isSyncing}
          lastSyncMessage={lastSyncMessage}
          theme={progress.theme}
          displayName={progress.displayName}
          onToggleTheme={() =>
            updateProgress((prev) => ({
              ...prev,
              theme: prev.theme === 'dark' ? 'light' : 'dark',
            }))
          }
          onUpdateDisplayName={(name) =>
            updateProgress((prev) => ({ ...prev, displayName: name }))
          }
          onSignIn={async () => {
            await signInWithGoogle();
          }}
          onSignOut={async () => {
            await logOut();
          }}
          onSyncNow={handleManualSync}
        />
      </div>
    </ErrorBoundary>
  );
}
