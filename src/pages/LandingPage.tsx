import {
  ArrowRight,
  Clock,
  RotateCcw,
  ShieldAlert,
  Stethoscope,
} from 'lucide-react';
import { KshanaLogoMark } from '../components/KshanaLogo';
import { useQueue } from '../context/QueueContext';
import {
  avgService,
  computeEtas,
  getCompletedDurations,
  orderWaiting,
} from '../engine/queue';
import { Link } from '../router';

export function LandingPage() {
  const { doctors, tickets, now, getPatientToken } = useQueue();
  const savedToken = getPatientToken();
  const hasSavedTicket =
    savedToken !== null &&
    tickets.some((t) => t.token.toUpperCase() === savedToken.toUpperCase());

  return (
    <main className="mx-auto max-w-[1100px] px-4 py-10 sm:px-6 sm:py-16">
      {/* Centered 96px brand logo on home hero */}
      <div className="mb-8 flex justify-center">
        <KshanaLogoMark size={96} />
      </div>

      {/* Hero */}
      <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
        <section className="lg:col-span-7">
          <h1
            className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]"
            style={{ textWrap: 'balance' }}
          >
            Know exactly when your turn comes
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Check in from your phone, follow your live queue position, and see
            calm, accurate waiting estimates without crowding the front desk.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              to="/checkin"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#0F766E] px-6 py-3 text-base font-semibold text-white shadow-sm transition-all hover:bg-[#115E59] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
            >
              Get a token
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/staff"
              className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-3 text-base font-semibold text-slate-800 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
            >
              Staff login
            </Link>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600">
            <Link
              to="/queue"
              className="font-medium text-[#0F766E] hover:underline underline-offset-4"
            >
              View live queue board
            </Link>
            {hasSavedTicket && savedToken && (
              <Link
                to={`/t/${savedToken}`}
                className="font-medium text-[#0F766E] hover:underline underline-offset-4"
              >
                Open my token <span className="font-mono font-semibold">{savedToken}</span>
              </Link>
            )}
          </div>
        </section>

        {/* Illustrated sample token card */}
        <section
          aria-label="Sample token preview"
          className="card-fade-in lg:col-span-5"
        >
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="bg-gradient-to-br from-[#0F766E] to-[#115E59] px-6 py-5 text-white">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-teal-100">
                  Sample token
                </span>
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white">
                  Waiting
                </span>
              </div>
              <p className="mt-2 font-mono text-5xl font-semibold tracking-tight tabular-nums">
                A-012
              </p>
              <p className="mt-1.5 text-xs text-teal-100">
                Dr. Rao · Room A
              </p>
            </div>

            <div className="p-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Estimated wait
                  </p>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                    about 25-35 min
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-medium text-slate-500">Position</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-[#0F766E] tabular-nums">
                    #4
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#CCFBF1]">
                  <div className="h-full w-2/5 rounded-full bg-[#0F766E]" />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                  <span>Checked in</span>
                  <span>Your turn</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Three feature cards */}
      <section className="mt-12 grid grid-cols-1 gap-5 md:mt-16 md:grid-cols-3">
        <div className="card-fade-in rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#0F766E]">
            <Clock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900">
            Live wait time
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Wait ranges recalculate automatically from real consultation times as
            each patient is seen.
          </p>
        </div>

        <div className="card-fade-in rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900">
            Priority care
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Emergency and urgent cases are placed ahead safely, while long waits
            are automatically elevated.
          </p>
        </div>

        <div className="card-fade-in rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#0F766E]">
            <RotateCcw className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900">
            No-show rejoin
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Missed your call? Rejoin once within 30 minutes directly from your
            ticket page without restarting.
          </p>
        </div>
      </section>

      {/* Doctors quick check-in */}
      <section className="card-fade-in mt-10 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-100 px-6 py-4">
          <Stethoscope className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">
            Available doctors
          </h2>
        </div>

        <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          {doctors.map((doctor) => {
            const docTickets = tickets.filter((t) => t.doctorId === doctor.id);
            const waiting = orderWaiting(docTickets, now);
            const avg = avgService(getCompletedDurations(docTickets));
            const etas = computeEtas(docTickets, now, avg);
            const lastWaiting = waiting[waiting.length - 1];
            const lastEta = lastWaiting ? etas[lastWaiting.id] : null;
            const estNewWait = lastEta
              ? `${Math.max(0, Math.floor((lastEta.expectedMinutes + avg) * 0.8))}-${Math.ceil((lastEta.expectedMinutes + avg) * 1.2)} min`
              : docTickets.some((t) => t.status === 'in_consult' || t.status === 'called')
                ? `${Math.max(2, Math.round(avg * 0.5))}-${Math.round(avg * 1.1)} min`
                : 'Next available';

            return (
              <Link
                key={doctor.id}
                to={`/checkin?doctor=${encodeURIComponent(doctor.id)}`}
                className="flex items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0F766E]"
              >
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-base font-semibold text-slate-900">
                      {doctor.name}
                    </span>
                    <span className="font-mono text-xs font-medium text-slate-500">
                      Room {doctor.code}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    {waiting.length} waiting · Est. {estNewWait}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#0F766E]">
                  Check in
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </main>
  );
}
