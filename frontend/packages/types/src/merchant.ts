/**
 * Merchant & Wallet Types
 * Matches backend Account domain models
 */

export interface Merchant {
  id: string;
  entityId: string;
  name: string;
  email?: string;
  businessType?: string;
  country: string;
  /** Settlement currency (backend: settlementCurrency). */
  currency: string;
  settlementCurrency?: string;
  reservePercentBp?: number;
  reserveDays?: number;
  ledgerAccount?: string;
  status: MerchantStatus;
  createdAt?: string;
  updatedAt?: string;
}

export enum MerchantStatus {
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  CLOSED = 'CLOSED',
}

export interface MerchantBalance {
  merchantId: string;
  currency: string;
  availableMinor: number;
  pendingMinor: number;
  reserveMinor: number;
}
