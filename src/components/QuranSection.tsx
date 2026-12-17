import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Search,
} from 'lucide-react';
import { QURAN_SURAHS, type Surah } from '../data/muslimData';
import {
  buildMushafPages,
  findPageForAyah,
  normalizeArabic,
  toArabicDigits,
} from '../utils/muslimLogic';

interface QuranSectionProps {
  bookmarkSurah: number;
  bookmarkAyah: number;
  onSaveBookmark: (surahNumber: number, ayahNumber: number) => void;
}

interface RawQuranSurah {
  number: number;
  name: string;
  revelationType: 'مكية' | 'مدنية';
  ayahCount: number;
  startPage?: number;
  ayahs: string[];
  ayahPages?: number[];
  ayahJuzs?: number[];
}

let cachedFullQuran: Surah[] | null = null;

function formatAyahCount(count: number): string {
  return count >= 3 && count <= 10 ? `${count} آيات` : `${count} آية`;
}

export const QuranSection: React.FC<QuranSectionProps> = ({
  bookmarkSurah,
  bookmarkAyah,
  onSaveBookmark,
}) => {
  const [surahs, setSurahs] = useState<Surah[]>(() => cachedFullQuran || QURAN_SURAHS);
  const [loadingFull, setLoadingFull] = useState<boolean>(() => !cachedFullQuran);
  const [currentPageNum, setCurrentPageNum] = useState<number>(() => {
    if (cachedFullQuran) {
      const initialPages = buildMushafPages(cachedFullQuran);
      return findPageForAyah(initialPages, bookmarkSurah, bookmarkAyah);
    }
    return 1;
  });
  const [userNavigated, setUserNavigated] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [pageJumpInput, setPageJumpInput] = useState('');
  const [fontSize, setFontSize] = useState<number>(24);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);
  const pageContainerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (cachedFullQuran) {
      setSurahs(cachedFullQuran);
      setLoadingFull(false);
      return;
    }

    let cancelled = false;
    fetch('./quran.json')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load quran.json');
        return res.json() as Promise<RawQuranSurah[]>;
      })
      .then((data) => {
        if (cancelled || !Array.isArray(data) || data.length === 0) return;
        const virtueMap = new Map(QURAN_SURAHS.map((s) => [s.number, s.virtue]));
        const hydrated: Surah[] = data.map((s) => ({
          ...s,
          virtue: virtueMap.get(s.number) || '',
        }));
        cachedFullQuran = hydrated;
        setSurahs(hydrated);
      })
      .catch(() => {
        // Fallback stays on bundled QURAN_SURAHS if quran.json is unavailable
      })
      .finally(() => {
        if (!cancelled) setLoadingFull(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const pages = useMemo(() => buildMushafPages(surahs), [surahs]);
  const totalPages = pages.length || 1;

  // Sync initial page to saved bookmark once full quran.json finishes loading
  useEffect(() => {
    if (!loadingFull && !userNavigated && pages.length > 0) {
      const targetPage = findPageForAyah(pages, bookmarkSurah, bookmarkAyah);
      setCurrentPageNum(targetPage);
    }
  }, [loadingFull, userNavigated, pages, bookmarkSurah, bookmarkAyah]);

  const currentPage =
    pages.find((p) => p.pageNumber === currentPageNum) || pages[0];

  const bookmarkedSurahObj =
    surahs.find((s) => s.number === bookmarkSurah) || surahs[0];
  const bookmarkedPageNum = useMemo(
    () => findPageForAyah(pages, bookmarkSurah, bookmarkAyah),
    [pages, bookmarkSurah, bookmarkAyah]
  );

  const filteredSurahs = useMemo(() => {
    const raw = searchTerm.trim();
    if (!raw) return surahs;
    const normalizedQuery = normalizeArabic(raw);
    return surahs.filter(
      (s) =>
        normalizeArabic(s.name).includes(normalizedQuery) ||
        String(s.number) === raw
    );
  }, [surahs, searchTerm]);

  const goToPage = (pageNum: number, shouldScrollTop = true) => {
    const clamped = Math.max(1, Math.min(totalPages, pageNum));
    setUserNavigated(true);
    setCurrentPageNum(clamped);
    if (shouldScrollTop) {
      window.setTimeout(() => {
        pageContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    }
  };

  // Keyboard page flipping only when the Mushaf page is visible and user is not typing
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const container = pageContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const isVisible = rect.top < window.innerHeight * 0.85 && rect.bottom > window.innerHeight * 0.2;
      if (!isVisible) return;

      if (e.key === 'ArrowLeft') {
        goToPage(currentPageNum + 1);
      } else if (e.key === 'ArrowRight') {
        goToPage(currentPageNum - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const handleBookmarkAyah = (surahNum: number, ayahNum: number, surahName: string) => {
    onSaveBookmark(surahNum, ayahNum);
    setSavedFeedback(`تم حفظ موضع القراءة: ${surahName} · الآية ${ayahNum} (صفحة ${currentPage?.pageNumber ?? 1})`);
    window.setTimeout(() => setSavedFeedback(null), 2800);
  };

  const handleBookmarkCurrentPage = () => {
    const firstSegment = currentPage?.segments[0];
    const firstAyah = firstSegment?.ayahs[0];
    if (!firstSegment || !firstAyah) return;
    handleBookmarkAyah(firstSegment.surahNumber, firstAyah.ayahNumber, firstSegment.surahName);
  };

  const handleJumpToBookmark = () => {
    goToPage(bookmarkedPageNum, true);
  };

  const handlePageJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number.parseInt(pageJumpInput, 10);
    if (!Number.isFinite(num)) return;
    goToPage(num, true);
    setPageJumpInput('');
  };

  const handleSelectSurah = (surah: Surah) => {
    const targetPage = surah.startPage ?? findPageForAyah(pages, surah.number, 1);
    goToPage(targetPage, true);
  };

  const activeSurahNumbersOnPage = new Set(
    currentPage?.segments.map((seg) => seg.surahNumber) || []
  );
  const isCurrentPageBookmarked = currentPage?.pageNumber === bookmarkedPageNum;
  const isCenteredSpecialPage =
    currentPage && (currentPage.pageNumber === 1 || currentPage.pageNumber === 2);

  return (
    <div className="space-y-5">
      {/* Bookmark Status Bar */}
      <section className="rounded-2xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-[#efe9dc] dark:bg-[#223029] flex items-center justify-center text-[#1b4332] dark:text-[#52b788] shrink-0">
            <BookmarkCheck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-[#556157] dark:text-[#a6b5ac]">
              آخر موضع قراءة محفوظ محليًا · المصحف الشريف ({totalPages} صفحة)
            </p>
            <p
              data-testid="quran-bookmark-label"
              className="text-sm sm:text-base font-bold text-[#1c241e] dark:text-[#ece8df]"
            >
              <span className="font-quran text-base sm:text-lg">{bookmarkedSurahObj.name}</span> · الآية{' '}
              {bookmarkAyah} · صفحة {bookmarkedPageNum}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleJumpToBookmark}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] text-xs sm:text-sm font-medium hover:bg-[#143326] transition-colors whitespace-nowrap"
        >
          الانتقال لآخر موضع
        </button>
      </section>

      {savedFeedback && (
        <div
          role="status"
          className="rounded-xl bg-[#e7f3ec] dark:bg-[#1b3629] border border-[#b7dcc6] dark:border-[#2b5842] px-4 py-2.5 text-xs sm:text-sm font-medium text-[#1b4332] dark:text-[#8de0b6]"
        >
          {savedFeedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Surah Index Sidebar */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-4 space-y-3">
          <div className="flex items-center justify-between px-1 text-xs text-[#556157] dark:text-[#a6b5ac]">
            <span>فهرس السور</span>
            <span className="tabular-nums font-medium">
              {loadingFull
                ? 'جاري تحميل المصحف...'
                : `${filteredSurahs.length} من ${surahs.length} سورة`}
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#647066] dark:text-[#93a499] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث باسم السورة أو رقمها..."
              aria-label="البحث في السور"
              className="w-full min-h-[44px] rounded-xl bg-[#f7f4ed] dark:bg-[#0f1714] border border-[#e0d8c8] dark:border-[#25352e] pr-10 pl-3 text-sm text-[#1c241e] dark:text-[#ece8df] placeholder:text-[#7c877d] focus:outline-none focus:ring-2 focus:ring-[#1b4332]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 max-h-[210px] lg:max-h-[560px] overflow-y-auto pl-1">
            {filteredSurahs.map((surah) => {
              const isSelected = activeSurahNumbersOnPage.has(surah.number);
              const isBookmarked = surah.number === bookmarkSurah;
              const startPage = surah.startPage ?? 1;
              return (
                <button
                  key={surah.number}
                  type="button"
                  onClick={() => handleSelectSurah(surah)}
                  className={`min-h-[48px] flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-right transition-colors ${
                    isSelected
                      ? 'bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714]'
                      : 'bg-[#f7f4ed] dark:bg-[#0f1714] text-[#1c241e] dark:text-[#ece8df] hover:bg-[#ece6d9] dark:hover:bg-[#1d2c25]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`tabular-nums text-xs font-bold h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-white/15 text-white dark:bg-[#0f1714]/20 dark:text-[#0f1714]'
                          : 'bg-[#e6dfd1] dark:bg-[#223029] text-[#49554b] dark:text-[#a6b5ac]'
                      }`}
                    >
                      {surah.number}
                    </span>
                    <div className="min-w-0">
                      <p className="font-quran text-base font-bold leading-snug truncate">
                        {surah.name}
                      </p>
                      <p
                        className={`text-[11px] truncate ${
                          isSelected
                            ? 'text-white/80 dark:text-[#0f1714]/80'
                            : 'text-[#647066] dark:text-[#93a499]'
                        }`}
                      >
                        {surah.revelationType} · {formatAyahCount(surah.ayahCount)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isBookmarked && (
                      <BookmarkCheck
                        className={`w-4 h-4 ${
                          isSelected
                            ? 'text-[#f5ecd7] dark:text-[#0f1714]'
                            : 'text-[#a67c2e] dark:text-[#d4af37]'
                        }`}
                      />
                    )}
                    <span
                      className={`tabular-nums text-[11px] font-medium px-1.5 py-0.5 rounded-md ${
                        isSelected
                          ? 'bg-white/15 text-white dark:bg-[#0f1714]/15 dark:text-[#0f1714]'
                          : 'bg-[#ece6d9] dark:bg-[#1b2922] text-[#556157] dark:text-[#a6b5ac]'
                      }`}
                    >
                      ص {startPage}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Mushaf Page Frame (Connected Ayahs) */}
        <article
          ref={pageContainerRef}
          className="lg:col-span-8 rounded-3xl bg-[#fffdf9] dark:bg-[#131d18] border-2 border-[#dfd5c3] dark:border-[#2a3c34] p-4 sm:p-7 space-y-5 shadow-sm"
        >
          {/* Mushaf Page Header */}
          <header className="space-y-3 pb-4 border-b border-[#e8e0d0] dark:border-[#23332c]">
            <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-medium text-[#7b6024] dark:text-[#d4af37]">
              <span className="font-quran text-base sm:text-lg text-[#1b4332] dark:text-[#52b788] font-bold truncate">
                {currentPage?.surahNames.join(' · ')}
              </span>
              <span className="shrink-0 tabular-nums">
                الجزء {toArabicDigits(currentPage?.juzNumber ?? 1)}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <form onSubmit={handlePageJumpSubmit} className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={totalPages}
                  value={pageJumpInput}
                  onChange={(e) => setPageJumpInput(e.target.value)}
                  placeholder={`صفحة (1-${totalPages})`}
                  aria-label="الانتقال إلى رقم صفحة"
                  className="w-28 min-h-[42px] rounded-xl bg-[#f7f4ed] dark:bg-[#0f1714] border border-[#e0d8c8] dark:border-[#25352e] px-2.5 text-xs text-[#1c241e] dark:text-[#ece8df] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1b4332]"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-3 rounded-xl border border-[#d6cdbc] dark:border-[#2c4037] text-xs font-medium hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25]"
                >
                  انتقال
                </button>
              </form>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleBookmarkCurrentPage}
                  className={`min-h-[42px] inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors ${
                    isCurrentPageBookmarked
                      ? 'bg-[#f5ecd7] border-[#d4af37] text-[#6e531b] dark:bg-[#2a2515] dark:border-[#d4af37] dark:text-[#e4c66d]'
                      : 'border-[#d6cdbc] dark:border-[#2c4037] text-[#1b4332] dark:text-[#52b788] hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25]'
                  }`}
                >
                  {isCurrentPageBookmarked ? (
                    <>
                      <BookmarkCheck className="w-4 h-4" />
                      <span>الصفحة محفوظة</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-4 h-4" />
                      <span>حفظ الصفحة</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setFontSize((f) => Math.max(18, f - 2))}
                  aria-label="تصغير خط المصحف"
                  className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl border border-[#d6cdbc] dark:border-[#2c4037] hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25]"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="tabular-nums text-xs font-medium px-0.5">
                  {fontSize}px
                </span>
                <button
                  type="button"
                  onClick={() => setFontSize((f) => Math.min(36, f + 2))}
                  aria-label="تكبير خط المصحف"
                  className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl border border-[#d6cdbc] dark:border-[#2c4037] hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </header>

          {/* Inner Mushaf Parchment Page */}
          <div
            data-testid="mushaf-page-canvas"
            className="rounded-2xl border border-[#e6dfd1] dark:border-[#25352e] bg-[#fbf8f1] dark:bg-[#0f1714] px-4 py-6 sm:px-8 sm:py-8 space-y-6"
          >
            {currentPage?.segments.map((seg) => {
              const startsSurahOnThisPage = seg.ayahs[0]?.ayahNumber === 1;
              return (
                <div key={`${currentPage.pageNumber}-${seg.surahNumber}`} className="space-y-4">
                  {startsSurahOnThisPage && (
                    <div className="rounded-xl border border-[#d6cdbc] dark:border-[#2e4037] bg-[#f3ede0] dark:bg-[#17241e] py-2.5 px-4 text-center space-y-1">
                      <h2 className="font-quran text-xl sm:text-2xl font-bold text-[#1b4332] dark:text-[#52b788]">
                        {seg.surahName}
                      </h2>
                      <p className="text-[11px] sm:text-xs text-[#556157] dark:text-[#a6b5ac]">
                        {seg.revelationType} · {formatAyahCount(seg.ayahCount)}
                        {seg.virtue ? ` · ${seg.virtue}` : ''}
                      </p>
                    </div>
                  )}

                  {seg.showBasmalah && (
                    <p className="text-center font-quran text-xl sm:text-2xl text-[#1b4332] dark:text-[#52b788] pt-1">
                      بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                    </p>
                  )}

                  {/* Connected Inline Ayahs */}
                  <div
                    dir="rtl"
                    data-testid={`mushaf-connected-text-${seg.surahNumber}`}
                    className={`font-quran text-[#1c241e] dark:text-[#ece8df] leading-[2.45] ${
                      isCenteredSpecialPage ? 'text-center' : 'text-right sm:text-justify'
                    }`}
                    style={{ fontSize: `${fontSize}px` }}
                  >
                    {seg.ayahs.map((ayah) => {
                      const isMarked =
                        bookmarkSurah === seg.surahNumber &&
                        bookmarkAyah === ayah.ayahNumber;
                      return (
                        <button
                          key={`${seg.surahNumber}-${ayah.ayahNumber}`}
                          type="button"
                          onClick={() =>
                            handleBookmarkAyah(
                              seg.surahNumber,
                              ayah.ayahNumber,
                              seg.surahName
                            )
                          }
                          aria-pressed={isMarked}
                          aria-label={`الآية ${ayah.ayahNumber} من ${seg.surahName} — حفظ موضع القراءة`}
                          className={`inline text-right rounded-lg px-1 py-0.5 transition-colors cursor-pointer ${
                            isMarked
                              ? 'bg-[#f5ecd7] dark:bg-[#2b2c17] ring-1 ring-[#d4af37]'
                              : 'hover:bg-[#efe8d8]/80 dark:hover:bg-[#1a2821]'
                          }`}
                        >
                          <span>{ayah.text}</span>{' '}
                          <span className="inline-block text-[#7b6024] dark:text-[#d4af37] text-[0.82em] px-0.5 select-none">
                            ﴿{toArabicDigits(ayah.ayahNumber)}﴾
                          </span>{' '}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <p className="text-center text-[11px] text-[#647066] dark:text-[#93a499] pt-2 border-t border-[#ece4d4] dark:border-[#223029]">
              اضغط على أي آية داخل الصفحة لحفظ موضع قراءتك عندها تلقائيًا
            </p>
          </div>

          {/* Bottom Mushaf Page Navigation */}
          <footer className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => goToPage((currentPage?.pageNumber ?? 1) - 1)}
              disabled={(currentPage?.pageNumber ?? 1) <= 1}
              className="min-h-[46px] inline-flex items-center gap-1.5 rounded-xl border border-[#d6cdbc] dark:border-[#2c4037] px-4 py-2 text-xs sm:text-sm font-medium text-[#1c241e] dark:text-[#ece8df] hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25] disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
              <span>الصفحة السابقة</span>
            </button>

            <span
              data-testid="mushaf-page-indicator"
              className="tabular-nums text-xs sm:text-sm font-bold text-[#1b4332] dark:text-[#52b788]"
            >
              صفحة {toArabicDigits(currentPage?.pageNumber ?? 1)} من {toArabicDigits(totalPages)}
            </span>

            <button
              type="button"
              onClick={() => goToPage((currentPage?.pageNumber ?? 1) + 1)}
              disabled={(currentPage?.pageNumber ?? 1) >= totalPages}
              className="min-h-[46px] inline-flex items-center gap-1.5 rounded-xl bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] px-4 py-2 text-xs sm:text-sm font-medium hover:bg-[#143326] disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <span>الصفحة التالية</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </footer>
        </article>
      </div>
    </div>
  );
};
