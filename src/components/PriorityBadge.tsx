import type { Priority, TicketStatus } from '../types';

const PRIORITY_STYLES: Record<Priority, { label: string; className: string }> = {
  EMERGENCY: {
    label: 'Emergency',
    className: 'bg-[#FEE2E2] text-[#DC2626] border-[#FECACA]',
  },
  URGENT: {
    label: 'Urgent',
    className: 'bg-orange-50 text-orange-700 border-orange-200',
  },
  NORMAL: {
    label: 'Normal',
    className: 'bg-slate-100 text-[#475569] border-slate-200',
  },
};

export function PriorityBadge({
  priority,
  agedToUrgent = false,
}: {
  priority: Priority;
  agedToUrgent?: boolean;
}) {
  const effective: Priority = agedToUrgent ? 'URGENT' : priority;
  const style = PRIORITY_STYLES[effective];

  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span
        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight ${style.className}`}
      >
        {style.label}
      </span>
      {agedToUrgent && (
        <span className="text-[11px] font-medium text-[#B45309]">45m+</span>
      )}
    </span>
  );
}

const STATUS_BADGES: Record<TicketStatus, { label: string; className: string }> = {
  waiting: {
    label: 'Waiting',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  called: {
    label: 'Called',
    className: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
  },
  in_consult: {
    label: 'In consultation',
    className: 'bg-[#CCFBF1] text-[#0F766E] border-[#99F6E4]',
  },
  done: {
    label: 'Done',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  no_show: {
    label: 'No-show',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  cancelled: {
    label: 'Cancelled',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

export function StatusText({ status }: { status: TicketStatus }) {
  const info = STATUS_BADGES[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${info.className}`}
    >
      {info.label}
    </span>
  );
}
