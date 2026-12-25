import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  RotateCcw,
  Stethoscope,
  Volume2,
} from 'lucide-react';
import { Toast } from '../components/Toast';
import { useQueue } from '../context/QueueContext';
import {
  avgService,
  canRejoinTicket,
  computeEtas,
  formatCountdown,
  getCompletedDurations,
  getGraceRemainingMs,
  getRejoinRemainingMs,
  orderWaiting,
} from '../engine/queue';
import { useI18n } from '../i18n';
import { Link } from '../router';
import type { EtaEntry, TicketStatus } from '../types';

const TIMELINE_STEPS: Array<{ key: TicketStatus; label: string }> = [
  { key: 'waiting', label: 'Waiting' },
  { key: 'called', label: 'Called' },
  { key: 'in_consult', label: 'In consultation' },
  { key: 'done', label: 'Done' },
];

const STATUS_INDEX: Record<TicketStatus, number> = {
  waiting: 0,
  called: 1,
  in_consult: 2,
  done: 3,
  no_show: -1,
  cancelled: -1,
};

function statusHeaderBadge(status: TicketStatus): { label: string; className: string } {
  switch (status) {
    case 'waiting':
      return {
        label: 'Waiting',
        className: 'bg-amber-400/20 text-amber-100 border-amber-300/40',
      };
    case 'called':
      return {
        label: 'Called',
        className: 'bg-amber-300 text-amber-950 border-amber-200',
      };
    case 'in_consult':
      return {
        label: 'In consultation',
        className: 'bg-[#CCFBF1] text-[#0F766E] border-teal-200',
      };
    case 'done':
      return {
        label: 'Done',
        className: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      };
    case 'no_show':
      return {
        label: 'No-show',
        className: 'bg-red-100 text-[#DC2626] border-red-200',
      };
    default:
      return {
        label: 'Cancelled',
        className: 'bg-white/15 text-white border-white/25',
      };
  }
}

function ProgressRing({
  position,
  totalWaiting,
}: {
  position: number;
  totalWaiting: number;
}) {
  const size = 96;
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const safeTotal = Math.max(1, totalWaiting);
  const progress = Math.min(1, Math.max(0.12, (safeTotal - position + 1) / safeTotal));
  const dashOffset = circumference * (1 - progress);

  return (
    <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#CCFBF1"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#0F766E"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-300"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-2xl font-bold leading-none text-slate-900 tabular-nums">
          #{position}
        </span>
        <span className="mt-1 text-[10px] font-medium text-slate-500">
          of {safeTotal}
        </span>
      </div>
    </div>
  );
}

export function TicketPage({ token }: { token: string }) {
  const { doctors, tickets, lastEvent, now, rejoin } = useQueue();
  const { lang, t } = useI18n();
  const [toast, setToast] = useState<{
    message: string;
    tone: 'info' | 'error' | 'success';
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [liveClock, setLiveClock] = useState<number>(() => Date.now());

  const normalizedToken = decodeURIComponent(token).trim().toUpperCase();
  const ticket =
    tickets.find((tk) => tk.token.toUpperCase() === normalizedToken) ?? null;
  const doctor = ticket
    ? doctors.find((d) => d.id === ticket.doctorId) ?? null
    : null;

  const doctorTickets = ticket
    ? tickets.filter((tk) => tk.doctorId === ticket.doctorId)
    : [];
  const waitingTotal = orderWaiting(doctorTickets, now).length;
  const avg = avgService(getCompletedDurations(doctorTickets));
  const prevEtasMapRef = useRef<Record<string, EtaEntry>>({});
  const etas = computeEtas(
    doctorTickets,
    now,
    avg,
    prevEtasMapRef.current,
    lastEvent
  );
  const eta = ticket ? etas[ticket.id] ?? null : null;

  useEffect(() => {
    prevEtasMapRef.current = etas;
  }, [etas]);

  const needsSecondTick =
    ticket?.status === 'called' ||
    (ticket?.status === 'no_show' && canRejoinTicket(ticket, liveClock));

  useEffect(() => {
    if (!needsSecondTick) return;
    setLiveClock(Date.now());
    const id = window.setInterval(() => {
      setLiveClock(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [needsSecondTick]);

  const prevEtaRef = useRef<{ token: string; key: string } | null>(null);

  useEffect(() => {
    if (!ticket || ticket.status !== 'waiting' || !eta) {
      prevEtaRef.current = null;
      return;
    }

    const etaKey = `${eta.position}:${eta.minMinutes}-${eta.maxMinutes}`;
    const prev = prevEtaRef.current;

    if (prev && prev.token === ticket.token && prev.key !== etaKey) {
      let reason = eta.lastReason ?? t('etaReasonDefault');
      if (!eta.lastReason && lastEvent && lastEvent.doctorId === ticket.doctorId) {
        if (lastEvent.ticketId === ticket.id && lastEvent.type === 'priority_changed') {
          reason = t('etaReasonPriority');
        } else if (lastEvent.ticketId === ticket.id && lastEvent.type === 'rejoined') {
          reason = t('etaReasonRejoined');
        } else if (lastEvent.reason) {
          reason = lastEvent.reason;
        }
      } else if (!eta.lastReason && eta.agedToUrgent) {
        reason = t('etaReasonAged');
      }
      setToast({
        message: t('etaChangedToast', {
          eta: t('etaAbout', { min: eta.minMinutes, max: eta.maxMinutes }),
          reason,
        }),
        tone: 'info',
      });
    }

    prevEtaRef.current = { token: ticket.token, key: etaKey };
  }, [ticket, eta, lastEvent, lang]);

  useEffect(() => {
    if (!toast || toast.tone === 'error') return;
    const id = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(id);
  }, [toast]);

  const handleRejoin = () => {
    if (!ticket) return;
    setActionError(null);
    try {
      rejoin(ticket.id);
      setToast({
        message: t('rejoinSuccessToast'),
        tone: 'success',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('rejoinError');
      setActionError(msg);
      setToast({ message: msg, tone: 'error' });
    }
  };

  if (!ticket || !doctor) {
    return (
      <main className="mx-auto max-w-[1100px] px-4 py-12 sm:px-6 sm:py-16">
        <div className="card-fade-in mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            {t('ticketNotFoundTitle')}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {t('ticketNotFoundBody', { token: normalizedToken })}
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              to="/checkin"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#115E59] active:scale-[0.98]"
            >
              {t('patientCheckinBtn')}
            </Link>
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-all hover:bg-slate-50 active:scale-[0.98]"
            >
              {t('goHomeBtn')}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const effectiveNow = needsSecondTick ? liveClock : now;
  const graceMs =
    ticket.status === 'called' ? getGraceRemainingMs(ticket, effectiveNow) : 0;
  const rejoinMs =
    ticket.status === 'no_show' ? getRejoinRemainingMs(ticket, effectiveNow) : 0;
  const eligibleToRejoin =
    ticket.status === 'no_show' && canRejoinTicket(ticket, effectiveNow);

  const badge = statusHeaderBadge(ticket.status);
  const currentStepIdx = STATUS_INDEX[ticket.status];

  return (
    <main className="mx-auto max-w-[1100px] px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-lg">
        <article className="card-fade-in overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {/* Teal gradient header */}
          <div className="bg-gradient-to-br from-[#0F766E] to-[#115E59] px-6 py-7 text-white sm:px-8 sm:py-8">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-teal-100">
                  {t('yourTokenHeading')}
                </p>
                <h1 className="mt-1 font-mono text-5xl font-semibold tracking-tight tabular-nums sm:text-6xl">
                  {ticket.token}
                </h1>
              </div>
              <span
                className={`inline-flex shrink-0 items-center rounded-full border px-3 py-1 text-xs font-semibold ${badge.className}`}
              >
                {badge.label}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-teal-50">
              <span className="font-medium">{doctor.name}</span>
              <span aria-hidden="true">·</span>
              <span>
                {t('room')} {doctor.code}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {ticket.priority === 'EMERGENCY'
                  ? t('priorityEmergency')
                  : ticket.priority === 'URGENT' || eta?.agedToUrgent
                    ? t('priorityUrgent')
                    : t('priorityNormal')}
              </span>
            </div>
          </div>

          {/* Primary status body */}
          <div className="p-6 sm:p-8">
            {ticket.status === 'waiting' && eta && (
              <div className="flex items-center gap-5">
                <ProgressRing
                  position={eta.position}
                  totalWaiting={Math.max(waitingTotal, eta.position)}
                />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[#0F766E]">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('statusWaitingTitle')}
                  </p>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
                    {t('etaAbout', { min: eta.minMinutes, max: eta.maxMinutes })}
                  </p>
                  {eta.lastReason && (
                    <p
                      className={`mt-1.5 text-xs font-medium leading-snug tabular-nums ${
                        (eta.lastDeltaMinutes ?? 0) > 0
                          ? 'text-amber-700'
                          : 'text-[#0F766E]'
                      }`}
                    >
                      {eta.lastReason}
                    </p>
                  )}
                  <p className="mt-1.5 text-sm text-slate-600 tabular-nums">
                    {t('positionInLine', { position: eta.position })}
                    {eta.position === 1 ? ` — ${t('youAreNext')}` : ''}
                  </p>
                  {eta.agedToUrgent && (
                    <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
                      {t('agedToUrgentNote')}
                    </p>
                  )}
                </div>
              </div>
            )}

            {ticket.status === 'called' && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                    <Volume2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-amber-900">
                      {t('statusCalledTitle', { room: doctor.code })}
                    </p>
                    <p className="mt-2 font-mono text-4xl font-bold text-amber-950 tabular-nums">
                      {formatCountdown(graceMs)}
                    </p>
                    <p className="mt-1 text-xs font-medium text-amber-800">
                      {t('statusCalledHint')}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {ticket.status === 'in_consult' && (
              <div className="rounded-2xl border border-teal-200 bg-[#CCFBF1]/50 p-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F766E] text-white">
                    <Stethoscope className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#0F766E]">
                      {t('statusInConsultTitle')}
                    </p>
                    <p className="mt-1 text-sm text-slate-700">
                      {t('statusInConsultBody', {
                        doctor: doctor.name,
                        room: doctor.code,
                      })}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {ticket.status === 'no_show' && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-[#DC2626]">
                    <AlertCircle className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#DC2626]">
                      {t('statusNoShowTitle')}
                    </p>
                    {eligibleToRejoin ? (
                      <>
                        <p className="mt-1 text-sm text-red-900 tabular-nums">
                          {t('rejoinEligibleBody', {
                            time: formatCountdown(rejoinMs),
                          })}
                        </p>
                        <button
                          type="button"
                          onClick={handleRejoin}
                          className="mt-4 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-red-700 active:scale-[0.98]"
                        >
                          <RotateCcw className="h-4 w-4" aria-hidden="true" />
                          {t('rejoinBtn')}
                        </button>
                      </>
                    ) : (
                      <p className="mt-1 text-sm text-red-900">
                        {ticket.rejoinCount >= 1
                          ? t('rejoinAlreadyUsed')
                          : t('rejoinExpired')}
                      </p>
                    )}

                    {actionError && (
                      <p
                        role="alert"
                        className="mt-3 text-sm font-semibold text-[#DC2626]"
                      >
                        {actionError}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {ticket.status === 'done' && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-emerald-900">
                      {t('statusDoneTitle')}
                    </p>
                    <p className="mt-1 text-sm text-emerald-800">
                      {t('statusDoneBody', { doctor: doctor.name })}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {ticket.status === 'cancelled' && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <p className="text-sm font-semibold text-slate-800">
                  {t('statusCancelledTitle')}
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  {t('statusCancelledBody', { doctor: doctor.name })}
                </p>
              </div>
            )}

            {/* Vertical status timeline */}
            <div className="mt-7 border-t border-slate-100 pt-6">
              <p className="mb-4 text-xs font-semibold text-slate-500">
                Visit progress
              </p>
              <ol className="space-y-0">
                {TIMELINE_STEPS.map((step, idx) => {
                  const isCompleted = currentStepIdx > idx;
                  const isCurrent = currentStepIdx === idx;
                  const isLast = idx === TIMELINE_STEPS.length - 1;

                  return (
                    <li key={step.key} className="relative flex gap-3.5 pb-5 last:pb-0">
                      {!isLast && (
                        <span
                          aria-hidden="true"
                          className={`absolute left-[11px] top-6 h-full w-0.5 ${
                            isCompleted ? 'bg-[#0F766E]' : 'bg-slate-200'
                          }`}
                        />
                      )}
                      <span
                        className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-bold ${
                          isCompleted
                            ? 'border-[#0F766E] bg-[#0F766E] text-white'
                            : isCurrent
                              ? 'border-[#0F766E] bg-[#CCFBF1] text-[#0F766E]'
                              : 'border-slate-200 bg-white text-slate-400'
                        }`}
                      >
                        {isCompleted ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          idx + 1
                        )}
                      </span>
                      <div className="pt-0.5">
                        <p
                          className={`text-sm leading-tight ${
                            isCurrent
                              ? 'font-semibold text-[#0F766E]'
                              : isCompleted
                                ? 'font-medium text-slate-900'
                                : 'text-slate-400'
                          }`}
                        >
                          {step.label}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            {/* Footer line */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
              <span>Updated just now · {t('estimatesRefresh')}</span>
              {ticket.status === 'done' ||
              ticket.status === 'cancelled' ||
              (ticket.status === 'no_show' && !eligibleToRejoin) ? (
                <Link
                  to={`/checkin?doctor=${encodeURIComponent(doctor.id)}`}
                  className="font-semibold text-[#0F766E] hover:underline"
                >
                  {t('newCheckinLink')}
                </Link>
              ) : (
                <Link
                  to={`/queue/${encodeURIComponent(doctor.id)}`}
                  className="font-medium text-[#0F766E] hover:underline"
                >
                  Live queue
                </Link>
              )}
            </div>
          </div>
        </article>
      </div>

      {toast && (
        <Toast
          message={toast.message}
          tone={toast.tone}
          onDismiss={() => setToast(null)}
        />
      )}
    </main>
  );
}
