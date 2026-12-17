import React, { useRef, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, ScrollText } from 'lucide-react';
import { LIBRARY_ITEMS, type LibraryItem } from '../data/muslimData';
import type { UserProgressState } from '../utils/muslimLogic';

interface LibrarySectionProps {
  progress: UserProgressState;
  onMarkRead: (kind: 'hadith' | 'story', itemId: string, points: number) => void;
}

export const LibrarySection: React.FC<LibrarySectionProps> = ({
  progress,
  onMarkRead,
}) => {
  const [filter, setFilter] = useState<'hadith' | 'story'>('hadith');
  const [selectedItem, setSelectedItem] = useState<LibraryItem | null>(null);
  const sectionRef = useRef<HTMLDivElement | null>(null);

  const scrollToLibraryTop = () => {
    window.setTimeout(() => {
      sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 30);
  };

  const items = LIBRARY_ITEMS.filter((item) => item.kind === filter);
  const completedIds =
    filter === 'hadith' ? progress.completedHadithIds : progress.completedStoryIds;

  if (selectedItem) {
    const isRead =
      selectedItem.kind === 'hadith'
        ? progress.completedHadithIds.includes(selectedItem.id)
        : progress.completedStoryIds.includes(selectedItem.id);

    return (
      <div ref={sectionRef} className="scroll-mt-24">
      <article className="rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-5 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setSelectedItem(null);
              scrollToLibraryTop();
            }}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#d6cdbc] dark:border-[#2c4037] px-4 py-2 text-sm font-medium text-[#1c241e] dark:text-[#ece8df] hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25]"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة إلى المكتبة</span>
          </button>
          <span className="tabular-nums text-xs sm:text-sm font-semibold text-[#7b6024] dark:text-[#d4af37]">
            {selectedItem.kind === 'hadith' ? 'الأحاديث والقصص النبوية' : 'قصص الأنبياء'} · +{selectedItem.points} نقطة
          </span>
        </div>

        <header className="space-y-2 pb-4 border-b border-[#efe9dc] dark:border-[#223029]">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#1c241e] dark:text-[#ece8df] leading-snug">
            {selectedItem.title}
          </h2>
          <p className="text-xs sm:text-sm text-[#556157] dark:text-[#a6b5ac]">
            {selectedItem.source}
          </p>
        </header>

        <div className="space-y-5 text-base sm:text-lg leading-[2.1] text-[#1c241e] dark:text-[#ece8df]">
          {selectedItem.body.map((paragraph, idx) => (
            <p key={idx}>{paragraph}</p>
          ))}
        </div>

        <div className="rounded-2xl bg-[#f7f4ed] dark:bg-[#0f1714] border border-[#e6dfd1] dark:border-[#25352e] p-4 sm:p-5 space-y-1.5">
          <p className="text-xs font-bold text-[#1b4332] dark:text-[#52b788]">
            الفائدة العملية
          </p>
          <p className="text-sm sm:text-base text-[#1c241e] dark:text-[#ece8df] leading-relaxed">
            {selectedItem.lesson}
          </p>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={() =>
              onMarkRead(selectedItem.kind, selectedItem.id, selectedItem.points)
            }
            disabled={isRead}
            className={`min-h-[48px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold transition-colors ${
              isRead
                ? 'bg-[#e7f3ec] text-[#1b4332] dark:bg-[#1b3629] dark:text-[#8de0b6] cursor-default'
                : 'bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] hover:bg-[#143326]'
            }`}
          >
            <CheckCircle2 className="w-5 h-5" />
            <span>
              {isRead
                ? 'تمت القراءة واحتساب النقاط'
                : `أتممت القراءة (+${selectedItem.points} نقطة)`}
            </span>
          </button>
        </div>
      </article>
      </div>
    );
  }

  return (
    <div ref={sectionRef} className="space-y-5 scroll-mt-24">
      {/* Split Library Tabs */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-[#ece6d9] dark:bg-[#16211c] border border-[#e0d8c8] dark:border-[#25352e]">
        <button
          type="button"
          onClick={() => setFilter('hadith')}
          aria-pressed={filter === 'hadith'}
          className={`min-h-[44px] flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
            filter === 'hadith'
              ? 'bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714]'
              : 'text-[#424d44] dark:text-[#a6b5ac]'
          }`}
        >
          <ScrollText className="w-4 h-4" />
          <span>الأحاديث والقصص النبوية</span>
        </button>
        <button
          type="button"
          onClick={() => setFilter('story')}
          aria-pressed={filter === 'story'}
          className={`min-h-[44px] flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
            filter === 'story'
              ? 'bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714]'
              : 'text-[#424d44] dark:text-[#a6b5ac]'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>قصص الأنبياء</span>
        </button>
      </div>

      {/* Points Summary Line */}
      <div className="flex items-center justify-between text-xs sm:text-sm text-[#556157] dark:text-[#a6b5ac] px-1">
        <span>
          المقروء: <strong className="tabular-nums text-[#1c241e] dark:text-[#ece8df]">{completedIds.length}</strong> من{' '}
          <strong className="tabular-nums">{items.length}</strong>
        </span>
        <span className="tabular-nums">
          {filter === 'hadith'
            ? `نقاط الأحاديث: ${progress.hadithPoints}`
            : `نقاط القصص: ${progress.storiesPoints}`}
        </span>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item) => {
          const isRead = completedIds.includes(item.id);
          return (
            <article
              key={item.id}
              className="rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs text-[#647066] dark:text-[#93a499]">
                  <span className="truncate">{item.source}</span>
                  <span className="tabular-nums shrink-0 font-semibold text-[#7b6024] dark:text-[#d4af37]">
                    +{item.points} نقطة
                  </span>
                </div>
                <h3 className="text-lg font-bold text-[#1c241e] dark:text-[#ece8df] leading-snug">
                  {item.title}
                </h3>
                <p className="text-sm text-[#49554b] dark:text-[#b4c2b9] leading-relaxed">
                  {item.summary}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#efe9dc] dark:border-[#223029]">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedItem(item);
                    scrollToLibraryTop();
                  }}
                  className="min-h-[44px] flex-1 rounded-xl bg-[#1b4332] text-white dark:bg-[#34a874] dark:text-[#0f1714] px-4 py-2 text-sm font-medium hover:bg-[#143326] transition-colors"
                >
                  قراءة القصة كاملة
                </button>
                {isRead && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1b4332] dark:text-[#52b788] px-2">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>مقروء</span>
                  </span>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
