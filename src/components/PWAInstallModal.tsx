import React, { useState } from 'react';
import { Download, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="تثبيت تطبيق مُسلِم"
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#1b4332] text-white font-medium hover:bg-[#143326] dark:bg-[#34a874] dark:text-[#0f1714] dark:hover:bg-[#52b788] transition-colors whitespace-nowrap shrink-0 min-h-[44px] ${
          compact ? 'px-3.5 py-2 text-xs' : 'px-4 py-2.5 text-sm'
        }`}
      >
        <Download className="w-4 h-4" />
        <span>تثبيت التطبيق</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="تثبيت على الآيفون"
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#d6cdbc] dark:border-[#2c4037] bg-[#fffdf9] dark:bg-[#16211c] text-[#1c241e] dark:text-[#ece8df] font-medium hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25] transition-colors whitespace-nowrap shrink-0 min-h-[44px] ${
            compact ? 'px-3 py-2 text-xs' : 'px-4 py-2.5 text-sm'
          }`}
        >
          <Download className="w-4 h-4 text-[#1b4332] dark:text-[#52b788]" />
          <span>تثبيت على iOS</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          >
            <div className="w-full max-w-md rounded-3xl bg-[#fffdf9] dark:bg-[#16211c] border border-[#e6dfd1] dark:border-[#25352e] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2
                  id="ios-install-title"
                  className="text-lg font-bold text-[#1c241e] dark:text-[#ece8df]"
                >
                  تثبيت مُسلِم على الآيفون والآيباد
                </h2>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="إغلاق نافذة التثبيت"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#556157] hover:bg-[#efe9dc] dark:hover:bg-[#1d2c25]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="space-y-3 text-sm text-[#1c241e] dark:text-[#ece8df] leading-relaxed">
                <li className="flex items-start gap-3">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#efe9dc] dark:bg-[#25352e] text-xs font-bold tabular-nums">
                    1
                  </span>
                  <span className="pt-1 flex items-center gap-1.5 flex-wrap">
                    اضغط على زر المشاركة <Share className="w-4 h-4 text-[#1b4332] dark:text-[#52b788] inline" /> في شريط Safari السفلي.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#efe9dc] dark:bg-[#25352e] text-xs font-bold tabular-nums">
                    2
                  </span>
                  <span className="pt-1 flex items-center gap-1.5 flex-wrap">
                    اختر <PlusSquare className="w-4 h-4 text-[#1b4332] dark:text-[#52b788] inline" /> <strong>إضافة إلى الشاشة الرئيسية</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#efe9dc] dark:bg-[#25352e] text-xs font-bold tabular-nums">
                    3
                  </span>
                  <span className="pt-1">
                    اضغط <strong>إضافة</strong> ليفتح التطبيق مباشرة ويعمل بدون إنترنت.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-xl bg-[#1b4332] text-white text-sm font-medium hover:bg-[#143326] transition-colors"
              >
                فهمت
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
