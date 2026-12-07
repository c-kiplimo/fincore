package com.collins.platform.payments.insights;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ReportServiceTest {

    @Test
    void escapesSpreadsheetFormulas() {
        assertThat(ReportService.cell("=HYPERLINK(\"x\")")).isEqualTo("\"'=HYPERLINK(\"\"x\"\")\"");
        assertThat(ReportService.cell("@SUM(A1)")).isEqualTo("'@SUM(A1)");
        assertThat(ReportService.cell("+1")).isEqualTo("'+1");
    }

    @Test
    void keepsNegativeAmountsNumeric() {
        assertThat(ReportService.cell("-12.50")).isEqualTo("-12.50");
    }

    @Test
    void quotesCommasAndQuotes() {
        assertThat(ReportService.cell("a,b")).isEqualTo("\"a,b\"");
        assertThat(ReportService.cell("say \"hi\"")).isEqualTo("\"say \"\"hi\"\"\"");
    }

    @Test
    void writesHeaderAndRowsWithCrlf() {
        String csv = ReportService.toCsv(List.of("id", "amount"), List.of(List.of("pi_1", "10.00"), List.of("pi_2", "5.25")));
        assertThat(csv).isEqualTo("id,amount\r\npi_1,10.00\r\npi_2,5.25\r\n");
    }
}
