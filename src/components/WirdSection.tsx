import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  Droplets,
  Flame,
  Lock,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Sprout,
  Sun,
} from 'lucide-react';
import { STAGES, WIRD_TASKS } from '../data/muslimData';
import {
  getDaysUntilHijriMonth,
  getStageProgress,
  isStageUnlocked,
  toArabicDigits,
  type HijriDateInfo,
  type StageId,
  type UserProgressState,
} from '../utils/muslimLogic';
import { SeasonCountdown } from './SeasonCountdown';

export type PlatformSectionId = 'overview' | 'adhkar' | 'quran' | 'library';

interface WirdSectionProps {
  progress: UserProgressState;
  effectiveStage: StageId;
  hijriDate: HijriDateInfo;
  isAdmin: boolean;
  isPostRamadan: boolean;
  onSelectStage: (stage: StageId) => void;
  onToggleTask: (taskId: string, points: number) => void;
  onNavigateSection: (sectionId: PlatformSectionId) => void;
}

const STAGE_ICONS: Record<StageId, React.ReactNode> = {
  rajab: <Sprout className="w-4 h-4 shrink-0" />,
  shaban: <Droplets className="w-4 h-4 shrink-0" />,
  ramadan: <Sun className="w-4 h-4 shrink-0" />,
};

export const WirdSection: React.FC<WirdSectionProps> = ({
  progress,
  effectiveStage,
  hijriDate,
  isAdmin,
  isPostRamadan,
  onSelectStage,
  onToggleTask,
  onNavigateSection,
}) => {
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);

  const showStages = !isPostRamadan || isAdmin;
  const activeStage = STAGES.find((s) => s.id === effectiveStage) || STAGES[0];
  const stageTasks = WIRD_TASKS.filter((t) => t.stage === activeStage.id);
  const { completedCount, totalCount, percent } = getStageProgress(progress, stageTasks);

  const rajabShabanPoints = progress.rajabShabanPoints ?? 0;
  const ramadanPoints = progress.ramadanPoints ?? 0;
  const generalPoints = Math.max(0, progress.totalPoints - rajabShabanPoints - ramadanPoints);

  const handleStageButtonClick = (
    stageId: StageId,
    stageName: string,
    targetMonth: number,
    monthName: string
  ) => {
    const unlocked = isStageUnlocked(stageId, hijriDate.month, isAdmin);
    if (!unlocked) {
      const daysLeft = getDaysUntilHijriMonth(hijriDate, targetMonth);
      setLockedNotice(
        `مرحلة «${stageName}» مقفولة حاليًا — تُفتح تلقائيًا مع بداية شهر ${monthName} (يتبقى نحو ${toArabicDigits(daysLeft)} يومًا).`
      );
      return;
    }
    setLockedNotice(null);
    onSelectStage(stageId);
  };

  return (
    <div className="space-y-6">
      {/* Live Hijri Date & Season Countdown (always visible, including post-Ramadan) */}
      <SeasonCountdown hijriDate={hijriDate} isPostRamadan={isPostRamadan} isAdmin={isAdmin} />

      {/* Subtle Admin Mode Notice */}
      {isAdmin && (
        <div
          data-testid="admin-stage-banner"
          className="rounded-2xl bg-[#eef6f1] dark:bg-[#172b21] border border-[#b7dcc6] dark:border-[#2a543f] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm"
        >
          <p className="inline-flex items-center gap-2 font-medium text-[#1b4332] dark:text-[#8de0b6]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>وضع الأدمن نشط — جميع المراحل مفتوحة للمعاينة والعودة إليها بدون قيود الشهر الهجري.</span>
          </p>
          <a
            href="./admin.html"
            className="font-semibold text-[#1b4332] dark:text-[#52b788] hover:underline whitespace-nowrap"
          >
            لوحة الترتيب
          </a>
        </div>
      )}

      {/* Three Stages Segmented Selector — hidden post-Ramadan for regular users */}
      {showStages && (
        <section
          data-testid="stages-bar"
          aria-label="المراحل الثلاث"
          className="space-y-2.5"
        >
          <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-[#ece6d9] dark:bg-[#16211c] border border-[#e0d8c8] dark:border-[#25352e]">
            {STAGES.map((stage) => {
              const unlocked = isStageUnlocked(stage.id, hijriDate.month, isAdmin);
              const naturallyUnlocked = isStageUnlocked(stage.id, hijriDate.month, false);
              const isActive = unlocked && stage.id === activeStage.id;
              const isCurrentHijriMonth = hijriDate.month === stage.hijriMonth;

              const statusText =
                isAdmin && !naturallyUnlocked
                  ? 'معاينة الأدمن'
                  : naturallyUnlocked
                    ? isCurrentHijriMonth
                      ? `مفتوحة (${stage.hijriMonthName})`
                      : `مكتملة (${stage.hijriMonthName})`
                    : `تُفتح في ${stage.hijriMonthName}`;

              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() =>
                    handleStageButtonClick(
                      stage.id,
                      stage.name,
                      stage.hijriMonth,
                      stage.hijriMonthName
                    )
                  }
                  aria-pressed={isActive}
                  aria-disabled={!unlocked}
                  className={`min-h-[54px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 sm:px-3 py-2 text-center transition-all ${
                    isActive
                      ? 'bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] shadow-sm'
                      : unlocked
                        ? 'text-[#424d44] dark:text-[#a6b5ac] hover:bg-[#e3dccb]/60 dark:hover:bg-[#1d2c25]'
                        : 'text-[#7c877d] dark:text-[#6f8277] bg-[#e5dfd1]/75 dark:bg-[#101814] opacity-80'
                  }`}
                >
                  <span className="inline-flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-sm font-semibold whitespace-nowrap">
                    {unlocked ? STAGE_ICONS[stage.id] : <Lock className="w-3.5 h-3.5 shrink-0" />}
                    <span>{stage.name}</span>
                  </span>
                  <span
                    className={`text-[10px] sm:text-[11px] leading-tight whitespace-nowrap ${
                      isActive
                        ? 'text-white/85 dark:text-[#0f1714]/85'
                        : 'text-[#647066] dark:text-[#86978d]'
                    }`}
                  >
                    {statusText}
                  </span>
                </button>
              );
            })}
          </div>

          {lockedNotice && (
            <div
              role="status"
              data-testid="locked-stage-notice"
              className="rounded-xl bg-[#f5ecd7] dark:bg-[#2a2515] border border-[#e0cda0] dark:border-[#493f20] px-4 py-2.5 text-xs sm:text-sm font-medium text-[#6e531b] dark:text-[#e4c66d] flex items-center gap-2"
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span>{lockedNotice}</span>
            </div>
          )}
        </section>
      )}

      {/* Main Hero + Streak & Separated Seasonal Points */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-6 flex flex-col justify-between gap-5">
          {showStages ? (
            <>
              <div className="space-y-3">
                <p className="text-xs font-medium text-[#7b6024] dark:text-[#d4af37]">
                  {activeStage.badge} · {activeStage.dailyGoalLabel}
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#1c241e] dark:text-[#ece8df] text-balance leading-snug">
                  {activeStage.name} — {activeStage.subtitle}
                </h1>
                <p className="text-sm sm:text-base text-[#49554b] dark:text-[#b4c2b9] leading-relaxed">
                  {activeStage.description}
                </p>
                <p className="text-xs sm:text-sm text-[#6b766c] dark:text-[#8fa096] pt-1">
                  {activeStage.wisdom}
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#efe9dc] dark:border-[#223029]">
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="font-medium text-[#1c241e] dark:text-[#ece8df]">
                    تقدّم الورد اليومي
                  </span>
                  <span className="tabular-nums font-semibold text-[#1b4332] dark:text-[#52b788]">
                    {completedCount} من {totalCount} ({percent}%)
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="نسبة إنجاز الورد اليومي"
                  className="h-3 w-full rounded-full bg-[#ece6d9] dark:bg-[#223029] overflow-hidden"
                >
                  <div
                    className="h-full rounded-full bg-[#1b4332] dark:bg-[#34a874] transition-all duration-300"
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-3">
                <p className="text-xs font-medium text-[#7b6024] dark:text-[#d4af37]">
                  منصة مُسلِم المتكاملة · بعد رمضان
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#1c241e] dark:text-[#ece8df] text-balance leading-snug">
                  رفيقك اليومي للذكر والقرآن طوال العام
                </h1>
                <p className="text-sm sm:text-base text-[#49554b] dark:text-[#b4c2b9] leading-relaxed">
                  انقضى موسم رمضان المبارك، وتظل جميع أقسام المنصة — الأذكار والسبحة والمصحف
                  الشريف والأحاديث وقصص الأنبياء — متاحة لك بسلاسة في صفحة واحدة متكاملة حتى
                  يعود موسم رجب القادم.
                </p>
                <p className="text-xs sm:text-sm text-[#6b766c] dark:text-[#8fa096] pt-1">
                  «أحبّ الأعمال إلى الله أدومها وإن قلّ» — حافظ على وردك اليومي من الذكر والتلاوة.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-[#efe9dc] dark:border-[#223029]">
                <button
                  type="button"
                  onClick={() => onNavigateSection('adhkar')}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] px-4 py-2 text-xs sm:text-sm font-semibold hover:bg-[#143326] transition-colors"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>الأذكار والسبحة</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateSection('quran')}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#d6cdbc] dark:border-[#2c4037] text-[#1c241e] dark:text-[#ece8df] px-4 py-2 text-xs sm:text-sm font-semibold hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25] transition-colors"
                >
                  <BookOpen className="w-4 h-4 shrink-0 text-[#1b4332] dark:text-[#52b788]" />
                  <span>المصحف الشريف</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateSection('library')}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#d6cdbc] dark:border-[#2c4037] text-[#1c241e] dark:text-[#ece8df] px-4 py-2 text-xs sm:text-sm font-semibold hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25] transition-colors"
                >
                  <ScrollText className="w-4 h-4 shrink-0 text-[#7b6024] dark:text-[#d4af37]" />
                  <span>الأحاديث والقصص</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Streak & Separated Seasonal Points Breakdown */}
        <div className="lg:col-span-4 rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-[#556157] dark:text-[#a6b5ac]">
                عداد الانتظام اليومي
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span
                  data-testid="streak-value"
                  className="text-4xl font-bold tabular-nums text-[#1c241e] dark:text-[#ece8df]"
                >
                  {progress.streak}
                </span>
                <span className="text-sm text-[#556157] dark:text-[#a6b5ac]">
                  {progress.streak === 1 ? 'يوم متتالي' : 'أيام متتالية'}
                </span>
              </div>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-[#f5ecd7] dark:bg-[#2a2515] flex items-center justify-center text-[#a67c2e] dark:text-[#d4af37]">
              <Flame className="w-6 h-6" />
            </div>
          </div>

          {/* Seasonal Points Split: Rajab+Shaban vs Ramadan */}
          <div className="space-y-2.5 pt-3.5 border-t border-[#efe9dc] dark:border-[#223029]">
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-[#eef6f1] dark:bg-[#172b21] border border-[#cde3d5] dark:border-[#274b39] px-2.5 py-2.5">
                <p className="text-[11px] font-semibold text-[#1b4332] dark:text-[#8de0b6]">
                  رجب + شعبان
                </p>
                <p
                  data-testid="rajab-shaban-points"
                  className="mt-1 text-xl font-bold tabular-nums text-[#1b4332] dark:text-[#52b788]"
                >
                  {rajabShabanPoints}
                </p>
              </div>
              <div className="rounded-xl bg-[#f7f0df] dark:bg-[#282213] border border-[#e3d3aa] dark:border-[#493d1f] px-2.5 py-2.5">
                <p className="text-[11px] font-semibold text-[#7b6024] dark:text-[#e4c66d]">
                  رمضان
                </p>
                <p
                  data-testid="ramadan-points"
                  className="mt-1 text-xl font-bold tabular-nums text-[#7b6024] dark:text-[#d4af37]"
                >
                  {ramadanPoints}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[#f7f4ed] dark:bg-[#0f1714] px-3 py-2 text-xs">
              <span className="font-semibold text-[#424d44] dark:text-[#a6b5ac]">
                الإجمالي الكلي
              </span>
              <span
                data-testid="total-points"
                className="font-bold tabular-nums text-sm text-[#1c241e] dark:text-[#ece8df]"
              >
                {progress.totalPoints} نقطة
              </span>
            </div>

            {generalPoints > 0 && (
              <p className="text-[11px] text-center text-[#647066] dark:text-[#8fa096] tabular-nums">
                يشمل {generalPoints} نقطة عامة خارج الموسم
              </p>
            )}
          </div>

          {/* Compact 5-Category Detail Tiles */}
          <div className="space-y-1.5 pt-3 border-t border-[#efe9dc] dark:border-[#223029] text-center">
            <div className="grid grid-cols-3 gap-1.5">
              <div className="rounded-lg bg-[#f7f4ed] dark:bg-[#0f1714] py-2 px-1.5">
                <p className="text-[10px] text-[#556157] dark:text-[#a6b5ac]">الورد</p>
                <p
                  data-testid="wird-points"
                  className="mt-0.5 text-sm font-bold tabular-nums text-[#1b4332] dark:text-[#52b788]"
                >
                  {progress.wirdPoints}
                </p>
              </div>
              <div className="rounded-lg bg-[#f7f4ed] dark:bg-[#0f1714] py-2 px-1.5">
                <p className="text-[10px] text-[#556157] dark:text-[#a6b5ac]">الأحاديث</p>
                <p
                  data-testid="hadith-points"
                  className="mt-0.5 text-sm font-bold tabular-nums text-[#7b6024] dark:text-[#d4af37]"
                >
                  {progress.hadithPoints}
                </p>
              </div>
              <div className="rounded-lg bg-[#f7f4ed] dark:bg-[#0f1714] py-2 px-1.5">
                <p className="text-[10px] text-[#556157] dark:text-[#a6b5ac]">القصص</p>
                <p
                  data-testid="stories-points"
                  className="mt-0.5 text-sm font-bold tabular-nums text-[#1c241e] dark:text-[#ece8df]"
                >
                  {progress.storiesPoints}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div className="rounded-lg bg-[#f7f4ed] dark:bg-[#0f1714] py-2 px-1.5">
                <p className="text-[10px] text-[#556157] dark:text-[#a6b5ac]">الأذكار</p>
                <p
                  data-testid="wird-adhkar-points"
                  className="mt-0.5 text-sm font-bold tabular-nums text-[#1b4332] dark:text-[#52b788]"
                >
                  {progress.adhkarPoints}
                </p>
              </div>
              <div className="rounded-lg bg-[#f7f4ed] dark:bg-[#0f1714] py-2 px-1.5">
                <p className="text-[10px] text-[#556157] dark:text-[#a6b5ac]">التسبيح</p>
                <p
                  data-testid="wird-tasbih-points"
                  className="mt-0.5 text-sm font-bold tabular-nums text-[#7b6024] dark:text-[#d4af37]"
                >
                  {progress.tasbihPoints}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Daily Wird Checklist (visible during season or for admin preview) */}
      {showStages && (
        <section className="rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h2 className="text-lg font-bold text-[#1c241e] dark:text-[#ece8df]">
                مهام الورد اليومي ({activeStage.name})
              </h2>
              <p className="text-xs sm:text-sm text-[#556157] dark:text-[#a6b5ac] mt-0.5">
                اضغط على المهمة لتحديدها وإضافة نقاطها إلى رصيد{' '}
                {activeStage.id === 'ramadan' ? 'رمضان' : 'رجب + شعبان'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateSection('library')}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#d6cdbc] dark:border-[#2c4037] text-xs sm:text-sm font-medium text-[#1b4332] dark:text-[#52b788] hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25] transition-colors whitespace-nowrap"
            >
              نقاط الأحاديث والقصص
            </button>
          </div>

          <ul className="divide-y divide-[#efe9dc] dark:divide-[#223029]">
            {stageTasks.map((task) => {
              const done = progress.completedWirdIds.includes(task.id);
              return (
                <li key={task.id} className="py-2 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id, task.points)}
                    aria-pressed={done}
                    className="w-full min-h-[60px] flex items-center justify-between gap-3 rounded-2xl px-3 py-3 text-right hover:bg-[#f7f4ed] dark:hover:bg-[#1b2922] transition-colors active:scale-[0.99]"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                          done
                            ? 'bg-[#1b4332] border-[#1b4332] text-white dark:bg-[#34a874] dark:border-[#34a874] dark:text-[#0f1714]'
                            : 'border-[#c8bfae] dark:border-[#374b41] bg-transparent'
                        }`}
                      >
                        {done && <Check className="w-4 h-4 stroke-[2.5]" />}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-sm sm:text-base font-medium leading-snug ${
                            done
                              ? 'line-through text-[#6f7b71] dark:text-[#7c8e83]'
                              : 'text-[#1c241e] dark:text-[#ece8df]'
                          }`}
                        >
                          {task.title}
                        </p>
                        <p className="text-xs text-[#647066] dark:text-[#93a499] mt-0.5">
                          {task.subtitle}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 tabular-nums text-xs font-semibold text-[#7b6024] dark:text-[#d4af37]">
                      +{task.points} نقطة
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
};
