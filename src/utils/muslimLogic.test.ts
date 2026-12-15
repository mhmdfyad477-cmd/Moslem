import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMushafPages,
  createInitialProgress,
  evaluateDailyReset,
  findPageForAyah,
  getDaysUntilHijriMonth,
  getDhikrPoints,
  getEffectiveStage,
  getHijriDateInfo,
  getStageProgress,
  incrementDhikrProgress,
  incrementTasbih,
  isStageUnlocked,
  markLibraryRead,
  normalizeArabic,
  resetDhikrProgress,
  resetTasbih,
  saveQuranBookmark,
  setStage,
  sortTopTenByCategory,
  toggleWirdTask,
  type LeaderboardEntry,
  type WirdTask,
} from './muslimLogic';

test('toggling a wird task increments wirdPoints, totalPoints, and starts streak', () => {
  const initial = createInitialProgress('2026-02-01');
  const updated = toggleWirdTask(initial, 'rajab-fajr', 20, '2026-02-01');

  assert.equal(updated.wirdPoints, 20);
  assert.equal(updated.hadithPoints, 0);
  assert.equal(updated.storiesPoints, 0);
  assert.equal(updated.totalPoints, 20);
  assert.equal(updated.streak, 1);
  assert.equal(updated.lastActiveDate, '2026-02-01');
  assert.deepEqual(updated.completedWirdIds, ['rajab-fajr']);

  // Unchecking subtracts points without dropping below zero
  const unchecked = toggleWirdTask(updated, 'rajab-fajr', 20, '2026-02-01');
  assert.equal(unchecked.wirdPoints, 0);
  assert.equal(unchecked.totalPoints, 0);
  assert.deepEqual(unchecked.completedWirdIds, []);
});

test('streak increments on consecutive days and resets after missed day', () => {
  const day1 = toggleWirdTask(createInitialProgress('2026-02-01'), 'rajab-fajr', 20, '2026-02-01');
  assert.equal(day1.streak, 1);

  const day2 = toggleWirdTask(day1, 'rajab-fajr', 20, '2026-02-02');
  assert.equal(day2.streak, 2);
  assert.equal(day2.wirdPoints, 40);

  // Missed 2026-02-03, returns on 2026-02-04
  const afterGap = evaluateDailyReset(day2, '2026-02-04');
  assert.equal(afterGap.streak, 0);
  assert.deepEqual(afterGap.completedWirdIds, []);

  const resumed = toggleWirdTask(afterGap, 'rajab-fajr', 20, '2026-02-04');
  assert.equal(resumed.streak, 1);
});

test('hadith and story reading award separate point pools idempotently', () => {
  const base = createInitialProgress('2026-02-01');
  const withHadith = markLibraryRead(base, 'hadith', 'h1', 15, '2026-02-01');
  const duplicateHadith = markLibraryRead(withHadith, 'hadith', 'h1', 15, '2026-02-01');
  assert.equal(duplicateHadith.hadithPoints, 15);
  assert.equal(duplicateHadith.storiesPoints, 0);

  const withStory = markLibraryRead(duplicateHadith, 'story', 's1', 25, '2026-02-01');
  assert.equal(withStory.hadithPoints, 15);
  assert.equal(withStory.storiesPoints, 25);
  assert.equal(withStory.totalPoints, 40);
});

test('stage switching and stage progress calculation', () => {
  const tasks: WirdTask[] = [
    { id: 'shaban-1', stage: 'shaban', title: 'Task 1', subtitle: '', points: 10 },
    { id: 'shaban-2', stage: 'shaban', title: 'Task 2', subtitle: '', points: 10 },
  ];
  let state = setStage(createInitialProgress('2026-02-01'), 'shaban');
  state = toggleWirdTask(state, 'shaban-1', 10, '2026-02-01');

  const progress = getStageProgress(state, tasks);
  assert.equal(progress.completedCount, 1);
  assert.equal(progress.totalCount, 2);
  assert.equal(progress.percent, 50);
});

test('tasbih, adhkar repetition, points awarding, daily idempotency, and quran bookmark clamping', () => {
  let state = createInitialProgress('2026-02-01');
  state = incrementTasbih(state, '2026-02-01');
  state = incrementTasbih(state, '2026-02-01');
  assert.equal(state.tasbihCount, 2);
  assert.equal(state.tasbihPoints, 2);
  assert.equal(state.totalPoints, 2);
  assert.equal(state.streak, 1);

  // Zeroing the session counter preserves earned tasbihPoints
  state = resetTasbih(state);
  assert.equal(state.tasbihCount, 0);
  assert.equal(state.tasbihPoints, 2);
  assert.equal(state.totalPoints, 2);

  // Adhkar points awarded on completion, no duplicate on same-day reset
  state = incrementDhikrProgress(state, 'morning-muawwidhat', 3, getDhikrPoints(3), '2026-02-01');
  assert.equal(state.adhkarPoints, 0);
  state = incrementDhikrProgress(state, 'morning-muawwidhat', 3, getDhikrPoints(3), '2026-02-01');
  assert.equal(state.adhkarPoints, 0);
  state = incrementDhikrProgress(state, 'morning-muawwidhat', 3, getDhikrPoints(3), '2026-02-01');
  assert.equal(state.adhkarProgress['morning-muawwidhat'], 3);
  assert.equal(state.adhkarPoints, 5);
  assert.equal(state.totalPoints, 7);

  // Resetting and redoing the same dhikr on the same day does not double-award
  state = resetDhikrProgress(state, 'morning-muawwidhat');
  assert.equal(state.adhkarProgress['morning-muawwidhat'], undefined);
  for (let i = 0; i < 3; i++) {
    state = incrementDhikrProgress(state, 'morning-muawwidhat', 3, getDhikrPoints(3), '2026-02-01');
  }
  assert.equal(state.adhkarPoints, 5);

  // Next day allows fresh completion points and increments streak
  for (let i = 0; i < 3; i++) {
    state = incrementDhikrProgress(state, 'morning-muawwidhat', 3, getDhikrPoints(3), '2026-02-02');
  }
  assert.equal(state.adhkarPoints, 10);
  assert.equal(state.totalPoints, 12);
  assert.equal(state.streak, 2);

  // 100-repeat dhikr awards 10 points
  assert.equal(getDhikrPoints(100), 10);
  assert.equal(getDhikrPoints(3), 5);

  state = saveQuranBookmark(state, 67, 15);
  assert.equal(state.quranBookmarkSurah, 67);
  assert.equal(state.quranBookmarkAyah, 15);
});

test('sortTopTenByCategory returns top 10 sorted by requested category', () => {
  const entries: LeaderboardEntry[] = Array.from({ length: 14 }, (_, idx) => ({
    uid: `u${idx}`,
    displayName: `User ${idx}`,
    stage: 'ramadan',
    streak: idx + 1,
    wirdPoints: (14 - idx) * 10,
    hadithPoints: idx * 5,
    storiesPoints: idx * 8,
    adhkarPoints: 0,
    tasbihPoints: 0,
    totalPoints: (14 - idx) * 10 + idx * 13,
    lastActiveDate: '2026-02-01',
  }));

  const topWird = sortTopTenByCategory(entries, 'wird');
  assert.equal(topWird.length, 10);
  assert.equal(topWird[0].uid, 'u0');
  assert.equal(topWird[0].wirdPoints, 140);

  const topStories = sortTopTenByCategory(entries, 'stories');
  assert.equal(topStories[0].uid, 'u13');
  assert.equal(topStories[0].storiesPoints, 104);
});

test('normalizeArabic strips diacritics and normalizes alef/ta-marbuta for Surah search', () => {
  assert.equal(normalizeArabic('سُورَةُ ٱلْفَاتِحَةِ').includes(normalizeArabic('الفاتحة')), true);
  assert.equal(normalizeArabic('سُورَةُ البَقَرَةِ').includes(normalizeArabic('البقره')), true);
  assert.equal(normalizeArabic('سُورَةُ الأَعۡلَىٰ').includes(normalizeArabic('الاعلى')), true);
});

test('getHijriDateInfo returns accurate Hijri date and stage unlocking enforces Hijri month', () => {
  const hijri = getHijriDateInfo(new Date('2026-12-15T12:00:00Z'));
  assert.equal(hijri.month, 7);
  assert.equal(hijri.monthName, 'رجب');
  assert.equal(hijri.year, 1448);
  assert.ok(hijri.formattedFull.includes('رجب'));

  // In Rajab (month 7): only rajab is unlocked
  assert.equal(isStageUnlocked('rajab', 7), true);
  assert.equal(isStageUnlocked('shaban', 7), false);
  assert.equal(isStageUnlocked('ramadan', 7), false);
  assert.equal(getEffectiveStage('ramadan', 7), 'rajab');

  // Trying to switch to a locked stage in Rajab is ignored
  const base = createInitialProgress('2026-12-15');
  assert.equal(setStage(base, 'shaban', 7).stage, 'rajab');

  // In Sha'ban (month 8): rajab & shaban unlocked, ramadan still locked
  assert.equal(isStageUnlocked('rajab', 8), true);
  assert.equal(isStageUnlocked('shaban', 8), true);
  assert.equal(isStageUnlocked('ramadan', 8), false);
  assert.equal(setStage(base, 'shaban', 8).stage, 'shaban');

  // In Ramadan (month 9): all 3 unlocked
  assert.equal(isStageUnlocked('ramadan', 9), true);
  assert.equal(getEffectiveStage('ramadan', 9), 'ramadan');

  // Outside months 7-9: seasonal stages remain locked
  assert.equal(isStageUnlocked('rajab', 6), false);
  assert.equal(isStageUnlocked('ramadan', 10), false);

  // Days until next Hijri month
  assert.equal(getDaysUntilHijriMonth({ day: 6, month: 7 }, 8), 25);
  assert.equal(getDaysUntilHijriMonth({ day: 6, month: 7 }, 9), 54);
});

test('buildMushafPages groups connected ayahs per Mushaf page and locates bookmarks', () => {
  const pages = buildMushafPages([
    {
      number: 1,
      name: 'سورة الفاتحة',
      revelationType: 'مكية',
      ayahCount: 2,
      virtue: '',
      ayahs: ['آية ١', 'آية ٢'],
      ayahPages: [1, 1],
      ayahJuzs: [1, 1],
    },
    {
      number: 9,
      name: 'سورة التوبة',
      revelationType: 'مدنية',
      ayahCount: 2,
      virtue: '',
      ayahs: ['براءة ١', 'براءة ٢'],
      ayahPages: [187, 187],
      ayahJuzs: [10, 10],
    },
    {
      number: 112,
      name: 'سورة الإخلاص',
      revelationType: 'مكية',
      ayahCount: 2,
      virtue: '',
      ayahs: ['قل هو الله أحد', 'الله الصمد'],
      ayahPages: [604, 604],
      ayahJuzs: [30, 30],
    },
    {
      number: 113,
      name: 'سورة الفلق',
      revelationType: 'مكية',
      ayahCount: 1,
      virtue: '',
      ayahs: ['قل أعوذ برب الفلق'],
      ayahPages: [604],
      ayahJuzs: [30],
    },
  ]);

  assert.equal(pages.length, 3);
  assert.equal(pages[0].segments[0].showBasmalah, false); // Surah 1
  assert.equal(pages[1].segments[0].showBasmalah, false); // Surah 9
  assert.equal(pages[2].pageNumber, 604);
  assert.equal(pages[2].segments.length, 2); // Surahs 112 and 113 share page 604
  assert.equal(pages[2].segments[0].showBasmalah, true);
  assert.equal(pages[2].segments[1].showBasmalah, true);
  assert.equal(findPageForAyah(pages, 113, 1), 604);
});
