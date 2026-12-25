import type { EtaEntry, Priority, QueueEvent, Ticket } from '../types';

export const AGING_THRESHOLD_MS = 45 * 60 * 1000;
export const GRACE_PERIOD_MS = 5 * 60 * 1000;
export const REJOIN_WINDOW_MS = 30 * 60 * 1000;
export const DEFAULT_AVG_MINUTES = 8;
const SIGNIFICANT_ETA_DELTA_MIN = 2;
const RECENT_NOSHOW_REASON_MS = 15 * 60 * 1000;

const PRIORITY_RANK: Record<Priority, number> = {
  EMERGENCY: 0,
  URGENT: 1,
  NORMAL: 2,
};

/**
 * Returns true if a NORMAL waiting ticket has waited longer than 45 minutes
 * and should be treated as URGENT.
 */
export function isAgedToUrgent(ticket: Ticket, now: number): boolean {
  return (
    ticket.status === 'waiting' &&
    ticket.priority === 'NORMAL' &&
    now - ticket.queueAt > AGING_THRESHOLD_MS
  );
}

/**
 * Effective priority used when sorting the waiting queue.
 */
export function effectivePriority(ticket: Ticket, now: number): Priority {
  if (isAgedToUrgent(ticket, now)) {
    return 'URGENT';
  }
  return ticket.priority;
}

/**
 * Sorts waiting tickets by effective priority rank (EMERGENCY > URGENT > NORMAL),
 * then by queueAt ascending (with token tie-breaker for stability).
 * A NORMAL ticket waiting more than 45 min counts as URGENT.
 */
export function orderWaiting(tickets: Ticket[], now: number): Ticket[] {
  return tickets
    .filter((t) => t.status === 'waiting')
    .slice()
    .sort((a, b) => {
      const rankDiff =
        PRIORITY_RANK[effectivePriority(a, now)] -
        PRIORITY_RANK[effectivePriority(b, now)];
      if (rankDiff !== 0) return rankDiff;
      const timeDiff = a.queueAt - b.queueAt;
      if (timeDiff !== 0) return timeDiff;
      return a.token.localeCompare(b.token);
    });
}

/**
 * Returns mean of the last 5 durations (in minutes) if at least 3 exist,
 * otherwise returns the 8-minute default.
 */
export function avgService(durations: number[]): number {
  const valid = durations.filter((d) => Number.isFinite(d) && d > 0);
  if (valid.length < 3) {
    return DEFAULT_AVG_MINUTES;
  }
  const recent = valid.slice(-5);
  const sum = recent.reduce((acc, val) => acc + val, 0);
  return sum / recent.length;
}

/**
 * Extracts completed consultation durations (in minutes), sorted chronologically
 * by endedAt so avgService takes the most recent 5.
 */
export function getCompletedDurations(tickets: Ticket[]): number[] {
  return tickets
    .filter(
      (t): t is Ticket & { startedAt: number; endedAt: number } =>
        t.status === 'done' &&
        t.startedAt !== null &&
        t.endedAt !== null &&
        t.endedAt > t.startedAt
    )
    .sort((a, b) => a.endedAt - b.endedAt)
    .map((t) => (t.endedAt - t.startedAt) / 60000);
}

function formatSignedDelta(delta: number): string {
  return delta > 0 ? `+${delta} min` : `${delta} min`;
}

/**
 * Derives a short, anonymous reason string explaining why a waiting ticket's
 * ETA rose or fell significantly (e.g. "+6 min: an urgent case was added.").
 * Never exposes other patients' names or phone numbers.
 */
function deriveEtaReason(
  ticket: Ticket,
  aheadIds: string[],
  expectedMinutes: number,
  doctorTickets: Ticket[],
  now: number,
  avg: number,
  prevEntry: EtaEntry | undefined,
  lastEvent?: QueueEvent | null
): { delta: number | null; reason: string | null } {
  const byId = new Map(doctorTickets.map((t) => [t.id, t]));
  const roundedAvg = Math.max(1, Math.round(avg));

  // Case 1: We have a previous ETA snapshot to measure a live delta
  if (prevEntry) {
    const rawDelta = expectedMinutes - prevEntry.expectedMinutes;
    const delta = Math.round(rawDelta);

    if (Math.abs(delta) >= SIGNIFICANT_ETA_DELTA_MIN) {
      const prevAheadSet = new Set(prevEntry.aheadIds ?? []);
      const newlyAhead = aheadIds.filter((id) => !prevAheadSet.has(id));
      const droppedFromAhead = (prevEntry.aheadIds ?? []).filter(
        (id) => !aheadIds.includes(id)
      );

      if (delta > 0) {
        const insertedEmergency = newlyAhead.some(
          (id) => byId.get(id)?.priority === 'EMERGENCY'
        );
        if (insertedEmergency) {
          return {
            delta,
            reason: `${formatSignedDelta(delta)}: an emergency case was added ahead.`,
          };
        }

        const insertedUrgent = newlyAhead.some((id) => {
          const t = byId.get(id);
          return t !== undefined && effectivePriority(t, now) === 'URGENT';
        });
        if (insertedUrgent) {
          return {
            delta,
            reason: `${formatSignedDelta(delta)}: an urgent case was added ahead.`,
          };
        }

        const activeConsult = doctorTickets.find(
          (t) => t.status === 'in_consult' && t.startedAt !== null
        );
        if (
          activeConsult &&
          activeConsult.startedAt !== null &&
          (now - activeConsult.startedAt) / 60000 > avg
        ) {
          return {
            delta,
            reason: `${formatSignedDelta(delta)}: the current consult is running over.`,
          };
        }

        if (
          lastEvent &&
          lastEvent.doctorId === ticket.doctorId &&
          lastEvent.ticketId === ticket.id &&
          lastEvent.type === 'rejoined'
        ) {
          return {
            delta,
            reason: `${formatSignedDelta(delta)}: you rejoined at the back of your tier.`,
          };
        }

        if (
          lastEvent &&
          lastEvent.doctorId === ticket.doctorId &&
          lastEvent.type === 'ticket_added'
        ) {
          return {
            delta,
            reason: `${formatSignedDelta(delta)}: a priority case was added ahead.`,
          };
        }

        return {
          delta,
          reason: `${formatSignedDelta(delta)}: queue wait time increased.`,
        };
      }

      // delta < 0
      const noShowAhead = droppedFromAhead.some(
        (id) => byId.get(id)?.status === 'no_show'
      );
      if (
        noShowAhead ||
        (lastEvent &&
          lastEvent.doctorId === ticket.doctorId &&
          (lastEvent.type === 'no_show' || lastEvent.type === 'auto_no_show'))
      ) {
        return {
          delta,
          reason: `${formatSignedDelta(delta)}: a no-show occurred ahead.`,
        };
      }

      if (
        lastEvent &&
        lastEvent.doctorId === ticket.doctorId &&
        lastEvent.ticketId === ticket.id &&
        lastEvent.type === 'priority_changed'
      ) {
        return {
          delta,
          reason: `${formatSignedDelta(delta)}: your priority was raised.`,
        };
      }

      const finishedAhead = droppedFromAhead.some(
        (id) => byId.get(id)?.status === 'done'
      );
      if (finishedAhead) {
        return {
          delta,
          reason: `${formatSignedDelta(delta)}: a consult ahead finished.`,
        };
      }

      return {
        delta,
        reason: `${formatSignedDelta(delta)}: the queue moved ahead.`,
      };
    }

    // Preserve the most recent significant reason across small ticks
    if (prevEntry.lastReason) {
      return {
        delta: prevEntry.lastDeltaMinutes ?? null,
        reason: prevEntry.lastReason,
      };
    }
  }

  // Case 2: First computation (no previous snapshot yet) — detect notable live factors
  const activeConsult = doctorTickets.find(
    (t) => t.status === 'in_consult' && t.startedAt !== null
  );
  if (activeConsult && activeConsult.startedAt !== null) {
    const overrunMin = Math.round((now - activeConsult.startedAt) / 60000 - avg);
    if (overrunMin >= 1) {
      return {
        delta: overrunMin,
        reason: `${formatSignedDelta(overrunMin)}: the current consult is running over.`,
      };
    }
  }

  const insertedEmergencyAhead = aheadIds.some((id) => {
    const ahead = byId.get(id);
    return (
      ahead !== undefined &&
      ahead.status === 'waiting' &&
      ahead.priority === 'EMERGENCY' &&
      ahead.queueAt > ticket.queueAt
    );
  });
  if (insertedEmergencyAhead) {
    return {
      delta: roundedAvg,
      reason: `${formatSignedDelta(roundedAvg)}: an emergency case is ahead.`,
    };
  }

  const insertedUrgentAhead = aheadIds.some((id) => {
    const ahead = byId.get(id);
    return (
      ahead !== undefined &&
      ahead.status === 'waiting' &&
      effectivePriority(ahead, now) === 'URGENT' &&
      ahead.queueAt > ticket.queueAt
    );
  });
  if (insertedUrgentAhead) {
    return {
      delta: roundedAvg,
      reason: `${formatSignedDelta(roundedAvg)}: an urgent case is ahead.`,
    };
  }

  const recentNoShowAhead = doctorTickets.some(
    (t) =>
      t.status === 'no_show' &&
      t.endedAt !== null &&
      now - t.endedAt <= RECENT_NOSHOW_REASON_MS &&
      t.queueAt < ticket.queueAt
  );
  if (recentNoShowAhead) {
    return {
      delta: -roundedAvg,
      reason: `${formatSignedDelta(-roundedAvg)}: a no-show occurred ahead.`,
    };
  }

  return { delta: null, reason: null };
}

/**
 * Computes position, +/-20% ETA range, and latest ETA-change reason for every
 * waiting ticket. Groups by doctorId so each doctor's queue is independent.
 */
export function computeEtas(
  tickets: Ticket[],
  now: number,
  avg: number,
  previousEtas?: Record<string, EtaEntry>,
  lastEvent?: QueueEvent | null
): Record<string, EtaEntry> {
  const result: Record<string, EtaEntry> = {};
  const byDoctor = new Map<string, Ticket[]>();

  for (const ticket of tickets) {
    const group = byDoctor.get(ticket.doctorId);
    if (group) {
      group.push(ticket);
    } else {
      byDoctor.set(ticket.doctorId, [ticket]);
    }
  }

  for (const doctorTickets of byDoctor.values()) {
    let baseMinutes = 0;
    const baseAheadIds: string[] = [];

    // Remaining time of any in_consult ticket: max(2, avg - elapsed)
    for (const t of doctorTickets) {
      if (t.status === 'in_consult' && t.startedAt !== null) {
        const elapsedMin = Math.max(0, (now - t.startedAt) / 60000);
        baseMinutes += Math.max(2, avg - elapsedMin);
        baseAheadIds.push(t.id);
      }
    }

    // Any called ticket adds 1 min plus its remaining 5-min grace time
    for (const t of doctorTickets) {
      if (t.status === 'called' && t.calledAt !== null) {
        const elapsedMin = Math.max(0, (now - t.calledAt) / 60000);
        const remainingGraceMin = Math.max(0, 5 - elapsedMin);
        baseMinutes += 1 + remainingGraceMin;
        baseAheadIds.push(t.id);
      }
    }

    const ordered = orderWaiting(doctorTickets, now);

    ordered.forEach((ticket, index) => {
      const expectedMinutes = baseMinutes + index * avg;
      const minMinutes =
        expectedMinutes > 0 ? Math.max(0, Math.floor(expectedMinutes * 0.8)) : 0;
      const maxMinutes =
        expectedMinutes > 0 ? Math.ceil(expectedMinutes * 1.2) : 1;
      const aheadIds = [
        ...baseAheadIds,
        ...ordered.slice(0, index).map((t) => t.id),
      ];

      const { delta, reason } = deriveEtaReason(
        ticket,
        aheadIds,
        expectedMinutes,
        doctorTickets,
        now,
        avg,
        previousEtas?.[ticket.id],
        lastEvent
      );

      result[ticket.id] = {
        position: index + 1,
        minMinutes,
        maxMinutes,
        expectedMinutes,
        effectivePriority: effectivePriority(ticket, now),
        agedToUrgent: isAgedToUrgent(ticket, now),
        aheadIds,
        lastDeltaMinutes: delta,
        lastReason: reason,
      };
    });
  }

  return result;
}

/**
 * Remaining grace period (ms) for a called ticket.
 */
export function getGraceRemainingMs(ticket: Ticket, now: number): number {
  if (ticket.status !== 'called' || ticket.calledAt === null) return 0;
  return Math.max(0, ticket.calledAt + GRACE_PERIOD_MS - now);
}

/**
 * Remaining rejoin eligibility window (ms) for a no_show ticket.
 */
export function getRejoinRemainingMs(ticket: Ticket, now: number): number {
  if (ticket.status !== 'no_show' || ticket.endedAt === null) return 0;
  return Math.max(0, ticket.endedAt + REJOIN_WINDOW_MS - now);
}

/**
 * True if a no_show ticket can still rejoin once within 30 minutes.
 */
export function canRejoinTicket(ticket: Ticket, now: number): boolean {
  return (
    ticket.status === 'no_show' &&
    ticket.rejoinCount < 1 &&
    getRejoinRemainingMs(ticket, now) > 0
  );
}

export function formatEtaRange(eta: Pick<EtaEntry, 'minMinutes' | 'maxMinutes'>): string {
  return `about ${eta.minMinutes}-${eta.maxMinutes} min`;
}

export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function formatElapsedMinutes(startMs: number | null, now: number): string {
  if (startMs === null) return '0 min';
  const mins = Math.max(0, Math.floor((now - startMs) / 60000));
  return `${mins} min`;
}
