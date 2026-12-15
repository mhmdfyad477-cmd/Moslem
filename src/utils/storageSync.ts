import {
  computeTotalPoints,
  createInitialProgress,
  evaluateDailyReset,
  getLocalDateKey,
  type StageId,
  type UserProgressState,
} from './muslimLogic';

const STORAGE_KEY = 'muslim_pwa_progress_v1';

function safeInt(value: unknown, fallback: number, min = 0): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(min, Math.floor(value))
    : fallback;
}

function safeStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function safeStage(value: unknown, fallback: StageId): StageId {
  return value === 'rajab' || value === 'shaban' || value === 'ramadan' ? value : fallback;
}

export function loadLocalProgress(): UserProgressState {
  const todayKey = getLocalDateKey();
  const fallback = createInitialProgress(todayKey);
  if (typeof window === 'undefined') return fallback;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsedRaw = JSON.parse(raw);
    if (!parsedRaw || typeof parsedRaw !== 'object' || Array.isArray(parsedRaw)) {
      return fallback;
    }
    const parsed = parsedRaw as Partial<UserProgressState>;

    const adhkarProgress: Record<string, number> = {};
    if (parsed.adhkarProgress && typeof parsed.adhkarProgress === 'object' && !Array.isArray(parsed.adhkarProgress)) {
      for (const [k, v] of Object.entries(parsed.adhkarProgress)) {
        if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
          adhkarProgress[k] = Math.floor(v);
        }
      }
    }

    const merged: UserProgressState = {
      ...fallback,
      uid: typeof parsed.uid === 'string' ? parsed.uid : fallback.uid,
      displayName:
        typeof parsed.displayName === 'string' && parsed.displayName.trim()
          ? parsed.displayName
          : fallback.displayName,
      stage: safeStage(parsed.stage, fallback.stage),
      streak: safeInt(parsed.streak, 0),
      lastActiveDate: typeof parsed.lastActiveDate === 'string' ? parsed.lastActiveDate : '',
      lastTaskResetDate:
        typeof parsed.lastTaskResetDate === 'string' && parsed.lastTaskResetDate
          ? parsed.lastTaskResetDate
          : fallback.lastTaskResetDate,
      wirdPoints: safeInt(parsed.wirdPoints, 0),
      hadithPoints: safeInt(parsed.hadithPoints, 0),
      storiesPoints: safeInt(parsed.storiesPoints, 0),
      adhkarPoints: safeInt(parsed.adhkarPoints, 0),
      tasbihPoints: safeInt(parsed.tasbihPoints, 0),
      totalPoints: 0,
      completedWirdIds: safeStringArray(parsed.completedWirdIds),
      completedHadithIds: safeStringArray(parsed.completedHadithIds),
      completedStoryIds: safeStringArray(parsed.completedStoryIds),
      completedDhikrTodayIds: safeStringArray(parsed.completedDhikrTodayIds),
      tasbihCount: safeInt(parsed.tasbihCount, 0),
      tasbihTarget: safeInt(parsed.tasbihTarget, fallback.tasbihTarget),
      tasbihPhraseId:
        typeof parsed.tasbihPhraseId === 'string' && parsed.tasbihPhraseId
          ? parsed.tasbihPhraseId
          : fallback.tasbihPhraseId,
      adhkarProgress,
      quranBookmarkSurah: Math.min(114, safeInt(parsed.quranBookmarkSurah, 1, 1)),
      quranBookmarkAyah: Math.min(286, safeInt(parsed.quranBookmarkAyah, 1, 1)),
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
    };
    merged.totalPoints = computeTotalPoints(merged);
    return evaluateDailyReset(merged, todayKey);
  } catch {
    return fallback;
  }
}

export function saveLocalProgress(state: UserProgressState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function mergeRemoteAndLocalProgress(
  local: UserProgressState,
  remote: Partial<UserProgressState> | null
): UserProgressState {
  if (!remote) return local;

  const completedHadithIds = Array.from(
    new Set([...(local.completedHadithIds || []), ...(remote.completedHadithIds || [])])
  ).slice(0, 100);
  const completedStoryIds = Array.from(
    new Set([...(local.completedStoryIds || []), ...(remote.completedStoryIds || [])])
  ).slice(0, 100);
  const completedWirdIds = Array.from(
    new Set([...(local.completedWirdIds || []), ...(remote.completedWirdIds || [])])
  ).slice(0, 60);

  const wirdPoints = Math.max(local.wirdPoints, remote.wirdPoints ?? 0);
  const hadithPoints = Math.max(local.hadithPoints, remote.hadithPoints ?? 0);
  const storiesPoints = Math.max(local.storiesPoints, remote.storiesPoints ?? 0);
  const adhkarPoints = Math.max(local.adhkarPoints, remote.adhkarPoints ?? 0);
  const tasbihPoints = Math.max(local.tasbihPoints, remote.tasbihPoints ?? 0);

  return {
    ...local,
    uid: remote.uid || local.uid,
    displayName: remote.displayName || local.displayName,
    stage: safeStage(remote.stage, local.stage),
    streak: Math.max(local.streak, remote.streak ?? 0),
    lastActiveDate:
      (remote.lastActiveDate || '') > local.lastActiveDate
        ? remote.lastActiveDate || ''
        : local.lastActiveDate,
    wirdPoints,
    hadithPoints,
    storiesPoints,
    adhkarPoints,
    tasbihPoints,
    totalPoints: computeTotalPoints({
      wirdPoints,
      hadithPoints,
      storiesPoints,
      adhkarPoints,
      tasbihPoints,
    }),
    completedWirdIds,
    completedHadithIds,
    completedStoryIds,
    tasbihCount: Math.max(local.tasbihCount, remote.tasbihCount ?? 0),
    tasbihTarget: remote.tasbihTarget ?? local.tasbihTarget,
    quranBookmarkSurah:
      local.quranBookmarkSurah !== 1
        ? local.quranBookmarkSurah
        : (remote.quranBookmarkSurah ?? 1),
    quranBookmarkAyah:
      local.quranBookmarkAyah !== 1
        ? local.quranBookmarkAyah
        : (remote.quranBookmarkAyah ?? 1),
  };
}
