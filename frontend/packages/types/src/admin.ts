/**
 * Admin dashboard types
 */

export interface PlatformMetrics {
  totalRevenueMinor: number;
  currency: string;
  totalTransactions: number;
  activeMerchants: number;
  totalMerchants: number;
  totalPayoutsMinor: number;
  totalDisputes: number;
  successRate: number;
  averageTransactionValue?: number;
  platformFeesMinor?: number;
  chartData?: ChartDataPoint[];
}

export interface ChartDataPoint {
  date: string;
  value: number;
  label?: string;
}

export interface SystemHealth {
  services: ServiceStatus[];
  kafka?: KafkaStatus;
  database?: DatabaseStatus;
  outbox?: OutboxStatus;
  overallStatus: 'HEALTHY' | 'DEGRADED' | 'DOWN';
}

export interface ServiceStatus {
  name: string;
  status: 'UP' | 'DOWN' | 'UNKNOWN';
  url: string;
  responseTime?: number;
  lastChecked: string;
  version?: string;
}

export interface KafkaStatus {
  status: 'CONNECTED' | 'DISCONNECTED';
  brokers: number;
  topics: KafkaTopic[];
}

export interface KafkaTopic {
  name: string;
  partitions: number;
  messages: number;
}

export interface DatabaseStatus {
  status: 'CONNECTED' | 'DISCONNECTED';
  connections: number;
  maxConnections: number;
  responseTime?: number;
}

export interface OutboxStatus {
  pendingEvents: number;
  oldestPendingAge?: number;
  publishRate: number;
  failureRate: number;
}

export interface MerchantListItem {
  id: string;
  name: string;
  country: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'INACTIVE';
  entityId?: string;
  settlementCurrency?: string;
  /** Captured volume in minor units of the settlement currency. */
  totalRevenue: number;
  transactionCount: number;
  createdAt: string;
}

/** A network settlement batch: what the card network paid out for one currency and day. */
export interface SettlementBatch {
  batchId: string;
  entityId: string;
  currency: string;
  settledOn: string;
  grossMinor: number;
  feesMinor: number;
  netMinor: number;
  lineCount: number;
  ledgerTxnId?: string | null;
  createdAt: string;
}

export interface SettlementResult {
  batchId: string;
  entityId: string;
  currency: string;
  date: string;
  lines: number;
  grossMinor: number;
  feesMinor: number;
  netMinor: number;
  ledgerTransactionId?: string | null;
}
