import { useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';

const STAFF_PIN = '1234';

export function StaffPinGate({ onUnlock }: { onUnlock: () => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (pin.trim() === STAFF_PIN) {
      setError(null);
      onUnlock();
    } else {
      setError('Incorrect PIN. Please enter the 4-digit staff PIN.');
      setPin('');
    }
  };

  return (
    <main className="mx-auto max-w-sm px-4 py-14 sm:px-6 sm:py-20">
      <div className="card-fade-in rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#CCFBF1] text-[#0F766E]">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-xl font-bold tracking-tight text-slate-900">
          Staff access
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Enter the 4-digit PIN to manage clinic queues.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-[#DC2626]"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="staff-pin-shared"
              className="block text-sm font-semibold text-slate-800"
            >
              PIN
            </label>
            <input
              id="staff-pin-shared"
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={4}
              autoFocus
              autoComplete="off"
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                if (error) setError(null);
              }}
              placeholder="••••"
              className="mt-1.5 block min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 font-mono text-xl tracking-[0.4em] text-slate-900 placeholder:tracking-[0.2em] placeholder:text-slate-400 focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
            />
          </div>

          <button
            type="submit"
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#115E59] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
          >
            Unlock console
          </button>
        </form>
      </div>
    </main>
  );
}
