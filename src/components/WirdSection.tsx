import React, { useState } from 'react';
import {
  Calendar,
  Check,
  Droplets,
  Flame,
  Lock,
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

interface WirdSectionProps {
  progress: UserProgressState;
  effectiveStage: StageId;
  hijriDate: HijriDateInfo;
  onSelectStage: (stage: StageId) => void;
  onToggleTask: (taskId: string, points: number) => void;
  onOpenLibrary: () => void;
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
  onSelectStage,
  onToggleTask,
  onOpenLibrary,
}) => {
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);

  const activeStage = STAGES.find((s) => s.id === effectiveStage) || STAGES[0];
  const isCurrentStageUnlocked = isStageUnlocked(activeStage.id, hijriDate.month);
  const stageTasks = WIRD_TASKS.filter((t) => t.stage === activeStage.id);
  const { completedCount, totalCount, percent } = getStageProgress(progress, stageTasks);

  const handleStageButtonClick = (stageId: StageId, stageName: string, targetMonth: number, monthName: string) => {
    const unlocked = isStageUnlocked(stageId, hijriDate.month);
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
      {/* Hijri Calendar Banner */}
      <section
        aria-label="التاريخ الهجري"
        className="rounded-2xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[#f5ecd7] dark:bg-[#2a2515] flex items-center justify-center text-[#7b6024] dark:text-[#d4af37] shrink-0">
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[11px] text-[#647066] dark:text-[#93a499]">التاريخ الهجري اليوم</p>
            <p
              data-testid="wird-hijri-date"
              className="text-sm sm:text-base font-bold text-[#1c241e] dark:text-[#ece8df]"
            >
              {hijriDate.formattedFull}
            </p>
          </div>
        </div>
        <span className="text-xs font-medium text-[#1b4332] dark:text-[#52b788] bg-[#e7f3ec] dark:bg-[#1b3629] px-3 py-1.5 rounded-xl self-start sm:self-auto">
          {hijriDate.month >= 7 && hijriDate.month <= 9
            ? `الشهر الحالي: ${hijriDate.monthName} · المراحل تُفتح تباعًا حسب الشهر`
            : `الشهر الحالي: ${hijriDate.monthName} · تُفتح المراحل من غرة رجب`}
        </span>
      </section>

      {/* Three Stages Segmented Selector (Monthly Lock) */}
      <section aria-label="المراحل الثلاث" className="space-y-2.5">
        <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-[#ece6d9] dark:bg-[#16211c] border border-[#e0d8c8] dark:border-[#25352e]">
          {STAGES.map((stage) => {
            const unlocked = isStageUnlocked(stage.id, hijriDate.month);
            const isActive = unlocked && stage.id === activeStage.id;
            const isCurrentHijriMonth = hijriDate.month === stage.hijriMonth;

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
                  {unlocked
                    ? isCurrentHijriMonth
                      ? `مفتوحة (${stage.hijriMonthName})`
                      : `مكتملة (${stage.hijriMonthName})`
                    : `تُفتح في ${stage.hijriMonthName}`}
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

      {/* Main Stage Hero + Streak + Progress */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-6 flex flex-col justify-between gap-5">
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
        </div>

        {/* Streak & Points Breakdown */}
        <div className="lg:col-span-4 rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-6 flex flex-col justify-between gap-5">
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

          <div className="space-y-2 pt-4 border-t border-[#efe9dc] dark:border-[#223029] text-center">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-[#f7f4ed] dark:bg-[#0f1714] p-2.5">
                <p className="text-[11px] text-[#556157] dark:text-[#a6b5ac]">نقاط الورد</p>
                <p
                  data-testid="wird-points"
                  className="mt-1 text-lg font-bold tabular-nums text-[#1b4332] dark:text-[#52b788]"
                >
                  {progress.wirdPoints}
                </p>
              </div>
              <div className="rounded-xl bg-[#f7f4ed] dark:bg-[#0f1714] p-2.5">
                <p className="text-[11px] text-[#556157] dark:text-[#a6b5ac]">الأحاديث</p>
                <p
                  data-testid="hadith-points"
                  className="mt-1 text-lg font-bold tabular-nums text-[#7b6024] dark:text-[#d4af37]"
                >
                  {progress.hadithPoints}
                </p>
              </div>
              <div className="rounded-xl bg-[#f7f4ed] dark:bg-[#0f1714] p-2.5">
                <p className="text-[11px] text-[#556157] dark:text-[#a6b5ac]">القصص</p>
                <p
                  data-testid="stories-points"
                  className="mt-1 text-lg font-bold tabular-nums text-[#1c241e] dark:text-[#ece8df]"
                >
                  {progress.storiesPoints}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-[#f7f4ed] dark:bg-[#0f1714] p-2.5">
                <p className="text-[11px] text-[#556157] dark:text-[#a6b5ac]">الأذكار</p>
                <p
                  data-testid="wird-adhkar-points"
                  className="mt-1 text-lg font-bold tabular-nums text-[#1b4332] dark:text-[#52b788]"
                >
                  {progress.adhkarPoints}
                </p>
              </div>
              <div className="rounded-xl bg-[#f7f4ed] dark:bg-[#0f1714] p-2.5">
                <p className="text-[11px] text-[#556157] dark:text-[#a6b5ac]">التسبيح</p>
                <p
                  data-testid="wird-tasbih-points"
                  className="mt-1 text-lg font-bold tabular-nums text-[#7b6024] dark:text-[#d4af37]"
                >
                  {progress.tasbihPoints}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[#556157] dark:text-[#a6b5ac] pt-1">
            <span>المجموع الكلي:</span>
            <span
              data-testid="total-points"
              className="font-bold tabular-nums text-sm text-[#1c241e] dark:text-[#ece8df]"
            >
              {progress.totalPoints} نقطة
            </span>
          </div>
        </div>
      </section>

      {/* Daily Wird Checklist (or Out-of-Season Lock Notice if outside Rajab-Ramadan) */}
      <section className="rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-lg font-bold text-[#1c241e] dark:text-[#ece8df]">
              مهام الورد اليومي ({activeStage.name})
            </h2>
            <p className="text-xs sm:text-sm text-[#556157] dark:text-[#a6b5ac] mt-0.5">
              اضغط على المهمة لتحديدها وإضافة نقاطها إلى رصيدك اليومي
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenLibrary}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#d6cdbc] dark:border-[#2c4037] text-xs sm:text-sm font-medium text-[#1b4332] dark:text-[#52b788] hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25] transition-colors whitespace-nowrap"
          >
            نقاط الأحاديث والقصص
          </button>
        </div>

        {!isCurrentStageUnlocked ? (
          <div className="rounded-2xl bg-[#f7f4ed] dark:bg-[#0f1714] border border-[#e6dfd1] dark:border-[#25352e] p-6 text-center space-y-2">
            <Lock className="w-7 h-7 mx-auto text-[#7b6024] dark:text-[#d4af37]" />
            <p className="text-sm sm:text-base font-bold text-[#1c241e] dark:text-[#ece8df]">
              تُفتح مراحل الورد تباعًا في أشهرها الهجرية (رجب ثم شعبان ثم رمضان)
            </p>
            <p className="text-xs sm:text-sm text-[#556157] dark:text-[#a6b5ac]">
              الشهر الحالي هو {hijriDate.monthName}، ويتبقى نحو{' '}
              {toArabicDigits(getDaysUntilHijriMonth(hijriDate, 7))} يومًا على غرة شهر رجب.
              يمكنك المداومة حاليًا على المصحف والأذكار والمكتبة.
            </p>
          </div>
        ) : (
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
        )}
      </section>
    </div>
  );
};
