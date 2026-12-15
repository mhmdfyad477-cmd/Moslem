export type StageId = 'rajab' | 'shaban' | 'ramadan';

export interface WirdTask {
  id: string;
  stage: StageId;
  title: string;
  subtitle: string;
  points: number;
}

export interface UserProgressState {
  uid: string;
  displayName: string;
  stage: StageId;
  streak: number;
  lastActiveDate: string;
  lastTaskResetDate: string;
  wirdPoints: number;
  hadithPoints: number;
  storiesPoints: number;
  adhkarPoints: number;
  tasbihPoints: number;
  totalPoints: number;
  completedWirdIds: string[];
  completedHadithIds: string[];
  completedStoryIds: string[];
  completedDhikrTodayIds: string[];
  tasbihCount: number;
  tasbihTarget: number;
  tasbihPhraseId: string;
  adhkarProgress: Record<string, number>;
  quranBookmarkSurah: number;
  quranBookmarkAyah: number;
  theme: 'light' | 'dark';
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  stage: StageId;
  streak: number;
  wirdPoints: number;
  hadithPoints: number;
  storiesPoints: number;
  adhkarPoints: number;
  tasbihPoints: number;
  totalPoints: number;
  lastActiveDate: string;
}

export type LeaderboardCategory = 'total' | 'wird' | 'hadith' | 'stories' | 'streak';

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getYesterdayKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return getLocalDateKey(dt);
}

export function createInitialProgress(todayKey: string = getLocalDateKey()): UserProgressState {
  return {
    uid: '',
    displayName: 'مستخدم مُسلِم',
    stage: 'rajab',
    streak: 0,
    lastActiveDate: '',
    lastTaskResetDate: todayKey,
    wirdPoints: 0,
    hadithPoints: 0,
    storiesPoints: 0,
    adhkarPoints: 0,
    tasbihPoints: 0,
    totalPoints: 0,
    completedWirdIds: [],
    completedHadithIds: [],
    completedStoryIds: [],
    completedDhikrTodayIds: [],
    tasbihCount: 0,
    tasbihTarget: 33,
    tasbihPhraseId: 'subhanallah',
    adhkarProgress: {},
    quranBookmarkSurah: 1,
    quranBookmarkAyah: 1,
    theme: 'light',
  };
}

export function computeTotalPoints(
  state: Pick<UserProgressState, 'wirdPoints' | 'hadithPoints' | 'storiesPoints'> & {
    adhkarPoints?: number;
    tasbihPoints?: number;
  }
): number {
  return (
    Math.max(0, state.wirdPoints) +
    Math.max(0, state.hadithPoints) +
    Math.max(0, state.storiesPoints) +
    Math.max(0, state.adhkarPoints ?? 0) +
    Math.max(0, state.tasbihPoints ?? 0)
  );
}

export function getDhikrPoints(repeat: number): number {
  return repeat >= 100 ? 10 : 5;
}

export function evaluateDailyReset(state: UserProgressState, todayKey: string): UserProgressState {
  if (state.lastTaskResetDate === todayKey) {
    return state;
  }
  const yesterdayKey = getYesterdayKey(todayKey);
  const keepStreak = state.lastActiveDate === todayKey || state.lastActiveDate === yesterdayKey;

  return {
    ...state,
    lastTaskResetDate: todayKey,
    completedWirdIds: [],
    completedDhikrTodayIds: [],
    adhkarProgress: {},
    streak: keepStreak ? state.streak : 0,
  };
}

export function recordDailyActivity(state: UserProgressState, todayKey: string): UserProgressState {
  if (state.lastActiveDate === todayKey) {
    return state;
  }
  const yesterdayKey = getYesterdayKey(todayKey);
  const nextStreak = state.lastActiveDate === yesterdayKey ? state.streak + 1 : 1;

  return {
    ...state,
    streak: nextStreak,
    lastActiveDate: todayKey,
  };
}

export const STAGE_HIJRI_MONTH: Record<StageId, number> = {
  rajab: 7,
  shaban: 8,
  ramadan: 9,
};

export const HIJRI_MONTH_NAMES = [
  'محرم',
  'صفر',
  'ربيع الأول',
  'ربيع الآخر',
  'جمادى الأولى',
  'جمادى الآخرة',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذو القعدة',
  'ذو الحجة',
] as const;

export interface HijriDateInfo {
  day: number;
  month: number;
  year: number;
  monthName: string;
  formattedFull: string;
  formattedShort: string;
}

export function toArabicDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

export function getHijriDateInfo(date: Date = new Date()): HijriDateInfo {
  let day = 1;
  let month = 7;
  let year = 1448;

  for (const calendar of ['islamic-umalqura', 'islamic']) {
    try {
      const parts = new Intl.DateTimeFormat(`en-u-ca-${calendar}`, {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric',
      }).formatToParts(date);

      const d = Number(parts.find((p) => p.type === 'day')?.value);
      const m = Number(parts.find((p) => p.type === 'month')?.value);
      const y = Number(parts.find((p) => p.type === 'year')?.value);

      if (Number.isFinite(d) && Number.isFinite(m) && Number.isFinite(y) && m >= 1 && m <= 12) {
        day = d;
        month = m;
        year = y;
        break;
      }
    } catch {
      // Try next calendar identifier
    }
  }

  const monthName = HIJRI_MONTH_NAMES[month - 1] ?? 'رجب';
  const formattedShort = `${toArabicDigits(day)} ${monthName} ${toArabicDigits(year)} هـ`;

  let weekday = '';
  try {
    weekday = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      weekday: 'long',
    }).format(date);
  } catch {
    weekday = '';
  }

  const formattedFull = weekday ? `${weekday}، ${formattedShort}` : formattedShort;

  return {
    day,
    month,
    year,
    monthName,
    formattedFull,
    formattedShort,
  };
}

export function isStageUnlocked(stage: StageId, hijriMonth: number): boolean {
  if (hijriMonth < 7 || hijriMonth > 9) {
    return false;
  }
  return hijriMonth >= STAGE_HIJRI_MONTH[stage];
}

export function getDefaultStageForHijriMonth(hijriMonth: number): StageId {
  if (hijriMonth === 9) return 'ramadan';
  if (hijriMonth === 8) return 'shaban';
  return 'rajab';
}

export function getEffectiveStage(requestedStage: StageId, hijriMonth: number): StageId {
  if (isStageUnlocked(requestedStage, hijriMonth)) {
    return requestedStage;
  }
  return getDefaultStageForHijriMonth(hijriMonth);
}

export function getDaysUntilHijriMonth(
  currentHijri: Pick<HijriDateInfo, 'day' | 'month'>,
  targetMonth: number
): number {
  if (currentHijri.month === targetMonth) return 0;
  const monthsDiff =
    targetMonth > currentHijri.month
      ? targetMonth - currentHijri.month
      : 12 - currentHijri.month + targetMonth;
  return Math.max(1, Math.round(monthsDiff * 29.5 - (currentHijri.day - 1)));
}

export function setStage(
  state: UserProgressState,
  stage: StageId,
  hijriMonth?: number
): UserProgressState {
  if (typeof hijriMonth === 'number' && !isStageUnlocked(stage, hijriMonth)) {
    return state;
  }
  return {
    ...state,
    stage,
  };
}

export function toggleWirdTask(
  state: UserProgressState,
  taskId: string,
  points: number,
  todayKey: string
): UserProgressState {
  const base = evaluateDailyReset(state, todayKey);
  const exists = base.completedWirdIds.includes(taskId);

  if (exists) {
    const nextWirdPoints = Math.max(0, base.wirdPoints - points);
    const nextState: UserProgressState = {
      ...base,
      completedWirdIds: base.completedWirdIds.filter((id) => id !== taskId),
      wirdPoints: nextWirdPoints,
      totalPoints: computeTotalPoints({
        wirdPoints: nextWirdPoints,
        hadithPoints: base.hadithPoints,
        storiesPoints: base.storiesPoints,
        adhkarPoints: base.adhkarPoints,
        tasbihPoints: base.tasbihPoints,
      }),
    };
    return nextState;
  }

  const withActivity = recordDailyActivity(base, todayKey);
  const nextWirdPoints = withActivity.wirdPoints + points;
  return {
    ...withActivity,
    completedWirdIds: [...withActivity.completedWirdIds, taskId],
    wirdPoints: nextWirdPoints,
    totalPoints: computeTotalPoints({
      wirdPoints: nextWirdPoints,
      hadithPoints: withActivity.hadithPoints,
      storiesPoints: withActivity.storiesPoints,
      adhkarPoints: withActivity.adhkarPoints,
      tasbihPoints: withActivity.tasbihPoints,
    }),
  };
}

export function markLibraryRead(
  state: UserProgressState,
  kind: 'hadith' | 'story',
  itemId: string,
  points: number,
  todayKey: string
): UserProgressState {
  const base = evaluateDailyReset(state, todayKey);

  if (kind === 'hadith') {
    if (base.completedHadithIds.includes(itemId)) {
      return base;
    }
    const withActivity = recordDailyActivity(base, todayKey);
    const nextHadithPoints = withActivity.hadithPoints + points;
    return {
      ...withActivity,
      completedHadithIds: [...withActivity.completedHadithIds, itemId],
      hadithPoints: nextHadithPoints,
      totalPoints: computeTotalPoints({
        wirdPoints: withActivity.wirdPoints,
        hadithPoints: nextHadithPoints,
        storiesPoints: withActivity.storiesPoints,
        adhkarPoints: withActivity.adhkarPoints,
        tasbihPoints: withActivity.tasbihPoints,
      }),
    };
  }

  if (base.completedStoryIds.includes(itemId)) {
    return base;
  }
  const withActivity = recordDailyActivity(base, todayKey);
  const nextStoriesPoints = withActivity.storiesPoints + points;
  return {
    ...withActivity,
    completedStoryIds: [...withActivity.completedStoryIds, itemId],
    storiesPoints: nextStoriesPoints,
    totalPoints: computeTotalPoints({
      wirdPoints: withActivity.wirdPoints,
      hadithPoints: withActivity.hadithPoints,
      storiesPoints: nextStoriesPoints,
      adhkarPoints: withActivity.adhkarPoints,
      tasbihPoints: withActivity.tasbihPoints,
    }),
  };
}

export function incrementTasbih(
  state: UserProgressState,
  todayKey?: string
): UserProgressState {
  const base = todayKey ? recordDailyActivity(evaluateDailyReset(state, todayKey), todayKey) : state;
  const nextTasbihPoints = base.tasbihPoints + 1;
  return {
    ...base,
    tasbihCount: base.tasbihCount + 1,
    tasbihPoints: nextTasbihPoints,
    totalPoints: computeTotalPoints({
      wirdPoints: base.wirdPoints,
      hadithPoints: base.hadithPoints,
      storiesPoints: base.storiesPoints,
      adhkarPoints: base.adhkarPoints,
      tasbihPoints: nextTasbihPoints,
    }),
  };
}

export function resetTasbih(state: UserProgressState): UserProgressState {
  return {
    ...state,
    tasbihCount: 0,
  };
}

export function setTasbihTarget(state: UserProgressState, target: number): UserProgressState {
  return {
    ...state,
    tasbihTarget: Math.max(0, Math.min(100000, target)),
  };
}

export function incrementDhikrProgress(
  state: UserProgressState,
  dhikrId: string,
  maxRepeat: number,
  points: number = getDhikrPoints(maxRepeat),
  todayKey?: string
): UserProgressState {
  const base = todayKey ? evaluateDailyReset(state, todayKey) : state;
  const current = base.adhkarProgress[dhikrId] ?? 0;
  if (current >= maxRepeat) {
    return base;
  }
  const nextCount = current + 1;
  const justCompleted = nextCount >= maxRepeat;
  const completedToday = base.completedDhikrTodayIds ?? [];
  const alreadyAwardedToday = completedToday.includes(dhikrId);

  if (justCompleted && !alreadyAwardedToday) {
    const withActivity = todayKey ? recordDailyActivity(base, todayKey) : base;
    const nextAdhkarPoints = withActivity.adhkarPoints + Math.max(0, points);
    return {
      ...withActivity,
      adhkarProgress: {
        ...withActivity.adhkarProgress,
        [dhikrId]: nextCount,
      },
      completedDhikrTodayIds: [...completedToday, dhikrId],
      adhkarPoints: nextAdhkarPoints,
      totalPoints: computeTotalPoints({
        wirdPoints: withActivity.wirdPoints,
        hadithPoints: withActivity.hadithPoints,
        storiesPoints: withActivity.storiesPoints,
        adhkarPoints: nextAdhkarPoints,
        tasbihPoints: withActivity.tasbihPoints,
      }),
    };
  }

  return {
    ...base,
    adhkarProgress: {
      ...base.adhkarProgress,
      [dhikrId]: nextCount,
    },
  };
}

export function resetDhikrProgress(state: UserProgressState, dhikrId: string): UserProgressState {
  const next = { ...state.adhkarProgress };
  delete next[dhikrId];
  return {
    ...state,
    adhkarProgress: next,
  };
}

export function saveQuranBookmark(
  state: UserProgressState,
  surahNumber: number,
  ayahNumber: number
): UserProgressState {
  const clampedSurah = Math.max(1, Math.min(114, surahNumber));
  const clampedAyah = Math.max(1, Math.min(286, ayahNumber));
  return {
    ...state,
    quranBookmarkSurah: clampedSurah,
    quranBookmarkAyah: clampedAyah,
  };
}

export function getStageProgress(
  state: UserProgressState,
  stageTasks: WirdTask[]
): { completedCount: number; totalCount: number; percent: number } {
  const totalCount = stageTasks.length;
  if (totalCount === 0) {
    return { completedCount: 0, totalCount: 0, percent: 0 };
  }
  const taskIdSet = new Set(stageTasks.map((t) => t.id));
  const completedCount = state.completedWirdIds.filter((id) => taskIdSet.has(id)).length;
  const percent = Math.round((completedCount / totalCount) * 100);
  return { completedCount, totalCount, percent };
}

export function sortTopTenByCategory(
  entries: LeaderboardEntry[],
  category: LeaderboardCategory
): LeaderboardEntry[] {
  const getMetric = (entry: LeaderboardEntry): number => {
    switch (category) {
      case 'wird':
        return entry.wirdPoints;
      case 'hadith':
        return entry.hadithPoints;
      case 'stories':
        return entry.storiesPoints;
      case 'streak':
        return entry.streak;
      case 'total':
      default:
        return entry.totalPoints;
    }
  };

  return [...entries]
    .sort((a, b) => {
      const diff = getMetric(b) - getMetric(a);
      if (diff !== 0) return diff;
      const streakDiff = b.streak - a.streak;
      if (streakDiff !== 0) return streakDiff;
      return b.totalPoints - a.totalPoints;
    })
    .slice(0, 10);
}

export function normalizeArabic(text: string): string {
  return text
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[ٱأإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim()
    .toLowerCase();
}

export interface MushafSourceSurah {
  number: number;
  name: string;
  revelationType: 'مكية' | 'مدنية';
  ayahCount: number;
  virtue: string;
  startPage?: number;
  ayahs: string[];
  ayahPages?: number[];
  ayahJuzs?: number[];
}

export interface MushafPageAyah {
  ayahNumber: number;
  text: string;
}

export interface MushafPageSegment {
  surahNumber: number;
  surahName: string;
  revelationType: 'مكية' | 'مدنية';
  ayahCount: number;
  virtue: string;
  showBasmalah: boolean;
  ayahs: MushafPageAyah[];
}

export interface MushafPageData {
  pageNumber: number;
  juzNumber: number;
  surahNames: string[];
  segments: MushafPageSegment[];
}

export function buildMushafPages(surahs: MushafSourceSurah[]): MushafPageData[] {
  const hasRealPages = surahs.some(
    (s) => Array.isArray(s.ayahPages) && s.ayahPages.length === s.ayahs.length
  );

  if (!hasRealPages) {
    return surahs.map((surah, idx) => ({
      pageNumber: idx + 1,
      juzNumber: 1,
      surahNames: [surah.name],
      segments: [
        {
          surahNumber: surah.number,
          surahName: surah.name,
          revelationType: surah.revelationType,
          ayahCount: surah.ayahCount,
          virtue: surah.virtue,
          showBasmalah: surah.number !== 1 && surah.number !== 9,
          ayahs: surah.ayahs.map((text, ayahIdx) => ({
            ayahNumber: ayahIdx + 1,
            text,
          })),
        },
      ],
    }));
  }

  const pageMap = new Map<number, MushafPageData>();

  for (const surah of surahs) {
    const pages = surah.ayahPages;
    const juzs = surah.ayahJuzs;
    if (!pages) continue;

    for (let i = 0; i < surah.ayahs.length; i++) {
      const ayahNumber = i + 1;
      const pageNumber = pages[i] ?? 1;
      const juzNumber = juzs?.[i] ?? 1;
      let page = pageMap.get(pageNumber);
      if (!page) {
        page = {
          pageNumber,
          juzNumber,
          surahNames: [],
          segments: [],
        };
        pageMap.set(pageNumber, page);
      }

      let segment = page.segments[page.segments.length - 1];
      if (!segment || segment.surahNumber !== surah.number) {
        segment = {
          surahNumber: surah.number,
          surahName: surah.name,
          revelationType: surah.revelationType,
          ayahCount: surah.ayahCount,
          virtue: surah.virtue,
          showBasmalah: ayahNumber === 1 && surah.number !== 1 && surah.number !== 9,
          ayahs: [],
        };
        page.segments.push(segment);
        if (!page.surahNames.includes(surah.name)) {
          page.surahNames.push(surah.name);
        }
      }

      segment.ayahs.push({
        ayahNumber,
        text: surah.ayahs[i],
      });
    }
  }

  return Array.from(pageMap.values()).sort((a, b) => a.pageNumber - b.pageNumber);
}

export function findPageForAyah(
  pages: MushafPageData[],
  surahNumber: number,
  ayahNumber: number
): number {
  for (const page of pages) {
    for (const seg of page.segments) {
      if (
        seg.surahNumber === surahNumber &&
        seg.ayahs.some((a) => a.ayahNumber === ayahNumber)
      ) {
        return page.pageNumber;
      }
    }
  }
  return pages[0]?.pageNumber ?? 1;
}
