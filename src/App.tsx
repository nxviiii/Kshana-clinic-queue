import { GlobalBackground } from './components/GlobalBackground';
import { Header } from './components/Header';
import { QueueProvider } from './context/QueueContext';
import { CheckinPage } from './pages/CheckinPage';
import { LandingPage } from './pages/LandingPage';
import { QueueDisplayPage } from './pages/QueueDisplayPage';
import { StaffAnalyticsPage } from './pages/StaffAnalyticsPage';
import { StaffPage } from './pages/StaffPage';
import { StaffQrPage } from './pages/StaffQrPage';
import { TicketPage } from './pages/TicketPage';
import { Link, useRoute } from './router';

function AppRoutes() {
  const { pathname } = useRoute();

  if (pathname === '/') {
    return <LandingPage />;
  }

  if (pathname === '/staff') {
    return <StaffPage />;
  }

  if (pathname === '/staff/qr') {
    return <StaffQrPage />;
  }

  if (pathname === '/staff/analytics') {
    return <StaffAnalyticsPage />;
  }

  if (pathname === '/checkin') {
    return <CheckinPage />;
  }

  if (pathname === '/queue') {
    return <QueueDisplayPage />;
  }

  const queueMatch = pathname.match(/^\/queue\/([^/]+)$/);
  if (queueMatch) {
    return <QueueDisplayPage doctorId={queueMatch[1]} />;
  }

  const ticketMatch = pathname.match(/^\/t\/([^/]+)$/);
  if (ticketMatch) {
    return <TicketPage token={ticketMatch[1]} />;
  }

  return (
    <main className="mx-auto max-w-lg px-4 py-16 text-center sm:px-6">
      <h1 className="text-2xl font-bold text-[#0F1B24]">Page not found</h1>
      <p className="mt-2 text-sm text-[#4F6370]">
        The page you requested does not exist.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#0B6E75] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#09585E]"
      >
        Back to home
      </Link>
    </main>
  );
}

export default function App() {
  return (
    <QueueProvider>
      <div className="relative min-h-dvh bg-[#F8FAFC] text-[#0F172A]">
        <GlobalBackground />
        <div className="relative z-10">
          <Header />
          <AppRoutes />
        </div>
      </div>
    </QueueProvider>
  );
}
