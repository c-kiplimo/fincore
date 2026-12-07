/**
 * Dispute types
 */

export type DisputeStatus = 'OPEN' | 'PENDING' | 'WON' | 'LOST' | 'RESOLVED' | 'CLOSED';

/** Mirrors payments-service `Dispute`: a chargeback against a payment intent. */
export interface Dispute {
  id: string;
  /** The disputed payment intent. */
  paymentId: string;
  merchantId?: string;
  amountMinor: number;
  /** Chargeback fee charged to the merchant. */
  feeMinor: number;
  currency?: string;
  reason: string;
  status: DisputeStatus;
  evidenceUrl?: string;
  createdAt: string;
  updatedAt?: string;
  resolvedAt?: string;
}

export interface CreateDisputeRequest {
  paymentIntentId: string;
  reason: string;
}

export interface ResolveDisputeRequest {
  outcome: 'WON' | 'LOST';
  notes?: string;
}

export interface UploadEvidenceRequest {
  disputeId: string;
  file: File;
  description?: string;
}
