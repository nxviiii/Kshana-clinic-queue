import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  ensureAnonymousAuth,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type {
  AddTicketInput,
  Doctor,
  Priority,
  QueueEvent,
  StoreState,
  Ticket,
} from '../types';
import { GRACE_PERIOD_MS, REJOIN_WINDOW_MS, orderWaiting } from '../engine/queue';

const PATIENT_TOKEN_KEY = 'kshana_patient_token';
const TICKETS_COLLECTION = 'tickets';
const COUNTERS_COLLECTION = 'counters';
const META_COLLECTION = 'queueMeta';
const LAST_EVENT_DOC_ID = 'lastEvent';
const DOCTOR_QUERY_LIMIT = 100;

const MIN = 60 * 1000;

export const SEED_DOCTORS: Doctor[] = [
  { id: 'dr-rao', name: 'Dr. Rao', code: 'A' },
  { id: 'dr-khan', name: 'Dr. Khan', code: 'B' },
];

type Listener = (state: StoreState) => void;

interface SubscriberEntry {
  listener: Listener;
  doctorIds: string[];
}

const subscribers = new Set<SubscriberEntry>();
const doctorRefCounts = new Map<string, number>();
const doctorUnsubs = new Map<string, Unsubscribe>();
const ticketsByDoctor = new Map<string, Ticket[]>();
let lastEventUnsub: Unsubscribe | null = null;
let authBootStarted = false;
let authReady = false;
let inFlightAutoNoShowIds = new Set<string>();

let stateCache: StoreState = {
  doctors: SEED_DOCTORS.map((d) => ({ ...d })),
  tickets: [],
  counters: {
    'dr-rao': 0,
    'dr-khan': 0,
  },
  lastEvent: null,
};

function makeId(prefix = 'id'): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Math.floor(Date.now())}_${randomPart}`;
}

function makeEvent(
  partial: Omit<QueueEvent, 'id' | 'at'>,
  now: number
): QueueEvent {
  return {
    id: makeId('evt'),
    at: Math.floor(now),
    ...partial,
  };
}

function formatToken(code: string, seq: number): string {
  return `${code}-${String(seq).padStart(3, '0')}`;
}

function rebuildTicketsFromMap(): Ticket[] {
  const merged: Ticket[] = [];
  for (const list of ticketsByDoctor.values()) {
    for (const t of list) {
      merged.push(t);
    }
  }
  return merged;
}

function deriveCounters(tickets: Ticket[]): Record<string, number> {
  const next: Record<string, number> = { ...stateCache.counters };
  for (const doctor of SEED_DOCTORS) {
    let maxSeq = next[doctor.id] ?? 0;
    const prefix = `${doctor.code}-`;
    for (const t of tickets) {
      if (t.doctorId === doctor.id && t.token.startsWith(prefix)) {
        const parsed = Number.parseInt(t.token.slice(prefix.length), 10);
        if (Number.isFinite(parsed) && parsed > maxSeq) {
          maxSeq = parsed;
        }
      }
    }
    next[doctor.id] = maxSeq;
  }
  return next;
}

function emit(next: StoreState): void {
  stateCache = next;
  subscribers.forEach(({ listener }) => {
    listener(next);
  });
}

function attachDoctorListener(doctorId: string): void {
  if (!authReady || doctorUnsubs.has(doctorId)) return;

  const q = query(
    collection(db, TICKETS_COLLECTION),
    where('doctorId', '==', doctorId),
    limit(DOCTOR_QUERY_LIMIT)
  );

  const unsub = onSnapshot(
    q,
    (snapshot) => {
      const docs: Ticket[] = snapshot.docs.map((snap) => snap.data() as Ticket);
      ticketsByDoctor.set(doctorId, docs);

      // Clear auto no-show locks once Firestore confirms status changed
      for (const t of docs) {
        if (t.status !== 'called' && inFlightAutoNoShowIds.has(t.id)) {
          inFlightAutoNoShowIds.delete(t.id);
        }
      }

      const merged = rebuildTicketsFromMap();
      emit({
        ...stateCache,
        tickets: merged,
        counters: deriveCounters(merged),
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, TICKETS_COLLECTION);
    }
  );

  doctorUnsubs.set(doctorId, unsub);
}

function attachLastEventListener(): void {
  if (!authReady || lastEventUnsub) return;

  const eventRef = doc(db, META_COLLECTION, LAST_EVENT_DOC_ID);
  lastEventUnsub = onSnapshot(
    eventRef,
    (snapshot) => {
      if (!snapshot.exists()) return;
      const evt = snapshot.data() as QueueEvent;
      emit({
        ...stateCache,
        lastEvent: evt,
      });
    },
    (error) => {
      handleFirestoreError(
        error,
        OperationType.GET,
        `${META_COLLECTION}/${LAST_EVENT_DOC_ID}`
      );
    }
  );
}

function bootAuthAndListeners(): void {
  if (authReady) {
    for (const [docId, count] of doctorRefCounts.entries()) {
      if (count > 0) attachDoctorListener(docId);
    }
    if (subscribers.size > 0) attachLastEventListener();
    return;
  }
  if (authBootStarted) return;
  authBootStarted = true;

  void ensureAnonymousAuth().then((user) => {
    authBootStarted = false;
    if (!user) return;
    authReady = true;
    for (const [docId, count] of doctorRefCounts.entries()) {
      if (count > 0) attachDoctorListener(docId);
    }
    if (subscribers.size > 0) attachLastEventListener();
  });
}

function syncTicketMapForLocalWrite(tickets: Ticket[]): void {
  ticketsByDoctor.clear();
  for (const doctor of SEED_DOCTORS) {
    ticketsByDoctor.set(doctor.id, []);
  }
  for (const t of tickets) {
    const bucket = ticketsByDoctor.get(t.doctorId);
    if (bucket) {
      bucket.push(t);
    } else {
      ticketsByDoctor.set(t.doctorId, [t]);
    }
  }
}

export function createSeedState(now = Date.now()): StoreState {
  const baseNow = Math.floor(now);
  const doctors = SEED_DOCTORS.map((d) => ({ ...d }));

  // Keep seed strictly <= 10 documents for quota efficiency
  const tickets: Ticket[] = [
    // Dr. Rao — 3 completed consults (durations: 7, 9, 6 min -> avgService active)
    {
      id: 't-rao-1',
      token: 'A-001',
      doctorId: 'dr-rao',
      name: 'Meera Nair',
      phone: '9840011201',
      priority: 'NORMAL',
      status: 'done',
      queueAt: baseNow - 72 * MIN,
      calledAt: baseNow - 52 * MIN,
      startedAt: baseNow - 50 * MIN,
      endedAt: baseNow - 43 * MIN,
      rejoinCount: 0,
    },
    {
      id: 't-rao-2',
      token: 'A-002',
      doctorId: 'dr-rao',
      name: 'Karthik Reddy',
      phone: '9840011202',
      priority: 'NORMAL',
      status: 'done',
      queueAt: baseNow - 64 * MIN,
      calledAt: baseNow - 41 * MIN,
      startedAt: baseNow - 39 * MIN,
      endedAt: baseNow - 30 * MIN,
      rejoinCount: 0,
    },
    {
      id: 't-rao-3',
      token: 'A-003',
      doctorId: 'dr-rao',
      name: 'Sunita Joshi',
      phone: '9840011203',
      priority: 'URGENT',
      status: 'done',
      queueAt: baseNow - 54 * MIN,
      calledAt: baseNow - 24 * MIN,
      startedAt: baseNow - 22 * MIN,
      endedAt: baseNow - 16 * MIN,
      rejoinCount: 0,
    },
    // Dr. Rao — recent no-show within 30-min rejoin window
    {
      id: 't-rao-4',
      token: 'A-004',
      doctorId: 'dr-rao',
      name: 'Devika Menon',
      phone: '9840011205',
      priority: 'NORMAL',
      status: 'no_show',
      queueAt: baseNow - 49 * MIN,
      calledAt: baseNow - 13 * MIN,
      startedAt: null,
      endedAt: baseNow - 8 * MIN,
      rejoinCount: 0,
    },
    // Dr. Rao — currently in consult
    {
      id: 't-rao-5',
      token: 'A-005',
      doctorId: 'dr-rao',
      name: 'Arvind Iyer',
      phone: '9840011206',
      priority: 'NORMAL',
      status: 'in_consult',
      queueAt: baseNow - 42 * MIN,
      calledAt: baseNow - 5 * MIN,
      startedAt: baseNow - 3 * MIN,
      endedAt: null,
      rejoinCount: 0,
    },
    // Dr. Rao — waiting (> 45 min NORMAL aged to URGENT)
    {
      id: 't-rao-6',
      token: 'A-006',
      doctorId: 'dr-rao',
      name: 'Lakshmi Devi',
      phone: '9840011207',
      priority: 'NORMAL',
      status: 'waiting',
      queueAt: baseNow - 48 * MIN,
      calledAt: null,
      startedAt: null,
      endedAt: null,
      rejoinCount: 0,
    },

    // Dr. Khan — currently in consult
    {
      id: 't-khan-1',
      token: 'B-001',
      doctorId: 'dr-khan',
      name: 'Nikhil Rao',
      phone: '9840022104',
      priority: 'NORMAL',
      status: 'in_consult',
      queueAt: baseNow - 26 * MIN,
      calledAt: baseNow - 6 * MIN,
      startedAt: baseNow - 4 * MIN,
      endedAt: null,
      rejoinCount: 0,
    },
    // Dr. Khan — waiting (EMERGENCY + NORMAL)
    {
      id: 't-khan-2',
      token: 'B-002',
      doctorId: 'dr-khan',
      name: 'Grace Thomas',
      phone: '9840022105',
      priority: 'EMERGENCY',
      status: 'waiting',
      queueAt: baseNow - 6 * MIN,
      calledAt: null,
      startedAt: null,
      endedAt: null,
      rejoinCount: 0,
    },
    {
      id: 't-khan-3',
      token: 'B-003',
      doctorId: 'dr-khan',
      name: 'Deepak Gupta',
      phone: '9840022106',
      priority: 'NORMAL',
      status: 'waiting',
      queueAt: baseNow - 20 * MIN,
      calledAt: null,
      startedAt: null,
      endedAt: null,
      rejoinCount: 0,
    },
    {
      id: 't-khan-4',
      token: 'B-004',
      doctorId: 'dr-khan',
      name: 'Kavita Singh',
      phone: '9840022107',
      priority: 'NORMAL',
      status: 'waiting',
      queueAt: baseNow - 9 * MIN,
      calledAt: null,
      startedAt: null,
      endedAt: null,
      rejoinCount: 0,
    },
  ];

  return {
    doctors,
    tickets,
    counters: {
      'dr-rao': 6,
      'dr-khan': 4,
    },
    lastEvent: null,
  };
}

export function getState(): StoreState {
  return stateCache;
}

/**
 * Subscribes to live Firestore ticket updates via onSnapshot (zero polling).
 * Pass doctorId to listen to a single doctor's queue, or omit to listen across
 * all seeded doctors (each query remains filtered by doctorId and bounded).
 */
export function subscribe(listener: Listener, doctorId?: string): () => void {
  const doctorIds = doctorId ? [doctorId] : SEED_DOCTORS.map((d) => d.id);
  const entry: SubscriberEntry = { listener, doctorIds };
  subscribers.add(entry);

  for (const id of doctorIds) {
    doctorRefCounts.set(id, (doctorRefCounts.get(id) ?? 0) + 1);
  }

  bootAuthAndListeners();

  return () => {
    subscribers.delete(entry);
    for (const id of doctorIds) {
      const nextCount = (doctorRefCounts.get(id) ?? 1) - 1;
      if (nextCount <= 0) {
        doctorRefCounts.delete(id);
        const unsub = doctorUnsubs.get(id);
        if (unsub) {
          unsub();
          doctorUnsubs.delete(id);
        }
      } else {
        doctorRefCounts.set(id, nextCount);
      }
    }
    if (subscribers.size === 0 && lastEventUnsub) {
      lastEventUnsub();
      lastEventUnsub = null;
    }
  };
}

export function savePatientToken(token: string): void {
  try {
    window.localStorage.setItem(PATIENT_TOKEN_KEY, token.toUpperCase());
  } catch {
    // Ignore storage errors
  }
}

export function getPatientToken(): string | null {
  try {
    return window.localStorage.getItem(PATIENT_TOKEN_KEY);
  } catch {
    return null;
  }
}

function validatePriority(priority: string): priority is Priority {
  return priority === 'EMERGENCY' || priority === 'URGENT' || priority === 'NORMAL';
}

function priorityLabel(priority: Priority): string {
  if (priority === 'EMERGENCY') return 'Emergency';
  if (priority === 'URGENT') return 'Urgent';
  return 'Normal';
}

function persistActionUpdate(
  previousState: StoreState,
  ticketId: string,
  fields: Record<string, string | number | null>,
  event: QueueEvent
): void {
  void (async () => {
    const user = await ensureAnonymousAuth();
    if (!user) return;
    const ticketPath = `${TICKETS_COLLECTION}/${ticketId}`;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, TICKETS_COLLECTION, ticketId), fields);
      batch.set(doc(db, META_COLLECTION, LAST_EVENT_DOC_ID), event);
      await batch.commit();
    } catch (error) {
      syncTicketMapForLocalWrite(previousState.tickets);
      emit(previousState);
      handleFirestoreError(error, OperationType.UPDATE, ticketPath);
    }
  })();
}

export function addTicket(input: AddTicketInput): Ticket {
  const current = stateCache;
  const doctor = current.doctors.find((d) => d.id === input.doctorId);
  if (!doctor) {
    throw new Error('Selected doctor was not found.');
  }

  const name = input.name.trim().slice(0, 120);
  if (!name) {
    throw new Error('Please enter the patient name.');
  }

  const phone = input.phone.trim().slice(0, 30);
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7) {
    throw new Error('Please enter a valid phone number (at least 7 digits).');
  }

  const priority: Priority = input.priority ?? 'NORMAL';
  if (!validatePriority(priority)) {
    throw new Error('Invalid priority level selected.');
  }

  const now = Math.floor(Date.now());
  const nextCounterEstimate = (current.counters[doctor.id] ?? 0) + 1;
  const optimisticToken = formatToken(doctor.code, nextCounterEstimate);
  const ticketId = makeId('t');

  const optimisticTicket: Ticket = {
    id: ticketId,
    token: optimisticToken,
    doctorId: doctor.id,
    name,
    phone,
    priority,
    status: 'waiting',
    queueAt: now,
    calledAt: null,
    startedAt: null,
    endedAt: null,
    rejoinCount: 0,
  };

  const reason =
    priority === 'EMERGENCY'
      ? 'An emergency patient joined the queue.'
      : priority === 'URGENT'
        ? 'An urgent patient joined the queue.'
        : 'A new patient joined the queue.';

  const event = makeEvent(
    {
      doctorId: doctor.id,
      ticketId: optimisticTicket.id,
      type: 'ticket_added',
      reason,
    },
    now
  );

  // Optimistic local update for immediate UI feedback
  const previousState = current;
  const nextTickets = [...current.tickets, optimisticTicket];
  syncTicketMapForLocalWrite(nextTickets);
  emit({
    ...current,
    tickets: nextTickets,
    counters: {
      ...current.counters,
      [doctor.id]: nextCounterEstimate,
    },
    lastEvent: event,
  });

  // Authoritative Firestore transaction incrementing counters/{doctorId}
  void (async () => {
    const user = await ensureAnonymousAuth();
    if (!user) return;
    const counterRef = doc(db, COUNTERS_COLLECTION, doctor.id);
    const ticketRef = doc(db, TICKETS_COLLECTION, ticketId);
    const eventRef = doc(db, META_COLLECTION, LAST_EVENT_DOC_ID);

    try {
      const committedTicket = await runTransaction(db, async (tx) => {
        const counterSnap = await tx.get(counterRef);
        const currentCounter = counterSnap.exists()
          ? Number(counterSnap.data().value ?? 0)
          : 0;
        const authoritativeSeq = currentCounter + 1;
        const authoritativeToken = formatToken(doctor.code, authoritativeSeq);

        const persisted: Ticket = {
          ...optimisticTicket,
          token: authoritativeToken,
        };

        tx.set(counterRef, {
          doctorId: doctor.id,
          value: authoritativeSeq,
        });
        tx.set(ticketRef, persisted);
        tx.set(eventRef, event);
        return persisted;
      });

      // Keep local pointer in sync if concurrent check-in shifted the token number
      if (
        committedTicket.token !== optimisticToken &&
        getPatientToken() === optimisticToken.toUpperCase()
      ) {
        savePatientToken(committedTicket.token);
      }

      const updatedTickets = stateCache.tickets.map((t) =>
        t.id === committedTicket.id ? committedTicket : t
      );
      syncTicketMapForLocalWrite(updatedTickets);
      emit({
        ...stateCache,
        tickets: updatedTickets,
        counters: deriveCounters(updatedTickets),
      });
    } catch (error) {
      syncTicketMapForLocalWrite(previousState.tickets);
      emit(previousState);
      handleFirestoreError(error, OperationType.WRITE, `${TICKETS_COLLECTION}/${ticketId}`);
    }
  })();

  return optimisticTicket;
}

export function setPriority(ticketId: string, priority: Priority): Ticket {
  const current = stateCache;
  const ticket = current.tickets.find((t) => t.id === ticketId);
  if (!ticket) {
    throw new Error('Ticket not found.');
  }
  if (ticket.status !== 'waiting') {
    throw new Error('Priority can only be changed while a patient is waiting.');
  }
  if (!validatePriority(priority)) {
    throw new Error('Invalid priority level selected.');
  }
  if (ticket.priority === priority) {
    return ticket;
  }

  const now = Math.floor(Date.now());
  const updated: Ticket = { ...ticket, priority };
  const event = makeEvent(
    {
      doctorId: ticket.doctorId,
      ticketId: ticket.id,
      type: 'priority_changed',
      reason: `A waiting ticket changed priority to ${priorityLabel(priority)}.`,
    },
    now
  );

  const previousState = current;
  const nextTickets = current.tickets.map((t) => (t.id === ticketId ? updated : t));
  syncTicketMapForLocalWrite(nextTickets);
  emit({
    ...current,
    tickets: nextTickets,
    lastEvent: event,
  });

  persistActionUpdate(previousState, ticketId, { priority }, event);
  return updated;
}

export function callNext(doctorId: string): Ticket {
  const current = stateCache;
  const doctor = current.doctors.find((d) => d.id === doctorId);
  if (!doctor) {
    throw new Error('Selected doctor was not found.');
  }

  const doctorTickets = current.tickets.filter((t) => t.doctorId === doctorId);
  const alreadyCalled = doctorTickets.find((t) => t.status === 'called');
  if (alreadyCalled) {
    throw new Error(
      `Token ${alreadyCalled.token} is already called. Start their consultation or mark as no-show first.`
    );
  }

  const now = Math.floor(Date.now());
  const ordered = orderWaiting(doctorTickets, now);
  if (ordered.length === 0) {
    throw new Error(`No waiting patients in ${doctor.name}'s queue.`);
  }

  const nextTicket = ordered[0];
  const updated: Ticket = {
    ...nextTicket,
    status: 'called',
    calledAt: now,
  };
  const event = makeEvent(
    {
      doctorId,
      ticketId: updated.id,
      type: 'called',
      reason: 'The next patient has been called.',
    },
    now
  );

  const previousState = current;
  const nextTickets = current.tickets.map((t) => (t.id === nextTicket.id ? updated : t));
  syncTicketMapForLocalWrite(nextTickets);
  emit({
    ...current,
    tickets: nextTickets,
    lastEvent: event,
  });

  persistActionUpdate(
    previousState,
    updated.id,
    { status: 'called', calledAt: now },
    event
  );
  return updated;
}

export function startConsult(ticketId: string): Ticket {
  const current = stateCache;
  const ticket = current.tickets.find((t) => t.id === ticketId);
  if (!ticket) {
    throw new Error('Ticket not found.');
  }
  if (ticket.status !== 'called') {
    throw new Error('Only a called patient can start a consultation.');
  }

  const activeConsult = current.tickets.find(
    (t) => t.doctorId === ticket.doctorId && t.status === 'in_consult'
  );
  if (activeConsult) {
    throw new Error(
      `Finish token ${activeConsult.token}'s consultation before starting the next one.`
    );
  }

  const now = Math.floor(Date.now());
  const updated: Ticket = {
    ...ticket,
    status: 'in_consult',
    startedAt: now,
  };
  const event = makeEvent(
    {
      doctorId: ticket.doctorId,
      ticketId: updated.id,
      type: 'consult_started',
      reason: 'A consultation has started.',
    },
    now
  );

  const previousState = current;
  const nextTickets = current.tickets.map((t) => (t.id === ticketId ? updated : t));
  syncTicketMapForLocalWrite(nextTickets);
  emit({
    ...current,
    tickets: nextTickets,
    lastEvent: event,
  });

  persistActionUpdate(
    previousState,
    ticketId,
    { status: 'in_consult', startedAt: now },
    event
  );
  return updated;
}

export function finishConsult(ticketId: string): Ticket {
  const current = stateCache;
  const ticket = current.tickets.find((t) => t.id === ticketId);
  if (!ticket) {
    throw new Error('Ticket not found.');
  }
  if (ticket.status !== 'in_consult') {
    throw new Error('Only an in-consultation patient can be marked finished.');
  }

  const now = Math.floor(Date.now());
  const updated: Ticket = {
    ...ticket,
    status: 'done',
    endedAt: now,
  };
  const event = makeEvent(
    {
      doctorId: ticket.doctorId,
      ticketId: updated.id,
      type: 'consult_finished',
      reason: 'A consultation just finished.',
    },
    now
  );

  const previousState = current;
  const nextTickets = current.tickets.map((t) => (t.id === ticketId ? updated : t));
  syncTicketMapForLocalWrite(nextTickets);
  emit({
    ...current,
    tickets: nextTickets,
    lastEvent: event,
  });

  persistActionUpdate(
    previousState,
    ticketId,
    { status: 'done', endedAt: now },
    event
  );
  return updated;
}

export function markNoShow(ticketId: string): Ticket {
  const current = stateCache;
  const ticket = current.tickets.find((t) => t.id === ticketId);
  if (!ticket) {
    throw new Error('Ticket not found.');
  }
  if (ticket.status !== 'called') {
    throw new Error('Only a called patient can be marked as no-show.');
  }

  const now = Math.floor(Date.now());
  const updated: Ticket = {
    ...ticket,
    status: 'no_show',
    endedAt: now,
  };
  const event = makeEvent(
    {
      doctorId: ticket.doctorId,
      ticketId: updated.id,
      type: 'no_show',
      reason: 'A called patient was marked as no-show.',
    },
    now
  );

  const previousState = current;
  const nextTickets = current.tickets.map((t) => (t.id === ticketId ? updated : t));
  syncTicketMapForLocalWrite(nextTickets);
  emit({
    ...current,
    tickets: nextTickets,
    lastEvent: event,
  });

  persistActionUpdate(
    previousState,
    ticketId,
    { status: 'no_show', endedAt: now },
    event
  );
  return updated;
}

export function rejoin(ticketId: string): Ticket {
  const current = stateCache;
  const ticket = current.tickets.find((t) => t.id === ticketId);
  if (!ticket) {
    throw new Error('Ticket not found.');
  }
  if (ticket.status !== 'no_show') {
    throw new Error('Only a no-show ticket can rejoin the queue.');
  }
  if (ticket.rejoinCount >= 1) {
    throw new Error('This ticket has already rejoined once and cannot rejoin again.');
  }

  const now = Math.floor(Date.now());
  if (ticket.endedAt === null || now - ticket.endedAt > REJOIN_WINDOW_MS) {
    throw new Error('The 30-minute rejoin window has expired.');
  }

  const updated: Ticket = {
    ...ticket,
    status: 'waiting',
    queueAt: now,
    calledAt: null,
    startedAt: null,
    endedAt: null,
    rejoinCount: ticket.rejoinCount + 1,
  };
  const event = makeEvent(
    {
      doctorId: ticket.doctorId,
      ticketId: updated.id,
      type: 'rejoined',
      reason: 'A patient rejoined the queue.',
    },
    now
  );

  const previousState = current;
  const nextTickets = current.tickets.map((t) => (t.id === ticketId ? updated : t));
  syncTicketMapForLocalWrite(nextTickets);
  emit({
    ...current,
    tickets: nextTickets,
    lastEvent: event,
  });

  persistActionUpdate(
    previousState,
    ticketId,
    {
      status: 'waiting',
      queueAt: now,
      calledAt: null,
      startedAt: null,
      endedAt: null,
      rejoinCount: updated.rejoinCount,
    },
    event
  );
  return updated;
}

/**
 * Automatically marks called tickets as no-show once they pass the 5-minute grace period.
 * Returns the number of tickets transitioned.
 */
export function processAutoNoShows(now = Date.now()): number {
  if (!auth.currentUser) {
    return 0;
  }
  const current = stateCache;
  const baseNow = Math.floor(now);
  const expired = current.tickets.filter(
    (t) =>
      t.status === 'called' &&
      t.calledAt !== null &&
      baseNow - t.calledAt >= GRACE_PERIOD_MS &&
      !inFlightAutoNoShowIds.has(t.id)
  );
  if (expired.length === 0) {
    return 0;
  }

  const expiredIds = new Set(expired.map((t) => t.id));
  expired.forEach((t) => inFlightAutoNoShowIds.add(t.id));

  const firstExpired = expired[0];
  const event = makeEvent(
    {
      doctorId: firstExpired.doctorId,
      ticketId: firstExpired.id,
      type: 'auto_no_show',
      reason: 'A called patient missed the 5-minute grace window.',
    },
    baseNow
  );

  const previousState = current;
  const nextTickets = current.tickets.map((t) =>
    expiredIds.has(t.id)
      ? {
          ...t,
          status: 'no_show' as const,
          endedAt:
            t.calledAt !== null
              ? Math.floor(t.calledAt + GRACE_PERIOD_MS)
              : baseNow,
        }
      : t
  );
  syncTicketMapForLocalWrite(nextTickets);
  emit({
    ...current,
    tickets: nextTickets,
    lastEvent: event,
  });

  void (async () => {
    try {
      const batch = writeBatch(db);
      for (const t of expired) {
        const endedAt =
          t.calledAt !== null
            ? Math.floor(t.calledAt + GRACE_PERIOD_MS)
            : baseNow;
        batch.update(doc(db, TICKETS_COLLECTION, t.id), {
          status: 'no_show',
          endedAt,
        });
      }
      batch.set(doc(db, META_COLLECTION, LAST_EVENT_DOC_ID), event);
      await batch.commit();
    } catch (error) {
      expired.forEach((t) => inFlightAutoNoShowIds.delete(t.id));
      syncTicketMapForLocalWrite(previousState.tickets);
      emit(previousState);
      handleFirestoreError(error, OperationType.UPDATE, TICKETS_COLLECTION);
    }
  })();

  return expired.length;
}

/**
 * Explicit user-triggered demo reset. Never called automatically on mount.
 * Deletes current tickets (bounded per doctor), resets per-doctor counters,
 * and writes 10 fresh seed tickets atomically.
 */
export function resetDemoData(): StoreState {
  const now = Math.floor(Date.now());
  const next = createSeedState(now);
  const event = makeEvent(
    {
      doctorId: null,
      ticketId: null,
      type: 'reset',
      reason: 'Queue data was reset.',
    },
    now
  );
  next.lastEvent = event;

  inFlightAutoNoShowIds.clear();
  syncTicketMapForLocalWrite(next.tickets);
  emit(next);

  void (async () => {
    const user = await ensureAnonymousAuth();
    if (!user) return;
    try {
      const batch = writeBatch(db);

      // Delete existing tickets per doctor (bounded query)
      const seedIds = new Set(next.tickets.map((t) => t.id));
      for (const doctor of SEED_DOCTORS) {
        const snap = await getDocs(
          query(
            collection(db, TICKETS_COLLECTION),
            where('doctorId', '==', doctor.id),
            limit(200)
          )
        );
        for (const existingDoc of snap.docs) {
          if (!seedIds.has(existingDoc.id)) {
            batch.delete(existingDoc.ref);
          }
        }
      }

      // Write fresh counters
      for (const doctor of SEED_DOCTORS) {
        batch.set(doc(db, COUNTERS_COLLECTION, doctor.id), {
          doctorId: doctor.id,
          value: next.counters[doctor.id] ?? 0,
        });
      }

      // Write 10 seed tickets (replace existing seed doc IDs cleanly via delete+set)
      for (const t of next.tickets) {
        batch.delete(doc(db, TICKETS_COLLECTION, t.id));
      }
      await batch.commit();

      const seedBatch = writeBatch(db);
      for (const t of next.tickets) {
        seedBatch.set(doc(db, TICKETS_COLLECTION, t.id), t);
      }
      seedBatch.set(doc(db, META_COLLECTION, LAST_EVENT_DOC_ID), event);
      await seedBatch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, TICKETS_COLLECTION);
    }
  })();

  return next;
}
