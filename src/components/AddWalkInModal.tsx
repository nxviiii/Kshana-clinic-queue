import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Doctor, Priority } from '../types';

interface AddWalkInModalProps {
  doctors: Doctor[];
  defaultDoctorId: string;
  onClose: () => void;
  onSubmit: (input: {
    doctorId: string;
    name: string;
    phone: string;
    priority: Priority;
  }) => void;
}

export function AddWalkInModal({
  doctors,
  defaultDoctorId,
  onClose,
  onSubmit,
}: AddWalkInModalProps) {
  const [doctorId, setDoctorId] = useState(defaultDoctorId);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [priority, setPriority] = useState<Priority>('NORMAL');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      onSubmit({ doctorId, name, phone, priority });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add walk-in patient.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="walkin-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="card-fade-in w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-6 shadow-xl sm:rounded-2xl sm:p-7">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />

        <div className="flex items-center justify-between gap-4">
          <h2 id="walkin-modal-title" className="text-lg font-bold text-slate-900">
            Add walk-in
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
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
              htmlFor="walkin-doctor"
              className="block text-sm font-semibold text-slate-800"
            >
              Doctor
            </label>
            <select
              id="walkin-doctor"
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              className="mt-1.5 block min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
            >
              {doctors.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>
                  {doctor.name} (Room {doctor.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="walkin-name"
              className="block text-sm font-semibold text-slate-800"
            >
              Patient name
            </label>
            <input
              id="walkin-name"
              type="text"
              autoFocus
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Full name"
              className="mt-1.5 block min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
            />
          </div>

          <div>
            <label
              htmlFor="walkin-phone"
              className="block text-sm font-semibold text-slate-800"
            >
              Phone number
            </label>
            <input
              id="walkin-phone"
              type="tel"
              inputMode="tel"
              required
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g. 9876543210"
              className="mt-1.5 block min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
            />
          </div>

          <div>
            <label
              htmlFor="walkin-priority"
              className="block text-sm font-semibold text-slate-800"
            >
              Priority
            </label>
            <select
              id="walkin-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
              className="mt-1.5 block min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
            >
              <option value="NORMAL">Normal</option>
              <option value="URGENT">Urgent</option>
              <option value="EMERGENCY">Emergency</option>
            </select>
          </div>

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-all hover:bg-slate-50 active:scale-[0.98]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#0F766E] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#115E59] active:scale-[0.98]"
            >
              Add to queue
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
