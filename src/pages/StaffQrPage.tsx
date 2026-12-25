import { useState } from 'react';
import { Check, Copy, ExternalLink, Lock, Printer } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { StaffPinGate } from '../components/StaffPinGate';
import { StaffSubNav } from '../components/StaffSubNav';
import { useQueue } from '../context/QueueContext';

export function StaffQrPage() {
  const { doctors, isStaffUnlocked, setStaffUnlocked } = useQueue();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);

  if (!isStaffUnlocked) {
    return <StaffPinGate onUnlock={() => setStaffUnlocked(true)} />;
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const handleCopy = async (doctorId: string, url: string) => {
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(doctorId);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === doctorId ? null : prev));
      }, 2000);
    } catch {
      setCopyError('Could not copy automatically. Please copy the link text below.');
    }
  };

  return (
    <main className="mx-auto max-w-[1100px] px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <StaffSubNav />
        <button
          type="button"
          onClick={() => setStaffUnlocked(false)}
          className="mb-6 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-800 print:hidden"
        >
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          Lock console
        </button>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Check-in QR codes
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Print or display these codes so patients can check in directly for each doctor.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-[44px] w-fit items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 whitespace-nowrap shadow-sm transition-all hover:bg-slate-50 active:scale-[0.98] print:hidden"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print sheet
        </button>
      </div>

      {copyError && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-[#DC2626] print:hidden"
        >
          {copyError}
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
        {doctors.map((doctor) => {
          const checkinUrl = `${origin}/checkin?doctor=${encodeURIComponent(doctor.id)}`;
          const isCopied = copiedId === doctor.id;

          return (
            <section
              key={doctor.id}
              className="card-fade-in flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8 print:break-inside-avoid"
            >
              <h2 className="text-lg font-bold text-slate-900">
                {doctor.name}
              </h2>
              <p className="mt-0.5 text-sm text-slate-500">
                Room {doctor.code}
              </p>

              <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <QRCodeSVG
                  value={checkinUrl}
                  size={200}
                  level="M"
                  fgColor="#0F172A"
                  bgColor="#FFFFFF"
                  title={`Check-in QR code for ${doctor.name}`}
                />
              </div>

              <p className="mt-4 max-w-full break-all font-mono text-xs text-slate-500">
                {checkinUrl}
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => void handleCopy(doctor.id, checkinUrl)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shadow-sm transition-all hover:bg-[#115E59] active:scale-[0.98]"
                >
                  {isCopied ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      Copy link
                    </>
                  )}
                </button>
                <a
                  href={checkinUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 whitespace-nowrap transition-all hover:bg-slate-50 active:scale-[0.98]"
                >
                  Open
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}
