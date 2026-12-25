import { useEffect, useState } from 'react';
import { Clock, Inbox, Stethoscope, Users, Volume2 } from 'lucide-react';
import { useQueue } from '../context/QueueContext';
import {
  avgService,
  computeEtas,
  formatCountdown,
  getCompletedDurations,
  getGraceRemainingMs,
  orderWaiting,
} from '../engine/queue';
import { useI18n } from '../i18n';
import { navigate } from '../router';

export function QueueDisplayPage({ doctorId }: { doctorId?: string }) {
  const { doctors, tickets, now, getPatientToken } = useQueue();
  const { t } = useI18n();
  const [liveClock, setLiveClock] = useState<number>(() => Date.now());

  const matchedDoctor = doctorId
    ? doctors.find((d) => d.id === decodeURIComponent(doctorId)) ?? null
    : null;
  const activeDoctor = matchedDoctor ?? doctors[0];
  const doctorNotFound = Boolean(doctorId && !matchedDoctor && activeDoctor);

  const savedToken = getPatientToken()?.toUpperCase() ?? null;

  const doctorTickets = activeDoctor
    ? tickets.filter((tk) => tk.doctorId === activeDoctor.id)
    : [];
  const inConsultTicket =
    doctorTickets.find((tk) => tk.status === 'in_consult') ?? null;
  const calledTicket =
    doctorTickets.find((tk) => tk.status === 'called') ?? null;
  const waitingOrdered = orderWaiting(doctorTickets, now);
  const nextFive = waitingOrdered.slice(0, 5);
  const avg = avgService(getCompletedDurations(doctorTickets));
  const etas = computeEtas(doctorTickets, now, avg);

  const hasCalled = calledTicket !== null;
  useEffect(() => {
    if (!hasCalled) return;
    setLiveClock(Date.now());
    const id = window.setInterval(() => {
      setLiveClock(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasCalled]);

  const graceMs = calledTicket ? getGraceRemainingMs(calledTicket, liveClock) : 0;

  const isMine = (token: string | null | undefined) =>
    Boolean(savedToken && token && token.toUpperCase() === savedToken);

  return (
    <main className="mx-auto max-w-[1100px] px-4 py-6 sm:px-6 sm:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {t('queueDisplayTitle')}
          </h1>
          {activeDoctor && (
            <p className="mt-1 text-sm text-slate-500">
              {activeDoctor.name} · {t('room')} {activeDoctor.code}
            </p>
          )}
        </div>

        {/* Doctor tab selector */}
        <div
          role="tablist"
          aria-label={t('selectDoctor')}
          className="inline-flex w-fit items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm"
        >
          {doctors.map((doctor) => {
            const isSelected = doctor.id === activeDoctor?.id;
            const docWaiting = orderWaiting(
              tickets.filter((tk) => tk.doctorId === doctor.id),
              now
            ).length;
            return (
              <button
                key={doctor.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => navigate(`/queue/${encodeURIComponent(doctor.id)}`)}
                className={`min-h-[40px] rounded-xl px-4 py-2 text-sm font-semibold whitespace-nowrap transition-all active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
                  isSelected
                    ? 'bg-[#CCFBF1] text-[#0F766E]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {doctor.name}
                <span className="ml-2 font-mono text-xs font-medium opacity-75 tabular-nums">
                  {doctor.code} · {docWaiting}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {doctorNotFound && activeDoctor && (
        <div
          role="status"
          className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800"
        >
          {t('queueDoctorNotFound', { doctor: activeDoctor.name })}
        </div>
      )}

      {/* Now Serving & Being Called */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <section
          aria-label={t('nowServing')}
          className={`card-fade-in overflow-hidden rounded-2xl border shadow-sm ${
            isMine(inConsultTicket?.token)
              ? 'border-[#0F766E] bg-gradient-to-br from-[#0F766E] to-[#115E59] text-white'
              : 'border-slate-200 bg-white text-slate-900'
          }`}
        >
          <div className="p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2">
              <p
                className={`inline-flex items-center gap-2 text-sm font-semibold ${
                  isMine(inConsultTicket?.token) ? 'text-teal-100' : 'text-[#0F766E]'
                }`}
              >
                <Stethoscope className="h-4 w-4" aria-hidden="true" />
                {t('nowServing')}
              </p>
              {isMine(inConsultTicket?.token) && (
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold text-white">
                  {t('yourTokenBadge')}
                </span>
              )}
            </div>
            <p className="mt-3 font-mono text-5xl font-bold tracking-tight tabular-nums sm:text-6xl">
              {inConsultTicket ? inConsultTicket.token : '—'}
            </p>
          </div>
        </section>

        <section
          aria-label={t('beingCalled')}
          className={`card-fade-in overflow-hidden rounded-2xl border shadow-sm ${
            isMine(calledTicket?.token)
              ? 'border-[#0F766E] bg-[#CCFBF1]/60'
              : calledTicket
                ? 'border-amber-200 bg-amber-50'
                : 'border-slate-200 bg-white'
          }`}
        >
          <div className="p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2">
              <p
                className={`inline-flex items-center gap-2 text-sm font-semibold ${
                  isMine(calledTicket?.token)
                    ? 'text-[#0F766E]'
                    : calledTicket
                      ? 'text-amber-900'
                      : 'text-slate-600'
                }`}
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                {t('beingCalled')}
              </p>
              {isMine(calledTicket?.token) && (
                <span className="rounded-full bg-[#0F766E] px-2.5 py-0.5 text-xs font-semibold text-white">
                  {t('yourTokenBadge')}
                </span>
              )}
            </div>
            <p className="mt-3 font-mono text-5xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-6xl">
              {calledTicket ? calledTicket.token : '—'}
            </p>
            <p
              className={`mt-2 font-mono text-sm font-medium tabular-nums ${
                calledTicket ? 'text-amber-800' : 'text-slate-500'
              }`}
            >
              {calledTicket
                ? `${t('graceRemaining')}: ${formatCountdown(graceMs)}`
                : t('none')}
            </p>
          </div>
        </section>
      </div>

      {/* Waiting count & Avg consult */}
      <div className="mt-4 grid grid-cols-2 gap-4">
        <div className="card-fade-in rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-sm">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Users className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
            {t('waitingLabel')}
          </p>
          <p className="mt-1 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {waitingOrdered.length}
          </p>
        </div>
        <div className="card-fade-in rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-sm">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Clock className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
            {t('avgConsultLabel')}
          </p>
          <p className="mt-1 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {avg.toFixed(1)}{' '}
            <span className="text-base font-medium text-slate-500">
              {t('minUnit')}
            </span>
          </p>
        </div>
      </div>

      {/* Next 5 tokens (tokens only) */}
      <section className="card-fade-in mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            {t('nextFiveTitle')}
          </h2>
        </div>

        {nextFive.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Inbox className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-medium text-slate-600">
              {t('noWaitingTokens')}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {nextFive.map((ticket, index) => {
              const eta = etas[ticket.id];
              const mine = isMine(ticket.token);
              return (
                <li
                  key={ticket.id}
                  className={`flex min-h-[68px] items-center justify-between gap-4 px-6 py-4 ${
                    mine ? 'bg-[#CCFBF1]/45' : ''
                  }`}
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span className="w-7 font-mono text-sm font-medium text-slate-500 tabular-nums">
                      {t('positionShort', { position: index + 1 })}
                    </span>
                    <span
                      className={`font-mono text-2xl font-bold tracking-tight tabular-nums ${
                        mine ? 'text-[#0F766E]' : 'text-slate-900'
                      }`}
                    >
                      {ticket.token}
                    </span>
                    {mine && (
                      <span className="rounded-full bg-[#0F766E] px-2.5 py-0.5 text-xs font-semibold text-white">
                        {t('yourTokenBadge')}
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-sm font-medium text-slate-700 tabular-nums whitespace-nowrap">
                    {eta
                      ? t('etaAbout', {
                          min: eta.minMinutes,
                          max: eta.maxMinutes,
                        })
                      : '—'}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="mt-5 flex flex-col gap-1 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <span>{t('estimatesRefresh')}</span>
        <span>{t('tokenOnlyNote')}</span>
      </div>
    </main>
  );
}
