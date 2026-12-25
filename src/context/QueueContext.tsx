import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import * as store from '../data/store';
import type {
  AddTicketInput,
  Doctor,
  Priority,
  QueueEvent,
  StoreState,
  Ticket,
} from '../types';

const TICKER_INTERVAL_MS = 15 * 1000;
const AUTO_NOSHOW_CHECK_MS = 1000;

interface QueueContextValue {
  doctors: Doctor[];
  tickets: Ticket[];
  lastEvent: QueueEvent | null;
  now: number;
  isStaffUnlocked: boolean;
  setStaffUnlocked: (unlocked: boolean) => void;
  addTicket: (input: AddTicketInput) => Ticket;
  setPriority: (ticketId: string, priority: Priority) => Ticket;
  callNext: (doctorId: string) => Ticket;
  startConsult: (ticketId: string) => Ticket;
  finishConsult: (ticketId: string) => Ticket;
  markNoShow: (ticketId: string) => Ticket;
  rejoin: (ticketId: string) => Ticket;
  resetDemoData: () => StoreState;
  savePatientToken: (token: string) => void;
  getPatientToken: () => string | null;
}

const QueueContext = createContext<QueueContextValue | null>(null);

export function QueueProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StoreState>(() => store.getState());
  const [now, setNow] = useState<number>(() => Date.now());
  const [isStaffUnlocked, setStaffUnlocked] = useState<boolean>(false);

  // Subscribe to store updates (local mutations & cross-tab storage sync)
  useEffect(() => {
    store.processAutoNoShows(Date.now());
    setState(store.getState());
    return store.subscribe((next) => {
      setState(next);
      setNow(Date.now());
    });
  }, []);

  // Re-render every 15 seconds so live ETAs always stay current
  useEffect(() => {
    const id = window.setInterval(() => {
      const currentNow = Date.now();
      store.processAutoNoShows(currentNow);
      setNow(currentNow);
    }, TICKER_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, []);

  // Trigger auto no-show promptly once any called ticket passes 5 minutes
  useEffect(() => {
    const hasCalled = state.tickets.some((t) => t.status === 'called');
    if (!hasCalled) return;
    const id = window.setInterval(() => {
      store.processAutoNoShows(Date.now());
    }, AUTO_NOSHOW_CHECK_MS);
    return () => window.clearInterval(id);
  }, [state.tickets]);

  const addTicket = useCallback((input: AddTicketInput) => store.addTicket(input), []);
  const setPriority = useCallback(
    (ticketId: string, priority: Priority) => store.setPriority(ticketId, priority),
    []
  );
  const callNext = useCallback((doctorId: string) => store.callNext(doctorId), []);
  const startConsult = useCallback((ticketId: string) => store.startConsult(ticketId), []);
  const finishConsult = useCallback((ticketId: string) => store.finishConsult(ticketId), []);
  const markNoShow = useCallback((ticketId: string) => store.markNoShow(ticketId), []);
  const rejoin = useCallback((ticketId: string) => store.rejoin(ticketId), []);
  const resetDemoData = useCallback(() => store.resetDemoData(), []);
  const savePatientToken = useCallback((token: string) => store.savePatientToken(token), []);
  const getPatientToken = useCallback(() => store.getPatientToken(), []);

  const value = useMemo<QueueContextValue>(
    () => ({
      doctors: state.doctors,
      tickets: state.tickets,
      lastEvent: state.lastEvent,
      now,
      isStaffUnlocked,
      setStaffUnlocked,
      addTicket,
      setPriority,
      callNext,
      startConsult,
      finishConsult,
      markNoShow,
      rejoin,
      resetDemoData,
      savePatientToken,
      getPatientToken,
    }),
    [
      state.doctors,
      state.tickets,
      state.lastEvent,
      now,
      isStaffUnlocked,
      addTicket,
      setPriority,
      callNext,
      startConsult,
      finishConsult,
      markNoShow,
      rejoin,
      resetDemoData,
      savePatientToken,
      getPatientToken,
    ]
  );

  return <QueueContext.Provider value={value}>{children}</QueueContext.Provider>;
}

export function useQueue(): QueueContextValue {
  const ctx = useContext(QueueContext);
  if (!ctx) {
    throw new Error('useQueue must be used within a QueueProvider.');
  }
  return ctx;
}
