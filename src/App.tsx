import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BookOpen,
  CheckSquare,
  Home,
  ScrollText,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  WifiOff,
} from 'lucide-react';
import {
  auth,
  checkIsAdminUser,
  formatFirebaseAuthError,
  loadUserProgressFromFirestore,
  logOut,
  signInAsAnonymous,
  syncUserProgressToFirestore,
} from './firebase';
import {
  createInitialProgress,
  getDhikrPoints,
  getEffectiveStage,
  getHijriDateInfo,
  getLocalDateKey,
  getPointsPeriod,
  incrementDhikrProgress,
  incrementTasbih,
  isPostRamadanPeriod,
  markLibraryRead,
  normalizeContactEmail,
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
  consumeAdminExited,
  loadLocalProgress,
  mergeRemoteAndLocalProgress,
  saveLocalProgress,
} from './utils/storageSync';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PWAInstallButton } from './components/PWAInstallModal';
import { WirdSection, type MainTab } from './components/WirdSection';
import { QuranSection } from './components/QuranSection';
import { AdhkarTasbihSection } from './components/AdhkarTasbihSection';
import { LibrarySection } from './components/LibrarySection';
import { SyncAccountModal } from './components/SyncAccountModal';

function createCleanVisitorProgress(theme: 'light' | 'dark'): UserProgressState {
  return {
    ...createInitialProgress(getLocalDateKey()),
    theme,
  };
}

export default function App() {
  const [progress, setProgress] = useState<UserProgressState>(() => {
    const stored = loadLocalProgress();
    // If returning right after explicitly signing out of the admin account,
    // reset to a fresh visitor state (keeping theme) so admin state never lingers.
    if (consumeAdminExited()) {
      return createCleanVisitorProgress(stored.theme);
    }
    return stored;
  });
  const [activeTab, setActiveTab] = useState<MainTab>('wird');
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);
  const isOnline = useOnlineStatus();

  const syncTimerRef = useRef<number | null>(null);
  const anonAttemptedRef = useRef(false);
  const userRef = useRef<User | null>(null);
  const progressRef = useRef(progress);
  const wasOfflineRef = useRef(!isOnline);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  useEffect(() => {
    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, []);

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

  // Firebase Auth listener: auto Anonymous Auth for regular users, safe UID switching for admin
  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      setUser(nextUser);

      if (!nextUser) {
        setIsAdmin(false);
        if (!anonAttemptedRef.current && navigator.onLine) {
          anonAttemptedRef.current = true;
          signInAsAnonymous().catch((err) => {
            if (!active) return;
            setLastSyncMessage(formatFirebaseAuthError(err));
          });
        }
        return;
      }

      const adminFlag = await checkIsAdminUser(nextUser);
      if (!active) return;
      setIsAdmin(adminFlag);

      let remote: Partial<UserProgressState> | null = null;
      if (navigator.onLine) {
        try {
          remote = await loadUserProgressFromFirestore(nextUser.uid);
        } catch {
          remote = null;
        }
      }
      if (!active) return;

      const prev = progressRef.current;
      let nextState: UserProgressState;
      let stateToPush: UserProgressState | null = null;
      const switchingAccounts = Boolean(prev.uid && prev.uid !== nextUser.uid);
      if (switchingAccounts) {
        const freshBase: UserProgressState = {
          ...createCleanVisitorProgress(prev.theme),
          uid: nextUser.uid,
          displayName: nextUser.displayName || (adminFlag ? 'الأدمن' : 'مستخدم مُسلِم'),
        };
        nextState = mergeRemoteAndLocalProgress(freshBase, remote);
      } else {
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
        const remoteTotal = remote?.totalPoints ?? 0;
        const hasNewLocalProfile =
          (Boolean(merged.contactEmail) &&
            merged.contactEmail !== normalizeContactEmail(remote?.contactEmail)) ||
          (merged.displayName !== 'مستخدم مُسلِم' && merged.displayName !== remote?.displayName);
        if (
          merged.totalPoints > remoteTotal ||
          (!remote && merged.totalPoints > 0) ||
          hasNewLocalProfile
        ) {
          stateToPush = merged;
        }
        nextState = merged;
      }
      progressRef.current = nextState;
      setProgress(nextState);

      if (stateToPush && navigator.onLine) {
        syncUserProgressToFirestore(nextUser, stateToPush).catch(() => {
          // Keep local state intact if Firestore rules are not published yet
        });
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Debounced (or immediate) cloud sync when signed in & online
  const scheduleCloudSync = useCallback(
    (nextState: UserProgressState, delayMs = 1200) => {
      const currentUser = userRef.current;
      if (!currentUser || !isOnline) return;
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
      }
      syncTimerRef.current = window.setTimeout(async () => {
        const latestUser = userRef.current;
        if (!latestUser) return;
        try {
          setIsSyncing(true);
          await syncUserProgressToFirestore(latestUser, nextState);
          setLastSyncMessage('تمت المزامنة السحابية بنجاح');
        } catch {
          setLastSyncMessage('تم الحفظ محليًا وستتم المزامنة لاحقًا');
        } finally {
          setIsSyncing(false);
        }
      }, delayMs);
    },
    [isOnline]
  );

  // Sync automatically when recovering from an offline state
  useEffect(() => {
    if (!isOnline) {
      wasOfflineRef.current = true;
      return;
    }
    if (!wasOfflineRef.current) return;
    wasOfflineRef.current = false;
    if (userRef.current) {
      scheduleCloudSync(progressRef.current, 300);
    } else if (!anonAttemptedRef.current) {
      anonAttemptedRef.current = true;
      signInAsAnonymous().catch((err) => {
        setLastSyncMessage(formatFirebaseAuthError(err));
      });
    }
  }, [isOnline, scheduleCloudSync]);

  const updateProgress = useCallback(
    (updater: (prev: UserProgressState) => UserProgressState, delayMs = 1200) => {
      setProgress((prev) => {
        const next = updater(prev);
        scheduleCloudSync(next, delayMs);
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

  const handleSelectTab = useCallback((tab: MainTab) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  const handleSignOutAdmin = useCallback(async () => {
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    setAccountOpen(false);
    setLastSyncMessage(null);
    setIsAdmin(false);
    setProgress((prev) => createCleanVisitorProgress(prev.theme));
    handleSelectTab('wird');
    // Allow onAuthStateChanged to smoothly re-establish a regular anonymous session
    anonAttemptedRef.current = false;
    await logOut();
  }, [handleSelectTab]);

  const todayKey = getLocalDateKey();
  const hijriDate = getHijriDateInfo();
  const isPostRamadan = isPostRamadanPeriod(hijriDate.month);
  const effectiveStage = getEffectiveStage(progress.stage, hijriDate.month, isAdmin);
  const activePeriod = getPointsPeriod(effectiveStage, hijriDate.month, isAdmin);

  const hideStages = isPostRamadan && !isAdmin;

  const navItems: {
    id: MainTab;
    label: string;
    mobileLabel: string;
    icon: ReactNode;
  }[] = [
    {
      id: 'wird',
      label: hideStages ? 'الرئيسية' : 'الورد اليومي',
      mobileLabel: hideStages ? 'الرئيسية' : 'الورد',
      icon: hideStages ? <Home className="w-5 h-5" /> : <CheckSquare className="w-5 h-5" />,
    },
    {
      id: 'quran',
      label: 'المصحف الشريف',
      mobileLabel: 'المصحف',
      icon: <BookOpen className="w-5 h-5" />,
    },
    {
      id: 'adhkar',
      label: 'الأذكار والسبحة',
      mobileLabel: 'الأذكار',
      icon: <Sparkles className="w-5 h-5" />,
    },
    {
      id: 'library',
      label: 'المكتبة',
      mobileLabel: 'المكتبة',
      icon: <ScrollText className="w-5 h-5" />,
    },
  ];

  const accountButtonLabel = isAdmin
    ? 'الأدمن'
    : user?.isAnonymous
      ? 'المزامنة'
      : user
        ? 'حسابي'
        : 'الحساب';

  return (
    <ErrorBoundary>
      <div
        dir="rtl"
        className="min-h-screen bg-[#f7f4ed] dark:bg-[#0f1714] text-[#1c241e] dark:text-[#ece8df] flex flex-col"
      >
        {/* Top Bar: 3 zones (Brand — 4 single-line view buttons — 1 primary action) */}
        <header className="sticky top-0 z-30 bg-[#f7f4ed]/90 dark:bg-[#0f1714]/90 backdrop-blur-md border-b border-[#e6dfd1] dark:border-[#223029]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 md:gap-8">
            <div className="flex items-center gap-3 min-w-0 shrink-0">
              <a
                href="./"
                onClick={(e) => {
                  e.preventDefault();
                  handleSelectTab('wird');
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
                    onClick={() => handleSelectTab(item.id)}
                    aria-current={isActive ? 'page' : undefined}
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
                {isAdmin ? <ShieldCheck className="w-4 h-4" /> : <UserIcon className="w-4 h-4" />}
                <span>{accountButtonLabel}</span>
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

        {/* Independent Separate Page Content */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-8 pb-24 md:pb-10">
          {activeTab === 'wird' && (
            <WirdSection
              progress={progress}
              effectiveStage={effectiveStage}
              hijriDate={hijriDate}
              isAdmin={isAdmin}
              isPostRamadan={isPostRamadan}
              onSelectStage={(stage: StageId) =>
                updateProgress((prev) => setStage(prev, stage, hijriDate.month, isAdmin))
              }
              onToggleTask={(taskId, points) =>
                updateProgress((prev) =>
                  toggleWirdTask(prev, taskId, points, todayKey, activePeriod)
                )
              }
              onNavigateTab={handleSelectTab}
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
                  incrementDhikrProgress(
                    prev,
                    dhikrId,
                    repeat,
                    getDhikrPoints(repeat),
                    todayKey,
                    activePeriod
                  )
                )
              }
              onResetDhikr={(dhikrId) =>
                updateProgress((prev) => resetDhikrProgress(prev, dhikrId))
              }
              onIncrementTasbih={() =>
                updateProgress((prev) => incrementTasbih(prev, todayKey, activePeriod))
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
                  markLibraryRead(prev, kind, itemId, points, todayKey, activePeriod)
                )
              }
            />
          )}
        </main>

        <footer className="hidden md:block border-t border-[#e6dfd1] dark:border-[#223029] bg-[#f2ede3]/70 dark:bg-[#0c1310] py-5">
          <div className="max-w-6xl mx-auto px-6 flex items-center justify-between gap-4 text-xs text-[#556157] dark:text-[#93a499]">
            <p className="flex items-center gap-2">
              <span className="font-quran text-base font-bold text-[#1b4332] dark:text-[#52b788]">
                مُسلِم
              </span>
              <span>· رفيقك اليومي للذكر والقرآن، يعمل أولًا بدون إنترنت.</span>
            </p>
            {isAdmin && (
              <a
                href="./admin.html"
                className="hover:text-[#1b4332] dark:hover:text-[#52b788] transition-colors"
              >
                لوحة الأدمن
              </a>
            )}
          </div>
        </footer>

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
                  onClick={() => handleSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                    isActive
                      ? 'text-[#1b4332] dark:text-[#52b788] font-semibold'
                      : 'text-[#647066] dark:text-[#93a499]'
                  }`}
                >
                  {item.icon}
                  <span className="text-[11px] leading-none whitespace-nowrap">
                    {item.mobileLabel}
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
          contactEmail={progress.contactEmail}
          onToggleTheme={() =>
            updateProgress((prev) => ({
              ...prev,
              theme: prev.theme === 'dark' ? 'light' : 'dark',
            }))
          }
          onSaveProfile={(name, contactEmail) =>
            updateProgress((prev) => ({ ...prev, displayName: name, contactEmail }), 0)
          }
          onEnableAnonymousSync={async () => {
            anonAttemptedRef.current = true;
            await signInAsAnonymous();
          }}
          onSignOut={handleSignOutAdmin}
          onSyncNow={handleManualSync}
        />
      </div>
    </ErrorBoundary>
  );
}
