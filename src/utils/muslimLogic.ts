export type StageId = 'rajab' | 'shaban' | 'ramadan';
export type PointsPeriod = 'rajab_shaban' | 'ramadan' | 'general';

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
  contactEmail: string;
  stage: StageId;
  streak: number;
  lastActiveDate: string;
  lastTaskResetDate: string;
  wirdPoints: number;
  hadithPoints: number;
  storiesPoints: number;
  adhkarPoints: number;
  tasbihPoints: number;
  rajabShabanPoints: number;
  ramadanPoints: number;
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
  contactEmail?: string;
  stage: StageId;
  streak: number;
  wirdPoints: number;
  hadithPoints: number;
  storiesPoints: number;
  adhkarPoints: number;
  tasbihPoints: number;
  rajabShabanPoints: number;
  ramadanPoints: number;
  totalPoints: number;
  lastActiveDate: string;
}

export type LeaderboardCategory =
  | 'total'
  | 'rajab_shaban'
  | 'ramadan'
  | 'wird'
  | 'hadith'
  | 'stories'
  | 'streak';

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
    contactEmail: '',
    stage: 'rajab',
    streak: 0,
    lastActiveDate: '',
    lastTaskResetDate: todayKey,
    wirdPoints: 0,
    hadithPoints: 0,
    storiesPoints: 0,
    adhkarPoints: 0,
    tasbihPoints: 0,
    rajabShabanPoints: 0,
    ramadanPoints: 0,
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

export function clampSeasonalPoints(
  rajabShabanPoints: number,
  ramadanPoints: number,
  totalPoints: number
): { rajabShabanPoints: number; ramadanPoints: number } {
  const safeTotal = Math.max(0, Math.floor(Number.isFinite(totalPoints) ? totalPoints : 0));
  const rs = Math.min(
    safeTotal,
    Math.max(0, Math.floor(Number.isFinite(rajabShabanPoints) ? rajabShabanPoints : 0))
  );
  const rm = Math.min(
    safeTotal - rs,
    Math.max(0, Math.floor(Number.isFinite(ramadanPoints) ? ramadanPoints : 0))
  );
  return { rajabShabanPoints: rs, ramadanPoints: rm };
}

export function getStagePointsPeriod(stage: StageId): PointsPeriod {
  return stage === 'ramadan' ? 'ramadan' : 'rajab_shaban';
}

export function getPointsPeriod(
  stage: StageId,
  hijriMonth: number,
  isAdmin = false
): PointsPeriod {
  if (isAdmin) {
    return getStagePointsPeriod(stage);
  }
  if (hijriMonth === 9) return 'ramadan';
  if (hijriMonth === 7 || hijriMonth === 8) return 'rajab_shaban';
  return 'general';
}

function applySeasonalDelta(
  state: Pick<UserProgressState, 'rajabShabanPoints' | 'ramadanPoints'>,
  period: PointsPeriod,
  delta: number,
  nextTotal: number
): { rajabShabanPoints: number; ramadanPoints: number } {
  const rs = Math.max(0, state.rajabShabanPoints ?? 0);
  const rm = Math.max(0, state.ramadanPoints ?? 0);
  const nextRs = period === 'rajab_shaban' ? Math.max(0, rs + delta) : rs;
  const nextRm = period === 'ramadan' ? Math.max(0, rm + delta) : rm;
  return clampSeasonalPoints(nextRs, nextRm, nextTotal);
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

let cachedHijriPartsFormatters: Intl.DateTimeFormat[] | null = null;
let cachedHijriWeekdayFormatter: Intl.DateTimeFormat | null | undefined = undefined;

function getHijriNumericParts(date: Date): { day: number; month: number; year: number } {
  if (!cachedHijriPartsFormatters) {
    cachedHijriPartsFormatters = [];
    for (const calendar of ['islamic-umalqura', 'islamic']) {
      try {
        cachedHijriPartsFormatters.push(
          new Intl.DateTimeFormat(`en-u-ca-${calendar}`, {
            day: 'numeric',
            month: 'numeric',
            year: 'numeric',
          })
        );
      } catch {
        // Ignore unsupported calendar identifier
      }
    }
  }

  for (const formatter of cachedHijriPartsFormatters) {
    try {
      const parts = formatter.formatToParts(date);
      const d = Number(parts.find((p) => p.type === 'day')?.value);
      const m = Number(parts.find((p) => p.type === 'month')?.value);
      const y = Number(parts.find((p) => p.type === 'year')?.value);
      if (Number.isFinite(d) && Number.isFinite(m) && Number.isFinite(y) && m >= 1 && m <= 12) {
        return { day: d, month: m, year: y };
      }
    } catch {
      // Try next formatter
    }
  }

  return { day: 1, month: 7, year: 1448 };
}

export function getHijriDateInfo(date: Date = new Date()): HijriDateInfo {
  const { day, month, year } = getHijriNumericParts(date);
  const monthName = HIJRI_MONTH_NAMES[month - 1] ?? 'رجب';
  const formattedShort = `${toArabicDigits(day)} ${monthName} ${toArabicDigits(year)} هـ`;

  if (cachedHijriWeekdayFormatter === undefined) {
    try {
      cachedHijriWeekdayFormatter = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
        weekday: 'long',
      });
    } catch {
      cachedHijriWeekdayFormatter = null;
    }
  }

  let weekday = '';
  if (cachedHijriWeekdayFormatter) {
    try {
      weekday = cachedHijriWeekdayFormatter.format(date);
    } catch {
      weekday = '';
    }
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

export function isPostRamadanPeriod(hijriMonth: number): boolean {
  return hijriMonth < 7 || hijriMonth > 9;
}

export function isStageUnlocked(
  stage: StageId,
  hijriMonth: number,
  isAdmin = false
): boolean {
  if (isAdmin) {
    return true;
  }
  if (isPostRamadanPeriod(hijriMonth)) {
    return false;
  }
  return hijriMonth >= STAGE_HIJRI_MONTH[stage];
}

export function getDefaultStageForHijriMonth(hijriMonth: number): StageId {
  if (hijriMonth === 9) return 'ramadan';
  if (hijriMonth === 8) return 'shaban';
  return 'rajab';
}

export function getEffectiveStage(
  requestedStage: StageId,
  hijriMonth: number,
  isAdmin = false
): StageId {
  if (isAdmin || isStageUnlocked(requestedStage, hijriMonth)) {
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

export function findNextHijriMonthStart(fromDate: Date, targetMonth: number): Date {
  const probe = new Date(
    fromDate.getFullYear(),
    fromDate.getMonth(),
    fromDate.getDate() + 1,
    12,
    0,
    0,
    0
  );
  for (let i = 0; i < 380; i++) {
    const info = getHijriNumericParts(probe);
    if (info.month === targetMonth && info.day === 1) {
      return new Date(probe.getFullYear(), probe.getMonth(), probe.getDate(), 0, 0, 0, 0);
    }
    probe.setDate(probe.getDate() + 1);
  }
  const fallbackDays = getDaysUntilHijriMonth(getHijriNumericParts(fromDate), targetMonth);
  return new Date(
    fromDate.getFullYear(),
    fromDate.getMonth(),
    fromDate.getDate() + Math.max(1, fallbackDays),
    0,
    0,
    0,
    0
  );
}

export interface SeasonCountdownTarget {
  label: string;
  secondaryLabel: string;
  targetMonth: number;
  targetDate: Date;
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
}

export function getSeasonCountdownTarget(now: Date = new Date()): SeasonCountdownTarget {
  const current = getHijriNumericParts(now);
  const msPerDay = 86_400_000;

  if (current.month === 7) {
    const targetDate = findNextHijriMonthStart(now, 8);
    const ramadanStart = findNextHijriMonthStart(now, 9);
    const ramadanDays = Math.max(1, Math.ceil((ramadanStart.getTime() - now.getTime()) / msPerDay));
    return {
      label: 'المتبقي على بداية شهر شعبان',
      secondaryLabel: `ويتبقى نحو ${toArabicDigits(ramadanDays)} يومًا على رمضان`,
      targetMonth: 8,
      targetDate,
    };
  }

  if (current.month === 8) {
    const targetDate = findNextHijriMonthStart(now, 9);
    return {
      label: 'المتبقي على شهر رمضان المبارك',
      secondaryLabel: 'مرحلة السقيا — استعد لموسم الحصاد',
      targetMonth: 9,
      targetDate,
    };
  }

  if (current.month === 9) {
    const targetDate = findNextHijriMonthStart(now, 10);
    return {
      label: 'المتبقي على نهاية شهر رمضان',
      secondaryLabel: 'اغتنم الأيام والليالي المباركة بالذكر والقرآن',
      targetMonth: 10,
      targetDate,
    };
  }

  const targetDate = findNextHijriMonthStart(now, 7);
  const ramadanStart = findNextHijriMonthStart(now, 9);
  const ramadanDays = Math.max(1, Math.ceil((ramadanStart.getTime() - now.getTime()) / msPerDay));
  return {
    label: 'المتبقي على موسم رجب القادم',
    secondaryLabel: `ورمضان القادم بعد نحو ${toArabicDigits(ramadanDays)} يومًا`,
    targetMonth: 7,
    targetDate,
  };
}

export function getCountdownParts(now: Date, targetDate: Date): CountdownParts {
  const totalMs = Math.max(0, targetDate.getTime() - now.getTime());
  const totalSeconds = Math.floor(totalMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, totalMs };
}

export function setStage(
  state: UserProgressState,
  stage: StageId,
  hijriMonth?: number,
  isAdmin = false
): UserProgressState {
  if (typeof hijriMonth === 'number' && !isStageUnlocked(stage, hijriMonth, isAdmin)) {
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
  todayKey: string,
  period: PointsPeriod = taskId.startsWith('ramadan-') ? 'ramadan' : 'rajab_shaban'
): UserProgressState {
  const base = evaluateDailyReset(state, todayKey);
  const exists = base.completedWirdIds.includes(taskId);

  if (exists) {
    const nextWirdPoints = Math.max(0, base.wirdPoints - points);
    const nextTotal = computeTotalPoints({
      wirdPoints: nextWirdPoints,
      hadithPoints: base.hadithPoints,
      storiesPoints: base.storiesPoints,
      adhkarPoints: base.adhkarPoints,
      tasbihPoints: base.tasbihPoints,
    });
    const seasonal = applySeasonalDelta(base, period, -points, nextTotal);
    return {
      ...base,
      ...seasonal,
      completedWirdIds: base.completedWirdIds.filter((id) => id !== taskId),
      wirdPoints: nextWirdPoints,
      totalPoints: nextTotal,
    };
  }

  const withActivity = recordDailyActivity(base, todayKey);
  const nextWirdPoints = withActivity.wirdPoints + points;
  const nextTotal = computeTotalPoints({
    wirdPoints: nextWirdPoints,
    hadithPoints: withActivity.hadithPoints,
    storiesPoints: withActivity.storiesPoints,
    adhkarPoints: withActivity.adhkarPoints,
    tasbihPoints: withActivity.tasbihPoints,
  });
  const seasonal = applySeasonalDelta(withActivity, period, points, nextTotal);
  return {
    ...withActivity,
    ...seasonal,
    completedWirdIds: [...withActivity.completedWirdIds, taskId],
    wirdPoints: nextWirdPoints,
    totalPoints: nextTotal,
  };
}

export function markLibraryRead(
  state: UserProgressState,
  kind: 'hadith' | 'story',
  itemId: string,
  points: number,
  todayKey: string,
  period: PointsPeriod = getStagePointsPeriod(state.stage)
): UserProgressState {
  const base = evaluateDailyReset(state, todayKey);

  if (kind === 'hadith') {
    if (base.completedHadithIds.includes(itemId)) {
      return base;
    }
    const withActivity = recordDailyActivity(base, todayKey);
    const nextHadithPoints = withActivity.hadithPoints + points;
    const nextTotal = computeTotalPoints({
      wirdPoints: withActivity.wirdPoints,
      hadithPoints: nextHadithPoints,
      storiesPoints: withActivity.storiesPoints,
      adhkarPoints: withActivity.adhkarPoints,
      tasbihPoints: withActivity.tasbihPoints,
    });
    const seasonal = applySeasonalDelta(withActivity, period, points, nextTotal);
    return {
      ...withActivity,
      ...seasonal,
      completedHadithIds: [...withActivity.completedHadithIds, itemId],
      hadithPoints: nextHadithPoints,
      totalPoints: nextTotal,
    };
  }

  if (base.completedStoryIds.includes(itemId)) {
    return base;
  }
  const withActivity = recordDailyActivity(base, todayKey);
  const nextStoriesPoints = withActivity.storiesPoints + points;
  const nextTotal = computeTotalPoints({
    wirdPoints: withActivity.wirdPoints,
    hadithPoints: withActivity.hadithPoints,
    storiesPoints: nextStoriesPoints,
    adhkarPoints: withActivity.adhkarPoints,
    tasbihPoints: withActivity.tasbihPoints,
  });
  const seasonal = applySeasonalDelta(withActivity, period, points, nextTotal);
  return {
    ...withActivity,
    ...seasonal,
    completedStoryIds: [...withActivity.completedStoryIds, itemId],
    storiesPoints: nextStoriesPoints,
    totalPoints: nextTotal,
  };
}

export function incrementTasbih(
  state: UserProgressState,
  todayKey?: string,
  period: PointsPeriod = getStagePointsPeriod(state.stage)
): UserProgressState {
  const base = todayKey ? recordDailyActivity(evaluateDailyReset(state, todayKey), todayKey) : state;
  const nextTasbihPoints = base.tasbihPoints + 1;
  const nextTotal = computeTotalPoints({
    wirdPoints: base.wirdPoints,
    hadithPoints: base.hadithPoints,
    storiesPoints: base.storiesPoints,
    adhkarPoints: base.adhkarPoints,
    tasbihPoints: nextTasbihPoints,
  });
  const seasonal = applySeasonalDelta(base, period, 1, nextTotal);
  return {
    ...base,
    ...seasonal,
    tasbihCount: base.tasbihCount + 1,
    tasbihPoints: nextTasbihPoints,
    totalPoints: nextTotal,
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
  todayKey?: string,
  period: PointsPeriod = getStagePointsPeriod(state.stage)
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
    const award = Math.max(0, points);
    const nextAdhkarPoints = withActivity.adhkarPoints + award;
    const nextTotal = computeTotalPoints({
      wirdPoints: withActivity.wirdPoints,
      hadithPoints: withActivity.hadithPoints,
      storiesPoints: withActivity.storiesPoints,
      adhkarPoints: nextAdhkarPoints,
      tasbihPoints: withActivity.tasbihPoints,
    });
    const seasonal = applySeasonalDelta(withActivity, period, award, nextTotal);
    return {
      ...withActivity,
      ...seasonal,
      adhkarProgress: {
        ...withActivity.adhkarProgress,
        [dhikrId]: nextCount,
      },
      completedDhikrTodayIds: [...completedToday, dhikrId],
      adhkarPoints: nextAdhkarPoints,
      totalPoints: nextTotal,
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
      case 'rajab_shaban':
        return entry.rajabShabanPoints ?? 0;
      case 'ramadan':
        return entry.ramadanPoints ?? 0;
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

const CONTACT_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidContactEmail(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed) return true;
  if (trimmed.length > 120) return false;
  return CONTACT_EMAIL_REGEX.test(trimmed);
}

export function normalizeContactEmail(email: unknown): string {
  if (typeof email !== 'string') return '';
  const trimmed = email.trim().toLowerCase();
  if (!trimmed || trimmed.length > 120) return '';
  return CONTACT_EMAIL_REGEX.test(trimmed) ? trimmed : '';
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
