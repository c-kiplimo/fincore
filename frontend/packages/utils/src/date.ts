import { format, formatDistanceToNow, parseISO, isValid } from 'date-fns';

/**
 * Format date to short format (e.g., "Jan 15, 2024")
 */
export function formatDate(date: string | Date): string {
  const dateObj = typeof date === 'string' ? parseISO(date) : date;
  if (!isValid(dateObj)) return 'Invalid date';
  return format(dateObj, 'MMM d, yyyy');
}

/**
 * Format date and time (e.g., "Jan 15, 2024 3:45 PM")
 */
export function formatDateTime(date: string | Date): string {
  const dateObj = typeof date === 'string' ? parseISO(date) : date;
  if (!isValid(dateObj)) return 'Invalid date';
  return format(dateObj, 'MMM d, yyyy h:mm a');
}

/**
 * Format relative time (e.g., "2 hours ago", "3 days ago")
 */
export function formatRelative(date: string | Date): string {
  const dateObj = typeof date === 'string' ? parseISO(date) : date;
  if (!isValid(dateObj)) return 'Invalid date';
  return formatDistanceToNow(dateObj, { addSuffix: true });
}

/**
 * Alias for formatRelative - Format relative time (e.g., "2 hours ago", "3 days ago")
 */
export function formatRelativeDate(date: string | Date): string {
  return formatRelative(date);
}

/**
 * Format time only (e.g., "3:45 PM")
 */
export function formatTime(date: string | Date): string {
  const dateObj = typeof date === 'string' ? parseISO(date) : date;
  if (!isValid(dateObj)) return 'Invalid time';
  return format(dateObj, 'h:mm a');
}

/**
 * Format date for input fields (YYYY-MM-DD)
 */
export function formatDateInput(date: string | Date): string {
  const dateObj = typeof date === 'string' ? parseISO(date) : date;
  if (!isValid(dateObj)) return '';
  return format(dateObj, 'yyyy-MM-dd');
}
