import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Clock } from 'lucide-react';
import {
  getCountdownParts,
  getLocalDateKey,
  getSeasonCountdownTarget,
  type HijriDateInfo,
} from '../utils/muslimLogic';

interface SeasonCountdownProps {
  hijriDate: HijriDateInfo;
  isPostRamadan: boolean;
  isAdmin: boolean;
}

export const SeasonCountdown: React.FC<SeasonCountdownProps> = ({
  hijriDate,
  isPostRamadan,
  isAdmin,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const todayKey = getLocalDateKey(now);
  const target = useMemo(() => {
    const [y, m, d] = todayKey.split('-').map(Number);
    return getSeasonCountdownTarget(new Date(y, m - 1, d, 12, 0, 0));
  }, [todayKey]);

  const parts = getCountdownParts(now, target.targetDate);

  const units = [
    { id: 'days', value: String(parts.days), label: 'يوم' },
    { id: 'hours', value: String(parts.hours).padStart(2, '0'), label: 'ساعة' },
    { id: 'minutes', value: String(parts.minutes).padStart(2, '0'), label: 'دقيقة' },
    { id: 'seconds', value: String(parts.seconds).padStart(2, '0'), label: 'ثانية' },
  ];

  const statusLine = isAdmin
    ? `الشهر الحالي: ${hijriDate.monthName} · جميع المراحل مفتوحة بصلاحية الأدمن`
    : isPostRamadan
      ? `الشهر الحالي: ${hijriDate.monthName} · جميع أقسام المنصة مفتوحة لك يوميًا`
      : `الشهر الحالي: ${hijriDate.monthName} · تُفتح المراحل تباعًا حسب الشهر الهجري`;

  return (
    <section
      data-testid="season-countdown"
      aria-label="التاريخ الهجري والعد التنازلي للموسم"
      className="rounded-2xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] px-4 py-4 sm:px-5 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
    >
      {/* Hijri Date */}
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <div className="h-10 w-10 rounded-xl bg-[#f5ecd7] dark:bg-[#2a2515] flex items-center justify-center text-[#7b6024] dark:text-[#d4af37] shrink-0">
          <Calendar className="w-4 h-4" />
        </div>
        <div className="min-w-0 space-y-0.5">
          <p className="text-[11px] text-[#647066] dark:text-[#93a499]">التاريخ الهجري اليوم</p>
          <p
            data-testid="wird-hijri-date"
            className="text-sm sm:text-base font-bold text-[#1c241e] dark:text-[#ece8df]"
          >
            {hijriDate.formattedFull}
          </p>
          <p className="text-[11px] sm:text-xs text-[#1b4332] dark:text-[#52b788] font-medium">
            {statusLine}
          </p>
        </div>
      </div>

      {/* Live Countdown */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 lg:gap-4 pt-3 lg:pt-0 border-t lg:border-t-0 lg:border-r border-[#efe9dc] dark:border-[#223029] lg:pr-5">
        <div className="space-y-0.5 sm:text-left lg:text-right">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1c241e] dark:text-[#ece8df]">
            <Clock className="w-3.5 h-3.5 text-[#7b6024] dark:text-[#d4af37] shrink-0" />
            <span>{target.label}</span>
          </p>
          <p className="text-[11px] text-[#556157] dark:text-[#a6b5ac]">{target.secondaryLabel}</p>
        </div>

        <div
          aria-live="off"
          className="grid grid-cols-4 gap-1.5 sm:gap-2 shrink-0"
        >
          {units.map((unit) => (
            <div
              key={unit.id}
              data-testid={`countdown-${unit.id}`}
              className="min-w-[54px] sm:min-w-[60px] rounded-xl bg-[#f7f4ed] dark:bg-[#0f1714] border border-[#e6dfd1] dark:border-[#25352e] px-2 py-1.5 text-center"
            >
              <p
                dir="ltr"
                className="text-base sm:text-lg font-bold tabular-nums leading-tight text-[#1b4332] dark:text-[#52b788]"
              >
                {unit.value}
              </p>
              <p className="text-[10px] font-medium text-[#647066] dark:text-[#93a499] mt-0.5">
                {unit.label}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
