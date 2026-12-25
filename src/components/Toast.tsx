import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

interface ToastProps {
  message: string;
  tone?: 'info' | 'error' | 'success';
  onDismiss: () => void;
}

const TONE_CONFIG = {
  info: {
    classes: 'bg-slate-900 text-white border-slate-800',
    Icon: Info,
  },
  error: {
    classes: 'bg-[#DC2626] text-white border-red-700',
    Icon: AlertCircle,
  },
  success: {
    classes: 'bg-[#0F766E] text-white border-[#115E59]',
    Icon: CheckCircle2,
  },
};

export function Toast({ message, tone = 'info', onDismiss }: ToastProps) {
  const { classes, Icon } = TONE_CONFIG[tone];

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      className="card-fade-in fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md sm:left-auto sm:right-6"
    >
      <div
        className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 shadow-lg ${classes}`}
      >
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-white/90" aria-hidden="true" />
        <p className="flex-1 text-sm font-medium leading-snug">{message}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="-mr-1 -mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
