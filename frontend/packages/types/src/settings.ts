/**
 * Settings and configuration types
 */

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'MERCHANT' | 'CUSTOMER';
  tenantId: string;
  merchantId?: string;
  individualId?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface UpdateProfileRequest {
  name?: string;
  email?: string;
  phone?: string;
  timezone?: string;
  notifications?: NotificationPreferences;
}

export interface NotificationPreferences {
  emailNotifications: boolean;
  smsNotifications: boolean;
  pushNotifications: boolean;
  transactionAlerts: boolean;
  payoutAlerts: boolean;
  disputeAlerts: boolean;
}

export interface ApiKey {
  id: string;
  name: string;
  keyPrefix: string;
  status: 'ACTIVE' | 'REVOKED';
  lastUsedAt?: string;
  revokedAt?: string;
  expiresAt?: string;
  createdAt: string;
}

export interface CreateApiKeyRequest {
  name: string;
  expiresInDays?: number;
}

export interface CreateApiKeyResponse {
  apiKey: ApiKey;
  secretKey: string; // Only returned once
}

export interface WebhookConfig {
  id: string;
  url: string;
  events: string[];
  status: 'ACTIVE' | 'INACTIVE';
  secret: string;
  lastDeliveryAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface UpdateWebhookRequest {
  url?: string;
  events?: string[];
  status?: 'ACTIVE' | 'INACTIVE';
}

export type WebhookEventType = 'payment.captured' | 'payment.refunded' | 'dispute.opened' | 'payout.completed' | 'payout.failed';

export const WEBHOOK_EVENT_TYPES: { id: WebhookEventType; label: string }[] = [
  { id: 'payment.captured', label: 'Payment captured' },
  { id: 'payment.refunded', label: 'Payment refunded' },
  { id: 'dispute.opened', label: 'Dispute opened' },
  { id: 'payout.completed', label: 'Payout completed' },
  { id: 'payout.failed', label: 'Payout failed' },
];

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface WebhookEvent {
  id: string;
  type: string;
  url: string;
  payload: string;
  status: 'PENDING' | 'DELIVERED' | 'FAILED';
  attempts: number;
  responseStatus?: number;
  responseBody?: string;
  deliveredAt?: string;
  failureReason?: string;
  createdAt: string;
}
