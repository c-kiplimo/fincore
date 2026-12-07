/**
 * Badge variant types matching the UI component
 */
export type BadgeVariant = 'default' | 'success' | 'warning' | 'error' | 'info';

/**
 * Payment status to badge variant mapping
 */
export function getPaymentStatusVariant(status: string): BadgeVariant {
  const statusMap: Record<string, BadgeVariant> = {
    PENDING: 'warning',
    AUTHORIZED: 'info',
    CAPTURED: 'success',
    SUCCEEDED: 'success',
    FAILED: 'error',
    CANCELED: 'default',
    CANCELLED: 'default',
    REFUNDED: 'warning',
    PARTIALLY_REFUNDED: 'warning',
  };

  return statusMap[status.toUpperCase()] || 'default';
}

/**
 * Payout status to badge variant mapping
 */
export function getPayoutStatusVariant(status: string): BadgeVariant {
  const statusMap: Record<string, BadgeVariant> = {
    PENDING: 'warning',
    PROCESSING: 'info',
    COMPLETED: 'success',
    SUCCEEDED: 'success',
    FAILED: 'error',
    CANCELED: 'default',
    CANCELLED: 'default',
  };

  return statusMap[status.toUpperCase()] || 'default';
}

/**
 * Dispute status to badge variant mapping
 */
export function getDisputeStatusVariant(status: string): BadgeVariant {
  const statusMap: Record<string, BadgeVariant> = {
    OPEN: 'warning',
    PENDING: 'warning',
    WON: 'success',
    LOST: 'error',
    RESOLVED: 'success',
    CLOSED: 'default',
  };

  return statusMap[status.toUpperCase()] || 'default';
}

/**
 * Generic status to badge variant mapping
 * Use this for any status field
 */
export function getStatusVariant(status: string): BadgeVariant {
  const statusUpper = status.toUpperCase();

  // Success states
  if (['ACTIVE', 'COMPLETED', 'SUCCEEDED', 'SUCCESS', 'APPROVED', 'VERIFIED', 'CONFIRMED'].includes(statusUpper)) {
    return 'success';
  }

  // Warning states
  if (['PENDING', 'PROCESSING', 'WAITING', 'IN_PROGRESS', 'PARTIAL'].includes(statusUpper)) {
    return 'warning';
  }

  // Error states
  if (['FAILED', 'ERROR', 'REJECTED', 'DECLINED', 'EXPIRED', 'INVALID'].includes(statusUpper)) {
    return 'error';
  }

  // Info states
  if (['AUTHORIZED', 'RESERVED', 'HELD', 'SCHEDULED'].includes(statusUpper)) {
    return 'info';
  }

  // Default for inactive/canceled states
  return 'default';
}
