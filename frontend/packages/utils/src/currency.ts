/**
 * Format currency from minor units (cents) to display format
 * @param amountMinor - Amount in minor units (e.g., 100000 = 1,000.00)
 * @param currency - Currency code (e.g., "USD", "KES", "EUR")
 * @returns Formatted currency string (e.g., "$1,000.00", "KES 1,000.00")
 */
export function formatCurrency(amountMinor: number, currency?: string): string {
  const amount = amountMinor / 100;
  if (!currency) {
    return formatAmount(amountMinor);
  }

  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch (error) {
    // Fallback for unsupported currencies
    return `${currency} ${amount.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
  }
}

/**
 * Format amount without currency symbol
 * @param amountMinor - Amount in minor units
 * @returns Formatted number string (e.g., "1,000.00")
 */
export function formatAmount(amountMinor: number): string {
  const amount = amountMinor / 100;
  return amount.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * Parse currency string to minor units
 * @param value - Currency string (e.g., "1,000.00" or "1000")
 * @returns Amount in minor units
 */
export function parseCurrency(value: string): number {
  const cleaned = value.replace(/[,\s]/g, '');
  const amount = parseFloat(cleaned);
  return Math.round(amount * 100);
}
