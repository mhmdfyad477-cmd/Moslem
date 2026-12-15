import React, { useState } from 'react';
import { RotateCcw, CheckCircle2, Sun, Moon, Sparkles } from 'lucide-react';
import { ADHKAR_LIST, TASBIH_PHRASES } from '../data/muslimData';
import { getDhikrPoints, type UserProgressState } from '../utils/muslimLogic';

interface AdhkarTasbihSectionProps {
  progress: UserProgressState;
  onIncrementDhikr: (dhikrId: string, repeat: number) => void;
  onResetDhikr: (dhikrId: string) => void;
  onIncrementTasbih: () => void;
  onResetTasbih: () => void;
  onSelectTasbihTarget: (target: number) => void;
  onSelectTasbihPhrase: (phraseId: string) => void;
}

type SubTab = 'morning' | 'evening' | 'tasbih';

export const AdhkarTasbihSection: React.FC<AdhkarTasbihSectionProps> = ({
  progress,
  onIncrementDhikr,
  onResetDhikr,
  onIncrementTasbih,
  onResetTasbih,
  onSelectTasbihTarget,
  onSelectTasbihPhrase,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('morning');

  const activePhrase =
    TASBIH_PHRASES.find((p) => p.id === progress.tasbihPhraseId) || TASBIH_PHRASES[0];

  const adhkarItems = ADHKAR_LIST.filter(
    (item) => item.period === 'both' || item.period === subTab
  );

  const cycleProgress =
    progress.tasbihTarget > 0
      ? progress.tasbihCount % progress.tasbihTarget === 0 && progress.tasbihCount > 0
        ? progress.tasbihTarget
        : progress.tasbihCount % progress.tasbihTarget
      : progress.tasbihCount;
  const cyclePercent =
    progress.tasbihTarget > 0
      ? Math.min(100, Math.round((cycleProgress / progress.tasbihTarget) * 100))
      : 100;

  return (
    <div className="space-y-5">
      {/* Live Adhkar & Tasbih Points Strip */}
      <section
        aria-label="نقاط الأذكار والتسبيح"
        className="grid grid-cols-3 gap-2.5 sm:gap-3"
      >
        <div className="rounded-2xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] px-3 py-2.5 text-center">
          <p className="text-[11px] text-[#556157] dark:text-[#a6b5ac]">نقاط الأذكار</p>
          <p
            data-testid="adhkar-points"
            className="mt-0.5 text-lg sm:text-xl font-bold tabular-nums text-[#1b4332] dark:text-[#52b788]"
          >
            {progress.adhkarPoints}
          </p>
        </div>
        <div className="rounded-2xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] px-3 py-2.5 text-center">
          <p className="text-[11px] text-[#556157] dark:text-[#a6b5ac]">نقاط التسبيح</p>
          <p
            data-testid="tasbih-points"
            className="mt-0.5 text-lg sm:text-xl font-bold tabular-nums text-[#7b6024] dark:text-[#d4af37]"
          >
            {progress.tasbihPoints}
          </p>
        </div>
        <div className="rounded-2xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] px-3 py-2.5 text-center">
          <p className="text-[11px] text-[#556157] dark:text-[#a6b5ac]">المجموع الكلي</p>
          <p
            data-testid="adhkar-total-points"
            className="mt-0.5 text-lg sm:text-xl font-bold tabular-nums text-[#1c241e] dark:text-[#ece8df]"
          >
            {progress.totalPoints}
          </p>
        </div>
      </section>

      {/* Sub-Tabs */}
      <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-[#ece6d9] dark:bg-[#16211c] border border-[#e0d8c8] dark:border-[#25352e]">
        <button
          type="button"
          onClick={() => setSubTab('morning')}
          aria-pressed={subTab === 'morning'}
          className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
            subTab === 'morning'
              ? 'bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714]'
              : 'text-[#424d44] dark:text-[#a6b5ac]'
          }`}
        >
          <Sun className="w-4 h-4" />
          <span>أذكار الصباح</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('evening')}
          aria-pressed={subTab === 'evening'}
          className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
            subTab === 'evening'
              ? 'bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714]'
              : 'text-[#424d44] dark:text-[#a6b5ac]'
          }`}
        >
          <Moon className="w-4 h-4" />
          <span>أذكار المساء</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('tasbih')}
          aria-pressed={subTab === 'tasbih'}
          className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
            subTab === 'tasbih'
              ? 'bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714]'
              : 'text-[#424d44] dark:text-[#a6b5ac]'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>السبحة الإلكترونية</span>
        </button>
      </div>

      {subTab !== 'tasbih' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {adhkarItems.map((item) => {
            const key = `${subTab}-${item.id}`;
            const count = progress.adhkarProgress?.[key] ?? 0;
            const remaining = Math.max(0, item.repeat - count);
            const isComplete = count >= item.repeat;
            const itemPoints = getDhikrPoints(item.repeat);
            const awardedToday = (progress.completedDhikrTodayIds || []).includes(key);

            return (
              <article
                key={key}
                className={`rounded-3xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isComplete
                    ? 'bg-[#eef6f1] dark:bg-[#172b21] border-[#b7dcc6] dark:border-[#2a543f]'
                    : 'bg-[#fffdf9] dark:bg-[#16211c] border-[#e6dfd1] dark:border-[#25352e]'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h3 className="text-base font-bold text-[#1c241e] dark:text-[#ece8df]">
                      {item.title}
                    </h3>
                    <div className="flex items-center gap-2 text-xs font-medium tabular-nums">
                      <span className="text-[#7b6024] dark:text-[#d4af37]">
                        التكرار: {item.repeat}
                      </span>
                      <span className="rounded-lg bg-[#f5ecd7] dark:bg-[#2a2515] text-[#7b6024] dark:text-[#d4af37] px-2 py-0.5">
                        +{itemPoints} نقاط
                      </span>
                    </div>
                  </div>
                  <p className="font-quran text-lg sm:text-xl leading-[2] text-[#1c241e] dark:text-[#ece8df]">
                    {item.arabic}
                  </p>
                  <p className="text-xs text-[#556157] dark:text-[#a6b5ac] leading-relaxed">
                    {item.virtue}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#efe9dc] dark:border-[#223029]">
                  <button
                    type="button"
                    onClick={() => onIncrementDhikr(key, item.repeat)}
                    disabled={isComplete}
                    aria-label={`تسبيح ${item.title} (${count} من ${item.repeat})`}
                    className={`flex-1 min-h-[46px] rounded-xl px-4 py-2 text-sm font-semibold tabular-nums transition-transform active:scale-[0.98] flex items-center justify-center gap-2 ${
                      isComplete
                        ? 'bg-[#1b4332]/15 text-[#1b4332] dark:bg-[#34a874]/20 dark:text-[#8de0b6] cursor-default'
                        : 'bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] hover:bg-[#143326]'
                    }`}
                  >
                    {isComplete ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          تم الذكر ({item.repeat}/{item.repeat})
                          {awardedToday ? ` · +${itemPoints} نقاط` : ''}
                        </span>
                      </>
                    ) : (
                      <span>اضغط للعد · المتبقي {remaining}</span>
                    )}
                  </button>

                  {count > 0 && (
                    <button
                      type="button"
                      onClick={() => onResetDhikr(key)}
                      aria-label={`إعادة ضبط ${item.title}`}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-[#d6cdbc] dark:border-[#2c4037] text-[#556157] dark:text-[#a6b5ac] hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25]"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Phrase & Target Selector */}
          <div className="lg:col-span-5 rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-5 sm:p-6 space-y-5">
            <div className="space-y-2">
              <h2 className="text-base font-bold text-[#1c241e] dark:text-[#ece8df]">
                اختر صيغة الذكر
              </h2>
              <div className="grid grid-cols-1 gap-2">
                {TASBIH_PHRASES.map((phrase) => {
                  const active = phrase.id === activePhrase.id;
                  return (
                    <button
                      key={phrase.id}
                      type="button"
                      onClick={() => onSelectTasbihPhrase(phrase.id)}
                      className={`min-h-[48px] rounded-xl px-4 py-2.5 text-right transition-colors border ${
                        active
                          ? 'bg-[#1b4332] text-white border-[#1b4332] dark:bg-[#34a874] dark:text-[#0f1714] dark:border-[#34a874]'
                          : 'bg-[#f7f4ed] dark:bg-[#0f1714] border-transparent text-[#1c241e] dark:text-[#ece8df] hover:bg-[#ece6d9] dark:hover:bg-[#1d2c25]'
                      }`}
                    >
                      <p className="font-quran text-lg font-bold">{phrase.arabic}</p>
                      <p
                        className={`text-xs ${
                          active
                            ? 'text-white/80 dark:text-[#0f1714]/80'
                            : 'text-[#647066] dark:text-[#93a499]'
                        }`}
                      >
                        {phrase.virtue}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#efe9dc] dark:border-[#223029]">
              <p className="text-xs font-medium text-[#556157] dark:text-[#a6b5ac]">
                هدف الدورة
              </p>
              <div className="grid grid-cols-4 gap-2">
                {[33, 99, 100, 0].map((target) => {
                  const active = progress.tasbihTarget === target;
                  return (
                    <button
                      key={target}
                      type="button"
                      onClick={() => onSelectTasbihTarget(target)}
                      className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold tabular-nums transition-colors ${
                        active
                          ? 'bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714]'
                          : 'bg-[#f7f4ed] dark:bg-[#0f1714] text-[#424d44] dark:text-[#a6b5ac]'
                      }`}
                    >
                      {target === 0 ? 'مفتوح' : target}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Interactive Tasbih Counter */}
          <div className="lg:col-span-7 rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-6 sm:p-8 flex flex-col items-center justify-between gap-6 text-center">
            <div className="space-y-1">
              <p className="text-xs text-[#7b6024] dark:text-[#d4af37] font-medium">
                كل تسبيحة = +1 نقطة تُضاف لرصيدك تلقائيًا
              </p>
              <h3 className="font-quran text-3xl sm:text-4xl font-bold text-[#1c241e] dark:text-[#ece8df]">
                {activePhrase.arabic}
              </h3>
            </div>

            <button
              type="button"
              onClick={onIncrementTasbih}
              data-testid="tasbih-tap-button"
              aria-label={`تسبيح ${activePhrase.arabic}، العداد الحالي ${progress.tasbihCount}`}
              className="w-56 h-56 sm:w-64 sm:h-64 rounded-full bg-[#1b4332] dark:bg-[#224d3b] text-white shadow-lg flex flex-col items-center justify-center gap-2 transition-transform active:scale-95 hover:bg-[#143326] dark:hover:bg-[#285c47] border-8 border-[#ece6d9] dark:border-[#2b3f36]"
            >
              <span
                data-testid="tasbih-count"
                className="text-5xl sm:text-6xl font-bold tabular-nums tracking-tight"
              >
                {progress.tasbihCount}
              </span>
              <span className="text-xs sm:text-sm text-white/80">
                اضغط للتسبيح
              </span>
            </button>

            <div className="w-full max-w-sm space-y-3">
              {progress.tasbihTarget > 0 && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-[#556157] dark:text-[#a6b5ac] tabular-nums">
                    <span>الدورة الحالية</span>
                    <span>
                      {cycleProgress} / {progress.tasbihTarget}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#ece6d9] dark:bg-[#223029] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#a67c2e] dark:bg-[#d4af37] transition-all duration-200"
                      style={{ width: `${cyclePercent}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={onResetTasbih}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#d6cdbc] dark:border-[#2c4037] px-5 py-2 text-xs sm:text-sm font-medium text-[#556157] dark:text-[#a6b5ac] hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25]"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>تصفير العداد</span>
                </button>
                <p className="text-[11px] text-[#647066] dark:text-[#86978d]">
                  تصفير عداد الجلسة يحتفظ بجميع نقاط التسبيح التي جمعتها.
                </p>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
