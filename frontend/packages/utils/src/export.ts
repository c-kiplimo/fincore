/**
 * Export utilities for CSV, Excel, and PDF
 */

export interface ExportColumn {
  key: string;
  header: string;
  formatter?: (value: any) => string;
}

export interface ExportOptions {
  filename: string;
  columns: ExportColumn[];
  data: any[];
}

/**
 * Convert data to CSV format and trigger download
 */
export function exportToCSV(options: ExportOptions): void {
  const { filename, columns, data } = options;

  // Create CSV header
  const headers = columns.map((col) => col.header).join(',');

  // Create CSV rows
  const rows = data.map((row) => {
    return columns
      .map((col) => {
        const value = row[col.key];
        const formatted = col.formatter ? col.formatter(value) : String(value ?? '');
        // Escape double quotes and wrap in quotes if contains comma, quote, or newline
        const escaped = formatted.replace(/"/g, '""');
        return /[",\n]/.test(escaped) ? `"${escaped}"` : escaped;
      })
      .join(',');
  });

  // Combine header and rows
  const csv = [headers, ...rows].join('\n');

  // Create blob and download
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `${filename}.csv`);
}

/**
 * Convert data to Excel format and trigger download
 * This uses a simple XLSX structure that Excel can read
 */
export function exportToExcel(options: ExportOptions): void {
  const { filename, columns, data } = options;

  // For a full Excel export, you would use a library like xlsx
  // For now, we'll export as CSV with .xlsx extension
  // In production, install 'xlsx' package and use it properly

  // Simple XML-based Excel format (SpreadsheetML)
  const header = columns.map((col) => col.header);
  const rows = data.map((row) =>
    columns.map((col) => {
      const value = row[col.key];
      return col.formatter ? col.formatter(value) : String(value ?? '');
    })
  );

  const xmlContent = `<?xml version="1.0"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
          xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="Sheet1">
    <Table>
      <Row>
        ${header.map((h) => `<Cell><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`).join('')}
      </Row>
      ${rows
        .map(
          (row) => `
        <Row>
          ${row.map((cell) => `<Cell><Data ss:Type="String">${escapeXml(cell)}</Data></Cell>`).join('')}
        </Row>`
        )
        .join('')}
    </Table>
  </Worksheet>
</Workbook>`;

  const blob = new Blob([xmlContent], {
    type: 'application/vnd.ms-excel',
  });
  downloadBlob(blob, `${filename}.xls`);
}

/**
 * Convert data to PDF format and trigger download
 * This is a simple implementation. For production, use jsPDF with autoTable
 */
export function exportToPDF(options: ExportOptions): void {
  const { filename, columns, data } = options;

  // For a real PDF export, you would use jsPDF
  // For now, we'll create a simple HTML that can be printed to PDF

  const header = columns.map((col) => col.header);
  const rows = data.map((row) =>
    columns.map((col) => {
      const value = row[col.key];
      return col.formatter ? col.formatter(value) : String(value ?? '');
    })
  );

  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${filename}</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      margin: 20px;
    }
    h1 {
      font-size: 18px;
      margin-bottom: 20px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
    }
    th, td {
      border: 1px solid #ddd;
      padding: 8px;
      text-align: left;
    }
    th {
      background-color: #f5f5f5;
      font-weight: bold;
    }
    tr:nth-child(even) {
      background-color: #f9f9f9;
    }
    @media print {
      body { margin: 0; }
      @page { margin: 1cm; }
    }
  </style>
</head>
<body>
  <h1>${filename}</h1>
  <p>Generated: ${new Date().toLocaleString()}</p>
  <table>
    <thead>
      <tr>
        ${header.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}
      </tr>
    </thead>
    <tbody>
      ${rows
        .map(
          (row) => `
        <tr>
          ${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}
        </tr>`
        )
        .join('')}
    </tbody>
  </table>
</body>
</html>`;

  // Open in new window for printing
  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();
    // Trigger print dialog
    setTimeout(() => {
      printWindow.print();
    }, 250);
  }
}

/**
 * Helper function to trigger download of a blob
 */
function downloadBlob(blob: Blob, filename: string): void {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}

/**
 * Escape XML special characters
 */
function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Escape HTML special characters
 */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Format currency for export
 */
export function formatCurrencyForExport(amountMinor: number, currency: string): string {
  const amount = amountMinor / 100;
  return `${amount.toFixed(2)} ${currency}`;
}

/**
 * Format date for export
 */
export function formatDateForExport(dateString: string): string {
  return new Date(dateString).toLocaleString();
}

/**
 * Format status for export
 */
export function formatStatusForExport(status: string): string {
  return status.replace(/_/g, ' ');
}
