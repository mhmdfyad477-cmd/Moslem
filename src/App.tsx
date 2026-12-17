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
  signInAdminWithEmail,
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
import { WirdSection, type PlatformSectionId } from './components/WirdSection';
import { QuranSection } from './components/QuranSection';
import { AdhkarTasbihSection } from './components/AdhkarTasbihSection';
import { LibrarySection } from './components/LibrarySection';
import { SyncAccountModal } from './components/SyncAccountModal';

const SECTION_IDS: PlatformSectionId[] = ['overview', 'adhkar', 'quran', 'library'];

export default function App() {
  const [progress, setProgress] = useState<UserProgressState>(() => loadLocalProgress());
  const [activeSection, setActiveSection] = useState<PlatformSectionId>('overview');
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);
  const isOnline = useOnlineStatus();

  const syncTimerRef = useRef<number | null>(null);
  const anonAttemptedRef = useRef(false);
  const manualSignOutRef = useRef(false);
  const userRef = useRef<User | null>(null);
  const sectionRefs = useRef<Record<PlatformSectionId, HTMLElement | null>>({
    overview: null,
    adhkar: null,
    quran: null,
    library: null,
  });

  useEffect(() => {
    userRef.current = user;
  }, [user]);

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

  // Track visible section in unified scrollable layout
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.id as PlatformSectionId;
            if (SECTION_IDS.includes(id)) {
              setActiveSection(id);
            }
          }
        }
      },
      { rootMargin: '-22% 0px -60% 0px', threshold: 0.01 }
    );

    for (const id of SECTION_IDS) {
      const el = sectionRefs.current[id];
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, []);

  // Firebase Auth listener: auto Anonymous Auth for regular users, safe UID switching for admin
  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      setUser(nextUser);

      if (!nextUser) {
        setIsAdmin(false);
        if (!anonAttemptedRef.current && !manualSignOutRef.current && navigator.onLine) {
          anonAttemptedRef.current = true;
          signInAsAnonymous().catch((err) => {
            if (!active) return;
            setLastSyncMessage(formatFirebaseAuthError(err));
          });
        }
        return;
      }

      manualSignOutRef.current = false;
      const adminFlag = await checkIsAdminUser(nextUser);
      if (!active) return;
      setIsAdmin(adminFlag);

      if (navigator.onLine) {
        try {
          const remote = await loadUserProgressFromFirestore(nextUser.uid);
          if (!active) return;
          let stateToPush: UserProgressState | null = null;

          setProgress((prev) => {
            const switchingAccounts = Boolean(prev.uid && prev.uid !== nextUser.uid);
            if (switchingAccounts) {
              const freshBase: UserProgressState = {
                ...createInitialProgress(getLocalDateKey()),
                uid: nextUser.uid,
                displayName:
                  nextUser.displayName || (adminFlag ? 'الأدمن' : 'مستخدم مُسلِم'),
                theme: prev.theme,
              };
              return mergeRemoteAndLocalProgress(freshBase, remote);
            }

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
            if (merged.totalPoints > remoteTotal || (!remote && merged.totalPoints > 0)) {
              stateToPush = merged;
            }
            return merged;
          });

          if (stateToPush) {
            syncUserProgressToFirestore(nextUser, stateToPush).catch(() => {
              // Keep local state intact if Firestore rules are not published yet
            });
          }
        } catch {
          // Offline or permission fallback; local state stays intact
        }
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Debounced cloud sync when signed in & online
  const scheduleCloudSync = useCallback(
    (nextState: UserProgressState) => {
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
      }, 1200);
    },
    [isOnline]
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

  const navigateToSection = useCallback((sectionId: PlatformSectionId) => {
    setActiveSection(sectionId);
    const el = sectionRefs.current[sectionId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const todayKey = getLocalDateKey();
  const hijriDate = getHijriDateInfo();
  const isPostRamadan = isPostRamadanPeriod(hijriDate.month);
  const effectiveStage = getEffectiveStage(progress.stage, hijriDate.month, isAdmin);
  const activePeriod = getPointsPeriod(effectiveStage, hijriDate.month, isAdmin);

  const hideStages = isPostRamadan && !isAdmin;

  const navItems: {
    id: PlatformSectionId;
    label: string;
    mobileLabel: string;
    icon: ReactNode;
  }[] = [
    {
      id: 'overview',
      label: hideStages ? 'الرئيسية' : 'الورد اليومي',
      mobileLabel: hideStages ? 'الرئيسية' : 'الورد',
      icon: hideStages ? <Home className="w-5 h-5" /> : <CheckSquare className="w-5 h-5" />,
    },
    {
      id: 'adhkar',
      label: 'الأذكار والسبحة',
      mobileLabel: 'الأذكار',
      icon: <Sparkles className="w-5 h-5" />,
    },
    {
      id: 'quran',
      label: 'المصحف الشريف',
      mobileLabel: 'المصحف',
      icon: <BookOpen className="w-5 h-5" />,
    },
    {
      id: 'library',
      label: 'المكتبة',
      mobileLabel: 'المكتبة',
      icon: <ScrollText className="w-5 h-5" />,
    },
  ];

  const accountButtonLabel = isAdmin ? 'الأدمن' : user?.isAnonymous ? 'المزامنة' : user ? 'حسابي' : 'الحساب';

  return (
    <ErrorBoundary>
      <div
        dir="rtl"
        className="min-h-screen bg-[#f7f4ed] dark:bg-[#0f1714] text-[#1c241e] dark:text-[#ece8df] flex flex-col"
      >
        {/* Top Bar: 3 clean zones (Brand — 4 single-line anchor links — 1 primary action) */}
        <header className="sticky top-0 z-30 bg-[#f7f4ed]/90 dark:bg-[#0f1714]/90 backdrop-blur-md border-b border-[#e6dfd1] dark:border-[#223029]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 md:gap-8">
            <div className="flex items-center gap-3 min-w-0 shrink-0">
              <a
                href="#overview"
                onClick={(e) => {
                  e.preventDefault();
                  navigateToSection('overview');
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
                const isActive = activeSection === item.id;
                return (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToSection(item.id);
                    }}
                    aria-current={isActive ? 'location' : undefined}
                    className={`min-h-[44px] inline-flex items-center px-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                      isActive
                        ? 'text-[#1b4332] dark:text-[#52b788] border-[#1b4332] dark:border-[#52b788] font-semibold'
                        : 'border-transparent hover:text-[#1c241e] dark:hover:text-[#ece8df]'
                    }`}
                  >
                    {item.label}
                  </a>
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

        {/* Unified Single-Platform Content */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-8 pb-24 md:pb-12 space-y-12 sm:space-y-14">
          {/* 1. Overview / Countdown / Stages / Wird */}
          <section
            id="overview"
            ref={(el) => {
              sectionRefs.current.overview = el;
            }}
            className="scroll-mt-20"
          >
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
              onNavigateSection={navigateToSection}
            />
          </section>

          {/* 2. Adhkar & Electronic Tasbih */}
          <section
            id="adhkar"
            ref={(el) => {
              sectionRefs.current.adhkar = el;
            }}
            aria-labelledby="section-adhkar-title"
            className="scroll-mt-20 pt-8 sm:pt-10 border-t border-[#e6dfd1] dark:border-[#223029] space-y-5"
          >
            <header className="flex items-center justify-between gap-3 flex-wrap">
              <div className="space-y-1">
                <h2
                  id="section-adhkar-title"
                  className="text-xl sm:text-2xl font-bold text-[#1c241e] dark:text-[#ece8df]"
                >
                  الأذكار والسبحة الإلكترونية
                </h2>
                <p className="text-xs sm:text-sm text-[#556157] dark:text-[#a6b5ac]">
                  أذكار الصباح والمساء وسبحة يومية بحفظ تلقائي واحتساب فوري للنقاط
                </p>
              </div>
            </header>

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
          </section>

          {/* 3. Full Medina Mushaf */}
          <section
            id="quran"
            ref={(el) => {
              sectionRefs.current.quran = el;
            }}
            aria-labelledby="section-quran-title"
            className="scroll-mt-20 pt-8 sm:pt-10 border-t border-[#e6dfd1] dark:border-[#223029] space-y-5"
          >
            <header className="space-y-1">
              <h2
                id="section-quran-title"
                className="text-xl sm:text-2xl font-bold text-[#1c241e] dark:text-[#ece8df]"
              >
                المصحف الشريف
              </h2>
              <p className="text-xs sm:text-sm text-[#556157] dark:text-[#a6b5ac]">
                تلاوة المصحف كاملًا بنظام الصفحات المتصلة مع حفظ تلقائي لآخر موضع قراءة بدون إنترنت
              </p>
            </header>

            <QuranSection
              bookmarkSurah={progress.quranBookmarkSurah}
              bookmarkAyah={progress.quranBookmarkAyah}
              onSaveBookmark={(surahNumber, ayahNumber) =>
                updateProgress((prev) => saveQuranBookmark(prev, surahNumber, ayahNumber))
              }
            />
          </section>

          {/* 4. Hadiths & Stories of the Prophets */}
          <section
            id="library"
            ref={(el) => {
              sectionRefs.current.library = el;
            }}
            aria-labelledby="section-library-title"
            className="scroll-mt-20 pt-8 sm:pt-10 border-t border-[#e6dfd1] dark:border-[#223029] space-y-5"
          >
            <header className="space-y-1">
              <h2
                id="section-library-title"
                className="text-xl sm:text-2xl font-bold text-[#1c241e] dark:text-[#ece8df]"
              >
                الأحاديث وقصص الأنبياء
              </h2>
              <p className="text-xs sm:text-sm text-[#556157] dark:text-[#a6b5ac]">
                مختارات من الأحاديث والقصص النبوية وسير الأنبياء مع نقاط إضافية عند إتمام القراءة
              </p>
            </header>

            <LibrarySection
              progress={progress}
              onMarkRead={(kind, itemId, points) =>
                updateProgress((prev) =>
                  markLibraryRead(prev, kind, itemId, points, todayKey, activePeriod)
                )
              }
            />
          </section>
        </main>

        <footer className="hidden md:block border-t border-[#e6dfd1] dark:border-[#223029] bg-[#f2ede3]/70 dark:bg-[#0c1310] py-6">
          <div className="max-w-6xl mx-auto px-6 flex items-center justify-between gap-4 text-xs text-[#556157] dark:text-[#93a499]">
            <p className="flex items-center gap-2">
              <span className="font-quran text-base font-bold text-[#1b4332] dark:text-[#52b788]">
                مُسلِم
              </span>
              <span>· منصة إيمانية متكاملة تعمل أولًا بدون إنترنت.</span>
            </p>
            <a
              href="./admin.html"
              className="hover:text-[#1b4332] dark:hover:text-[#52b788] transition-colors"
            >
              لوحة الأدمن
            </a>
          </div>
        </footer>

        {/* Mobile Bottom Anchor Nav Bar (Thumb Zone) */}
        <nav
          aria-label="التنقل السفلي"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#fffdf9]/95 dark:bg-[#16211c]/95 backdrop-blur-md border-t border-[#e6dfd1] dark:border-[#25352e] pb-safe"
        >
          <div className="grid grid-cols-4 h-16 items-center">
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToSection(item.id);
                  }}
                  aria-current={isActive ? 'location' : undefined}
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
                </a>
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
          onEnableAnonymousSync={async () => {
            manualSignOutRef.current = false;
            anonAttemptedRef.current = true;
            await signInAsAnonymous();
          }}
          onAdminSignIn={async (email, password) => {
            manualSignOutRef.current = false;
            await signInAdminWithEmail(email, password);
          }}
          onSignOut={async () => {
            manualSignOutRef.current = true;
            await logOut();
          }}
          onSyncNow={handleManualSync}
        />
      </div>
    </ErrorBoundary>
  );
}
