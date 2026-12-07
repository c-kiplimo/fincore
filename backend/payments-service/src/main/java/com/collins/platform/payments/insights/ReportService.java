package com.collins.platform.payments.insights;

import com.collins.platform.commons.exception.BusinessRuleException;
import com.collins.platform.commons.exception.NotFoundException;
import com.collins.platform.commons.jdbc.Ids;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * CSV reports over payments data. Reports are generated synchronously (bounded to one year of data) and stored
 * with their content, so a download is a single read. Cells that a spreadsheet would treat as a formula are
 * escaped to prevent CSV injection.
 */
@Service
public class ReportService {

    public record Report(String id, String merchantId, String type, String format, String status, LocalDate startDate,
                         LocalDate endDate, Integer rowCount, String errorMessage, Instant createdAt, Instant completedAt) {
    }

    public record ReportFile(String filename, String content) {
    }

    public static final Set<String> TYPES = Set.of("TRANSACTIONS", "REVENUE", "TAX", "DISPUTES");
    private static final long MAX_DAYS = 366;
    private static final int MAX_ROWS = 100_000;

    private final NamedParameterJdbcTemplate jdbc;

    public ReportService(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Report generate(String merchantId, String type, String format, LocalDate start, LocalDate end, String createdBy) {
        if (!TYPES.contains(type)) {
            throw new BusinessRuleException("UNSUPPORTED_REPORT", "Report type must be one of " + TYPES);
        }
        if (format != null && !"CSV".equals(format)) {
            throw new BusinessRuleException("UNSUPPORTED_FORMAT", "Reports are generated as CSV");
        }
        if (start == null || end == null || end.isBefore(start)) {
            throw new BusinessRuleException("INVALID_RANGE", "startDate must be on or before endDate");
        }
        if (ChronoUnit.DAYS.between(start, end) > MAX_DAYS) {
            throw new BusinessRuleException("RANGE_TOO_LARGE", "Reports can cover at most one year");
        }
        String id = Ids.newId("rpt");
        jdbc.update("""
                insert into reports(id, merchant_id, type, format, status, start_date, end_date, created_by)
                values (:id, :m, :t, 'CSV', 'PROCESSING', :s, :e, :by)
                """, new MapSqlParameterSource().addValue("id", id).addValue("m", merchantId).addValue("t", type)
                .addValue("s", start).addValue("e", end).addValue("by", createdBy));
        try {
            List<List<Object>> rows = rows(type, merchantId, start, end.plusDays(1));
            jdbc.update("""
                    update reports set status = 'COMPLETED', content = :c, row_count = :n, completed_at = now() where id = :id
                    """, Map.of("c", toCsv(header(type), rows), "n", rows.size(), "id", id));
        } catch (RuntimeException e) {
            jdbc.update("update reports set status = 'FAILED', error_message = :msg, completed_at = now() where id = :id",
                    Map.of("msg", String.valueOf(e.getMessage()), "id", id));
        }
        return get(id, merchantId);
    }

    public List<Report> list(String merchantId) {
        return jdbc.query("""
                select * from reports where (cast(:m as varchar) is null or merchant_id = :m)
                order by created_at desc limit 100
                """, new MapSqlParameterSource("m", merchantId), ReportService::map);
    }

    /** {@code merchantId} null means a platform-wide caller (administrator), who may read any report. */
    public Report get(String id, String merchantId) {
        return jdbc.query("""
                select * from reports where id = :id and (cast(:m as varchar) is null or merchant_id = :m)
                """, new MapSqlParameterSource().addValue("id", id).addValue("m", merchantId), ReportService::map)
                .stream().findFirst().orElseThrow(() -> new NotFoundException("Report", id));
    }

    public ReportFile download(String id, String merchantId) {
        Report report = get(id, merchantId);
        if (!"COMPLETED".equals(report.status())) {
            throw new BusinessRuleException("REPORT_NOT_READY", "The report is not ready for download");
        }
        String content = jdbc.queryForObject("select content from reports where id = :id", Map.of("id", id), String.class);
        String filename = "%s-%s-to-%s.csv".formatted(report.type().toLowerCase(), report.startDate(), report.endDate());
        return new ReportFile(filename, content);
    }

    public void delete(String id, String merchantId) {
        get(id, merchantId);
        jdbc.update("delete from reports where id = :id", Map.of("id", id));
    }

    // ---------------------------------------------------------------- generation

    private static List<String> header(String type) {
        return switch (type) {
            case "TRANSACTIONS" -> List.of("payment_id", "merchant_id", "created_at", "method", "status", "currency",
                    "amount", "captured", "refunded", "fee", "tax", "net");
            case "REVENUE" -> List.of("date", "currency", "payments", "gross", "refunded", "fees", "net");
            case "TAX" -> List.of("date", "currency", "fees", "tax_on_fees");
            case "DISPUTES" -> List.of("dispute_id", "payment_id", "merchant_id", "opened_at", "status", "reason",
                    "currency", "amount", "fee", "resolved_at");
            default -> throw new IllegalArgumentException(type);
        };
    }

    private List<List<Object>> rows(String type, String merchantId, LocalDate from, LocalDate toExclusive) {
        MapSqlParameterSource p = new MapSqlParameterSource().addValue("m", merchantId).addValue("from", from)
                .addValue("to", toExclusive).addValue("limit", MAX_ROWS);
        String merchant = "(cast(:m as varchar) is null or merchant_id = :m)";
        String collected = "status in ('CAPTURED','PARTIALLY_REFUNDED','REFUNDED','DISPUTED','CHARGED_BACK')";
        return switch (type) {
            case "TRANSACTIONS" -> jdbc.query("""
                    select * from payment_intents where %s and created_at >= :from and created_at < :to
                    order by created_at limit :limit
                    """.formatted(merchant), p, (rs, i) -> List.of(rs.getString("id"), rs.getString("merchant_id"),
                    rs.getTimestamp("created_at").toInstant(), rs.getString("method"), rs.getString("status"),
                    rs.getString("currency"), major(rs.getLong("amount_minor")), major(rs.getLong("captured_minor")),
                    major(rs.getLong("refunded_minor")), major(rs.getLong("fee_minor")), major(rs.getLong("tax_minor")),
                    major(rs.getLong("net_minor"))));
            case "REVENUE" -> jdbc.query("""
                    select created_at::date as day, currency, count(*) as n, sum(captured_minor) as gross,
                           sum(refunded_minor) as refunded, sum(fee_minor) as fees, sum(net_minor) as net
                    from payment_intents where %s and %s and created_at >= :from and created_at < :to
                    group by day, currency order by day, currency
                    """.formatted(merchant, collected), p, (rs, i) -> List.of(rs.getString("day"), rs.getString("currency"),
                    rs.getLong("n"), major(rs.getLong("gross")), major(rs.getLong("refunded")), major(rs.getLong("fees")),
                    major(rs.getLong("net"))));
            case "TAX" -> jdbc.query("""
                    select created_at::date as day, currency, sum(fee_minor) as fees, sum(tax_minor) as tax
                    from payment_intents where %s and %s and created_at >= :from and created_at < :to
                    group by day, currency order by day, currency
                    """.formatted(merchant, collected), p, (rs, i) -> List.of(rs.getString("day"), rs.getString("currency"),
                    major(rs.getLong("fees")), major(rs.getLong("tax"))));
            case "DISPUTES" -> jdbc.query("""
                    select d.*, p.merchant_id, p.currency from disputes d join payment_intents p on p.id = d.payment_id
                    where (cast(:m as varchar) is null or p.merchant_id = :m) and d.opened_at >= :from and d.opened_at < :to
                    order by d.opened_at limit :limit
                    """, p, (rs, i) -> List.of(rs.getString("id"), rs.getString("payment_id"), rs.getString("merchant_id"),
                    rs.getTimestamp("opened_at").toInstant(), rs.getString("status"), nullToEmpty(rs.getString("reason")),
                    rs.getString("currency"), major(rs.getLong("amount_minor")), major(rs.getLong("fee_minor")),
                    rs.getTimestamp("resolved_at") == null ? "" : rs.getTimestamp("resolved_at").toInstant()));
            default -> throw new IllegalArgumentException(type);
        };
    }

    /** Minor units to a decimal string with two places (all supported currencies use two). */
    private static String major(long minor) {
        return java.math.BigDecimal.valueOf(minor, 2).toPlainString();
    }

    private static Object nullToEmpty(String value) {
        return value == null ? "" : value;
    }

    static String toCsv(List<String> header, List<List<Object>> rows) {
        StringBuilder sb = new StringBuilder(String.join(",", header)).append("\r\n");
        for (List<Object> row : rows) {
            for (int i = 0; i < row.size(); i++) {
                if (i > 0) {
                    sb.append(',');
                }
                sb.append(cell(String.valueOf(row.get(i))));
            }
            sb.append("\r\n");
        }
        return sb.toString();
    }

    static String cell(String value) {
        String v = value;
        // A leading =, +, -, @ (or tab/CR) makes spreadsheets evaluate the cell; prefix with a quote.
        // Plain negative numbers are left alone so amounts stay numeric.
        if (!v.isEmpty() && "=+-@\t\r".indexOf(v.charAt(0)) >= 0 && !v.matches("-?\\d+(\\.\\d+)?")) {
            v = "'" + v;
        }
        if (v.contains(",") || v.contains("\"") || v.contains("\n") || v.contains("\r")) {
            v = "\"" + v.replace("\"", "\"\"") + "\"";
        }
        return v;
    }

    private static Report map(java.sql.ResultSet rs, int i) throws java.sql.SQLException {
        return new Report(rs.getString("id"), rs.getString("merchant_id"), rs.getString("type"), rs.getString("format"),
                rs.getString("status"), rs.getObject("start_date", LocalDate.class), rs.getObject("end_date", LocalDate.class),
                rs.getObject("row_count", Integer.class), rs.getString("error_message"),
                rs.getTimestamp("created_at").toInstant(),
                rs.getTimestamp("completed_at") == null ? null : rs.getTimestamp("completed_at").toInstant());
    }
}
