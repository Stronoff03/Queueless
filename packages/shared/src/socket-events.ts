import type { QueueEntryStatus, QueuePriority } from './schemas/queue.js';

export interface QueueSnapshotEntry {
  id: string;
  ticketCode: string;
  customerId: string | null;
  customerName: string;
  priority: QueuePriority;
  status: QueueEntryStatus;
  position: number;
  counterId: string | null;
  counterName: string | null;
  estimatedWaitSeconds: number;
  itemSummary: string | null;
  totalPrice: number;
  arrivalConfirmedAt: string | null;
  joinedAt: string;
  calledAt: string | null;
  startedAt: string | null;
}

export interface QueueSnapshotPayload {
  businessId: string;
  businessSlug: string;
  businessName: string;
  isOpen: boolean;
  isPaused: boolean;
  waitingCount: number;
  servingCount: number;
  avgServiceSeconds: number;
  entries: QueueSnapshotEntry[];
  updatedAt: string;
}

export interface QueueCalledPayload {
  businessId: string;
  businessName: string;
  entryId: string;
  ticketCode: string;
  counterName: string | null;
  calledAt: string;
}

export interface ChatMessagePayload {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  message: string;
  createdAt: string;
}

export interface NotificationPayload {
  id: string;
  title: string;
  body: string;
  type: string;
  entityType: string | null;
  entityId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface ClientToServerEvents {
  'join:business': (businessId: string, ack?: (res: { ok: boolean; error?: string }) => void) => void;
  'leave:business': (businessId: string) => void;
  'join:kiosk': (businessId: string, ack?: (res: { ok: boolean; error?: string }) => void) => void;
  'join:chat': (conversationId: string, ack?: (res: { ok: boolean; error?: string }) => void) => void;
  'leave:chat': (conversationId: string) => void;
  'join:admin': (ack?: (res: { ok: boolean; error?: string }) => void) => void;
}

export interface ServerToClientEvents {
  'queue:snapshot': (payload: QueueSnapshotPayload) => void;
  'queue:called': (payload: QueueCalledPayload) => void;
  'kiosk:settings': (payload: { businessId: string; kioskEnabled: boolean; kioskCheckinEnabled: boolean }) => void;
  'appointment:update': (payload: { businessId: string; appointmentId: string; status: string }) => void;
  'chat:message': (payload: ChatMessagePayload) => void;
  'notification:new': (payload: NotificationPayload) => void;
  'ticket:update': (payload: { ticketId: string; status: string; updatedAt: string }) => void;
  'admin:business_update': (payload: { businessId: string; approvalStatus: string }) => void;
}
