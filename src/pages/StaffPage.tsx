import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Inbox,
  Lock,
  Plus,
  RotateCcw,
  UserX,
  Users,
} from 'lucide-react';
import { AddWalkInModal } from '../components/AddWalkInModal';
import { PriorityBadge, StatusText } from '../components/PriorityBadge';
import { StaffPinGate } from '../components/StaffPinGate';
import { StaffSubNav } from '../components/StaffSubNav';
import { Toast } from '../components/Toast';
import { useQueue } from '../context/QueueContext';
import {
  avgService,
  computeEtas,
  formatCountdown,
  formatElapsedMinutes,
  formatEtaRange,
  getCompletedDurations,
  getGraceRemainingMs,
  isAgedToUrgent,
  orderWaiting,
} from '../engine/queue';
import { Link } from '../router';
import type { Priority, Ticket } from '../types';

export function StaffPage() {
  const {
    doctors,
    tickets,
    now,
    isStaffUnlocked,
    setStaffUnlocked,
    addTicket,
    setPriority,
    callNext,
    startConsult,
    finishConsult,
    markNoShow,
    resetDemoData,
  } = useQueue();

  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(
    () => doctors[0]?.id ?? ''
  );
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    tone: 'info' | 'error' | 'success';
  } | null>(null);
  const [liveClock, setLiveClock] = useState<number>(() => Date.now());

  const activeDoctor =
    doctors.find((d) => d.id === selectedDoctorId) ?? doctors[0];

  const doctorTickets = activeDoctor
    ? tickets.filter((t) => t.doctorId === activeDoctor.id)
    : [];
  const calledTickets = doctorTickets.filter((t) => t.status === 'called');
  const inConsultTickets = doctorTickets.filter((t) => t.status === 'in_consult');
  const waitingOrdered = orderWaiting(doctorTickets, now);
  const doneCount = doctorTickets.filter((t) => t.status === 'done').length;
  const noShowCount = doctorTickets.filter((t) => t.status === 'no_show').length;
  const recentHistory = doctorTickets
    .filter((t) => t.status === 'done' || t.status === 'no_show' || t.status === 'cancelled')
    .slice()
    .sort((a, b) => (b.endedAt ?? b.queueAt) - (a.endedAt ?? a.queueAt));

  const durations = getCompletedDurations(doctorTickets);
  const avg = avgService(durations);
  const etas = computeEtas(doctorTickets, now, avg);

  const hasAnyCalled = calledTickets.length > 0;
  useEffect(() => {
    if (!hasAnyCalled) return;
    setLiveClock(Date.now());
    const id = window.setInterval(() => {
      setLiveClock(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasAnyCalled]);

  useEffect(() => {
    if (!toast || toast.tone === 'error') return;
    const id = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (!confirmReset) return;
    const id = window.setTimeout(() => setConfirmReset(false), 5000);
    return () => window.clearTimeout(id);
  }, [confirmReset]);

  if (!isStaffUnlocked) {
    return <StaffPinGate onUnlock={() => setStaffUnlocked(true)} />;
  }

  const effectiveNow = hasAnyCalled ? liveClock : now;

  const activeRows: Ticket[] = [
    ...inConsultTickets,
    ...calledTickets,
    ...waitingOrdered,
  ];

  const runAction = (fn: () => void, successMsg?: string) => {
    try {
      fn();
      if (successMsg) {
        setToast({ message: successMsg, tone: 'success' });
      }
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : 'Action could not be completed.',
        tone: 'error',
      });
    }
  };

  const handleCallNext = () => {
    if (!activeDoctor) return;
    runAction(() => {
      const ticket = callNext(activeDoctor.id);
      setToast({
        message: `Called token ${ticket.token}. 5-minute grace window started.`,
        tone: 'success',
      });
    });
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    resetDemoData();
    setConfirmReset(false);
    setToast({ message: 'Demo queue data has been reset.', tone: 'info' });
  };

  const renderEtaCell = (ticket: Ticket) => {
    if (ticket.status === 'waiting') {
      const eta = etas[ticket.id];
      return eta ? formatEtaRange(eta) : '—';
    }
    if (ticket.status === 'called') {
      return `Grace ${formatCountdown(getGraceRemainingMs(ticket, effectiveNow))}`;
    }
    if (ticket.status === 'in_consult') {
      return `Elapsed ${formatElapsedMinutes(ticket.startedAt, now)}`;
    }
    if (ticket.status === 'done' && ticket.startedAt && ticket.endedAt) {
      const mins = Math.max(1, Math.round((ticket.endedAt - ticket.startedAt) / 60000));
      return `${mins} min consult`;
    }
    return '—';
  };

  const renderActions = (ticket: Ticket) => {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {ticket.status === 'waiting' && (
          <label className="inline-flex items-center">
            <span className="sr-only">Priority for {ticket.token}</span>
            <select
              value={ticket.priority}
              onChange={(e) => {
                const next = e.target.value as Priority;
                runAction(
                  () => setPriority(ticket.id, next),
                  `Updated ${ticket.token} to ${next.toLowerCase()} priority.`
                );
              }}
              className="min-h-[38px] cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
            >
              <option value="NORMAL">Normal</option>
              <option value="URGENT">Urgent</option>
              <option value="EMERGENCY">Emergency</option>
            </select>
          </label>
        )}

        {ticket.status === 'called' && (
          <>
            <button
              type="button"
              onClick={() =>
                runAction(
                  () => startConsult(ticket.id),
                  `Started consultation for ${ticket.token}.`
                )
              }
              className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap shadow-sm transition-all hover:bg-[#115E59] active:scale-[0.98]"
            >
              Start
            </button>
            <button
              type="button"
              onClick={() =>
                runAction(
                  () => markNoShow(ticket.id),
                  `Marked ${ticket.token} as no-show.`
                )
              }
              className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap transition-all hover:border-red-200 hover:bg-red-50 hover:text-[#DC2626] active:scale-[0.98]"
            >
              No-show
            </button>
          </>
        )}

        {ticket.status === 'in_consult' && (
          <button
            type="button"
            onClick={() =>
              runAction(
                () => finishConsult(ticket.id),
                `Finished consultation for ${ticket.token}.`
              )
            }
            className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap shadow-sm transition-all hover:bg-[#115E59] active:scale-[0.98]"
          >
            Finish
          </button>
        )}
      </div>
    );
  };

  return (
    <main className="mx-auto max-w-[1100px] px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <StaffSubNav />
        <button
          type="button"
          onClick={() => setStaffUnlocked(false)}
          className="mb-6 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-800"
        >
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          Lock console
        </button>
      </div>

      {/* Title & primary toolbar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Staff dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {activeDoctor?.name} · Room {activeDoctor?.code}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCallNext}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#0F766E] px-5 py-2 text-sm font-semibold text-white whitespace-nowrap shadow-sm transition-all hover:bg-[#115E59] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
          >
            Call Next
          </button>
          <button
            type="button"
            onClick={() => setWalkInOpen(true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 whitespace-nowrap shadow-sm transition-all hover:bg-slate-50 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add walk-in
          </button>
          <button
            type="button"
            onClick={handleReset}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold whitespace-nowrap transition-all active:scale-[0.98] ${
              confirmReset
                ? 'border-[#DC2626] bg-[#DC2626] text-white shadow-sm hover:bg-red-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {confirmReset ? 'Confirm reset' : 'Reset demo data'}
          </button>
        </div>
      </div>

      {/* Top 4 Stat Cards */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card-fade-in rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Waiting</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Users className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {waitingOrdered.length}
          </p>
        </div>

        <div className="card-fade-in rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Avg consult</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#0F766E]">
              <Clock className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {avg.toFixed(1)}
            <span className="ml-1 text-sm font-medium text-slate-500">min</span>
          </p>
        </div>

        <div className="card-fade-in rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Seen today</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {doneCount}
          </p>
        </div>

        <div className="card-fade-in rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">No-shows</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <UserX className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {noShowCount}
          </p>
        </div>
      </div>

      {/* Doctor tab selector */}
      <div
        role="tablist"
        aria-label="Doctors"
        className="mt-7 inline-flex items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm"
      >
        {doctors.map((doctor) => {
          const isSelected = doctor.id === activeDoctor?.id;
          const docWaitingCount = orderWaiting(
            tickets.filter((t) => t.doctorId === doctor.id),
            now
          ).length;
          return (
            <button
              key={doctor.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedDoctorId(doctor.id)}
              className={`min-h-[40px] rounded-xl px-4 py-2 text-sm font-semibold whitespace-nowrap transition-all active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
                isSelected
                  ? 'bg-[#CCFBF1] text-[#0F766E]'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {doctor.name}
              <span className="ml-2 font-mono text-xs font-medium opacity-75 tabular-nums">
                {doctor.code} · {docWaitingCount}
              </span>
            </button>
          );
        })}
      </div>

      {/* Queue table card */}
      <section className="card-fade-in mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {activeRows.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Inbox className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="mt-4 text-base font-semibold text-slate-900">
              No patients waiting right now
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {activeDoctor?.name}&apos;s queue is clear. Add a walk-in or wait for new check-ins.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500">
                    <th className="px-5 py-3.5">Token</th>
                    <th className="px-5 py-3.5">Patient</th>
                    <th className="px-5 py-3.5">Priority</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">ETA</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeRows.map((ticket) => {
                    const aged = isAgedToUrgent(ticket, now);
                    return (
                      <tr
                        key={ticket.id}
                        className={`transition-colors ${
                          ticket.status === 'called'
                            ? 'bg-amber-50/50'
                            : ticket.status === 'in_consult'
                              ? 'bg-[#CCFBF1]/25'
                              : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td className="px-5 py-4 font-mono text-sm font-semibold tabular-nums">
                          <Link
                            to={`/t/${encodeURIComponent(ticket.token)}`}
                            className="text-[#0F766E] hover:underline"
                          >
                            {ticket.token}
                          </Link>
                        </td>
                        <td className="px-5 py-4">
                          <div className="font-medium text-slate-900">
                            {ticket.name}
                          </div>
                          <div className="font-mono text-xs text-slate-500 tabular-nums">
                            {ticket.phone}
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <PriorityBadge
                            priority={ticket.priority}
                            agedToUrgent={aged}
                          />
                        </td>
                        <td className="px-5 py-4">
                          <StatusText status={ticket.status} />
                        </td>
                        <td className="px-5 py-4 font-mono text-xs font-medium text-slate-700 tabular-nums whitespace-nowrap">
                          {renderEtaCell(ticket)}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex justify-end">{renderActions(ticket)}</div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile stacked rows */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {activeRows.map((ticket) => {
                const aged = isAgedToUrgent(ticket, now);
                return (
                  <li
                    key={ticket.id}
                    className={`p-4 ${
                      ticket.status === 'called'
                        ? 'bg-amber-50/50'
                        : ticket.status === 'in_consult'
                          ? 'bg-[#CCFBF1]/25'
                          : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/t/${encodeURIComponent(ticket.token)}`}
                            className="font-mono text-base font-semibold text-[#0F766E] tabular-nums hover:underline"
                          >
                            {ticket.token}
                          </Link>
                          <PriorityBadge
                            priority={ticket.priority}
                            agedToUrgent={aged}
                          />
                        </div>
                        <p className="mt-1 truncate text-sm font-medium text-slate-900">
                          {ticket.name}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <StatusText status={ticket.status} />
                        <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                          {renderEtaCell(ticket)}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3">{renderActions(ticket)}</div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      {/* Completed & no-show history */}
      {recentHistory.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-semibold text-slate-600">
            Completed and no-show ({recentHistory.length})
          </h2>
          <div className="card-fade-in mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <ul className="divide-y divide-slate-100">
              {recentHistory.map((ticket) => (
                <li
                  key={ticket.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Link
                      to={`/t/${encodeURIComponent(ticket.token)}`}
                      className="font-mono text-xs font-semibold text-slate-500 hover:text-[#0F766E] hover:underline tabular-nums shrink-0"
                    >
                      {ticket.token}
                    </Link>
                    <span className="truncate font-medium text-slate-900">
                      {ticket.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {renderEtaCell(ticket)}
                    </span>
                    <StatusText status={ticket.status} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {walkInOpen && activeDoctor && (
        <AddWalkInModal
          doctors={doctors}
          defaultDoctorId={activeDoctor.id}
          onClose={() => setWalkInOpen(false)}
          onSubmit={(input) => {
            const ticket = addTicket(input);
            setWalkInOpen(false);
            setSelectedDoctorId(ticket.doctorId);
            setToast({
              message: `Added walk-in ${ticket.token}.`,
              tone: 'success',
            });
          }}
        />
      )}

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
