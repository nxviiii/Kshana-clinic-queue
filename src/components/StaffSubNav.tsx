import { BarChart3, ListOrdered, QrCode } from 'lucide-react';
import { Link, useRoute } from '../router';

const ITEMS = [
  { to: '/staff', label: 'Queue', Icon: ListOrdered },
  { to: '/staff/qr', label: 'QR codes', Icon: QrCode },
  { to: '/staff/analytics', label: 'Analytics', Icon: BarChart3 },
];

export function StaffSubNav() {
  const { pathname } = useRoute();

  return (
    <nav
      aria-label="Staff sections"
      className="mb-6 inline-flex w-fit items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm print:hidden"
    >
      {ITEMS.map(({ to, label, Icon }) => {
        const active = pathname === to;
        return (
          <Link
            key={to}
            to={to}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition-all active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
              active
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
