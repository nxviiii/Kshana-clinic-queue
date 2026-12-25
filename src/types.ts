export type Priority = 'EMERGENCY' | 'URGENT' | 'NORMAL';

export type TicketStatus =
  | 'waiting'
  | 'called'
  | 'in_consult'
  | 'done'
  | 'no_show'
  | 'cancelled';

export interface Doctor {
  id: string;
  name: string;
  code: string;
}

export interface Ticket {
  id: string;
  token: string;
  doctorId: string;
  name: string;
  phone: string;
  priority: Priority;
  status: TicketStatus;
  queueAt: number;
  calledAt: number | null;
  startedAt: number | null;
  endedAt: number | null;
  rejoinCount: number;
}

export type QueueEventType =
  | 'ticket_added'
  | 'priority_changed'
  | 'called'
  | 'consult_started'
  | 'consult_finished'
  | 'no_show'
  | 'auto_no_show'
  | 'rejoined'
  | 'reset';

export interface QueueEvent {
  id: string;
  doctorId: string | null;
  ticketId: string | null;
  type: QueueEventType;
  reason: string;
  at: number;
}

export interface StoreState {
  doctors: Doctor[];
  tickets: Ticket[];
  counters: Record<string, number>;
  lastEvent: QueueEvent | null;
}

export interface EtaEntry {
  position: number;
  minMinutes: number;
  maxMinutes: number;
  expectedMinutes: number;
  effectivePriority: Priority;
  agedToUrgent: boolean;
  aheadIds?: string[];
  lastDeltaMinutes?: number | null;
  lastReason?: string | null;
}

export interface AddTicketInput {
  doctorId: string;
  name: string;
  phone: string;
  priority?: Priority;
}
