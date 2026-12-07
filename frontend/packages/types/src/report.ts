/**
 * Report types
 */

export type ReportType = 'TRANSACTIONS' | 'REVENUE' | 'TAX' | 'DISPUTES';
export type ReportFormat = 'CSV';
export type ReportStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface Report {
  id: string;
  type: ReportType;
  format: ReportFormat;
  status: ReportStatus;
  merchantId?: string | null;
  startDate: string;
  endDate: string;
  rowCount?: number;
  errorMessage?: string;
  createdAt: string;
  completedAt?: string;
}

export interface GenerateReportRequest {
  type: ReportType;
  format?: ReportFormat;
  startDate: string;
  endDate: string;
  /** Administrators only: limit a platform report to one merchant. */
  merchantId?: string;
}
