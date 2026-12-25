import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Clock, Stethoscope } from 'lucide-react';
import { useQueue } from '../context/QueueContext';
import {
  avgService,
  computeEtas,
  getCompletedDurations,
  orderWaiting,
} from '../engine/queue';
import { useI18n } from '../i18n';
import { navigate, useRoute } from '../router';

export function CheckinPage() {
  const { doctors, tickets, now, addTicket, savePatientToken } = useQueue();
  const { lang, t } = useI18n();
  const { params } = useRoute();
  const queryDoctor = params.get('doctor');

  const validQueryDoctor = queryDoctor
    ? doctors.find((d) => d.id === queryDoctor) ?? null
    : null;

  const [doctorId, setDoctorId] = useState<string>(
    () => validQueryDoctor?.id ?? doctors[0]?.id ?? ''
  );
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(
    queryDoctor && !validQueryDoctor ? t('doctorNotFoundError') : null
  );
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (validQueryDoctor) {
      setDoctorId(validQueryDoctor.id);
      setError(null);
    } else if (queryDoctor && !validQueryDoctor) {
      setError(t('doctorNotFoundError'));
    }
  }, [queryDoctor, validQueryDoctor, lang]);

  const selectedDoctor = doctors.find((d) => d.id === doctorId) ?? doctors[0];
  const docTickets = selectedDoctor
    ? tickets.filter((tk) => tk.doctorId === selectedDoctor.id)
    : [];
  const waiting = orderWaiting(docTickets, now);
  const waitingCount = waiting.length;
  const avg = avgService(getCompletedDurations(docTickets));
  const etas = computeEtas(docTickets, now, avg);
  const lastWaiting = waiting[waiting.length - 1];
  const lastEta = lastWaiting ? etas[lastWaiting.id] : null;
  const expectedNewWait = lastEta
    ? lastEta.expectedMinutes + avg
    : docTickets.some((tk) => tk.status === 'in_consult')
      ? avg * 0.6
      : 0;
  const estLow = expectedNewWait > 0 ? Math.max(0, Math.floor(expectedNewWait * 0.8)) : 0;
  const estHigh = expectedNewWait > 0 ? Math.ceil(expectedNewWait * 1.2) : 1;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!doctorId) {
      setError(t('selectDoctorError'));
      return;
    }

    setSubmitting(true);
    try {
      const ticket = addTicket({
        doctorId,
        name,
        phone,
      });
      savePatientToken(ticket.token);
      navigate(`/t/${encodeURIComponent(ticket.token)}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('createTicketError'));
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-[1100px] px-4 py-8 sm:px-6 sm:py-14">
      <div className="mx-auto max-w-lg">
        <div className="mb-6 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            {t('checkinTitle')}
          </h1>
          <p className="mt-2 text-base text-slate-600">
            {t('checkinSubtitle')}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="card-fade-in rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
        >
          {error && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-[#DC2626]"
            >
              {error}
            </div>
          )}

          <fieldset>
            <legend className="text-sm font-semibold text-slate-800">
              {t('selectDoctor')}
            </legend>
            <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {doctors.map((doctor) => {
                const selected = doctor.id === doctorId;
                const dWaiting = orderWaiting(
                  tickets.filter((tk) => tk.doctorId === doctor.id),
                  now
                ).length;
                return (
                  <button
                    key={doctor.id}
                    type="button"
                    onClick={() => {
                      setDoctorId(doctor.id);
                      setError(null);
                    }}
                    aria-pressed={selected}
                    className={`flex min-h-[68px] flex-col items-start justify-center rounded-2xl border px-4 py-3.5 text-left transition-all active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
                      selected
                        ? 'border-[#0F766E] bg-[#CCFBF1]/45 shadow-sm'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex w-full items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <Stethoscope
                          className={`h-4 w-4 ${selected ? 'text-[#0F766E]' : 'text-slate-400'}`}
                          aria-hidden="true"
                        />
                        {doctor.name}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold ${
                          selected
                            ? 'bg-[#0F766E] text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {doctor.code}
                      </span>
                    </span>
                    <span className="mt-1 pl-6 text-xs text-slate-500 tabular-nums">
                      {t('waitingCountInline', { count: dWaiting })}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {selectedDoctor && (
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-600 tabular-nums">
              <Clock className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" aria-hidden="true" />
              <span>
                {t('currentWaitInline', {
                  doctor: selectedDoctor.name,
                  min: estLow,
                  max: estHigh,
                })}{' '}
                · {t('aheadInQueue', { count: waitingCount })}
              </span>
            </div>
          )}

          <div className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="checkin-name"
                className="block text-sm font-semibold text-slate-800"
              >
                {t('fullName')}
              </label>
              <input
                id="checkin-name"
                name="name"
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={t('fullNamePlaceholder')}
                className="mt-2 block min-h-[52px] w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
              />
            </div>

            <div>
              <label
                htmlFor="checkin-phone"
                className="block text-sm font-semibold text-slate-800"
              >
                {t('phoneNumber')}
              </label>
              <input
                id="checkin-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                required
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={t('phonePlaceholder')}
                className="mt-2 block min-h-[52px] w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-7 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0F766E] px-6 py-3.5 text-base font-semibold text-white shadow-sm transition-all hover:bg-[#115E59] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
          >
            {submitting
              ? t('creatingToken')
              : lang === 'en'
                ? 'Generate token'
                : t('getQueueToken')}
            {!submitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
          </button>
        </form>
      </div>
    </main>
  );
}
