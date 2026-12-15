import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'حدث خطأ غير متوقع في التطبيق.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen flex items-center justify-center bg-[#f7f4ed] dark:bg-[#0f1714] p-6"
        >
          <div className="max-w-md w-full rounded-2xl border border-[#e6dfd1] dark:border-[#25352e] bg-[#fffdf9] dark:bg-[#16211c] p-6 text-center space-y-4">
            <h1 className="text-xl font-bold text-[#1c241e] dark:text-[#ece8df]">
              تعذر عرض هذه الصفحة
            </h1>
            <p className="text-sm text-[#556157] dark:text-[#a6b5ac] leading-relaxed">
              بياناتك المحفوظة محليًا آمنة. يمكنك إعادة تحميل التطبيق للمتابعة.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center rounded-xl bg-[#1b4332] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#143326] transition-colors min-h-[44px]"
            >
              إعادة التحميل
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
