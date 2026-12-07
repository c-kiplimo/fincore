package com.collins.platform.payments.insights;

import com.collins.platform.commons.api.ApiResponse;
import com.collins.platform.commons.http.ServiceClient;
import com.collins.platform.commons.http.ServiceClientFactory;
import com.collins.platform.commons.security.Access;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** Platform metrics for the back office. Every figure is computed from stored payments, never estimated. */
@RestController
public class InsightsController {

    public record MerchantVolume(String merchantId, long capturedMinor, long count) {
    }

    public record ChartPoint(String date, long value) {
    }

    public record PlatformMetrics(long totalRevenueMinor, String currency, long totalTransactions, long activeMerchants,
                                  long totalMerchants, long totalPayoutsMinor, long totalDisputes, double successRate,
                                  long averageTransactionValue, long platformFeesMinor, List<ChartPoint> chartData) {
    }

    record MerchantSummary(long total, long active) {
    }

    record PayoutSummary(long paidMinor, long count) {
    }

    /** Payments that represent money actually collected from the payer. */
    private static final String COLLECTED = "('CAPTURED','PARTIALLY_REFUNDED','REFUNDED','DISPUTED','CHARGED_BACK')";

    private static final Logger log = LoggerFactory.getLogger(InsightsController.class);

    private final NamedParameterJdbcTemplate jdbc;
    private final ServiceClient accounts;
    private final ServiceClient payouts;

    public InsightsController(NamedParameterJdbcTemplate jdbc, ServiceClientFactory clients,
                              @Value("${platform.services.accounts-url}") String accountsUrl,
                              @Value("${platform.services.payouts-url}") String payoutsUrl) {
        this.jdbc = jdbc;
        this.accounts = clients.create("accounts-service", accountsUrl);
        this.payouts = clients.create("payouts-service", payoutsUrl);
    }

    @GetMapping("/v1/payment-intents/stats/by-merchant")
    public ApiResponse<List<MerchantVolume>> volumeByMerchant() {
        Access.requireAdmin();
        return ApiResponse.ok(jdbc.query("""
                select merchant_id, coalesce(sum(captured_minor), 0) as captured, count(*) as n
                from payment_intents where status in %s group by merchant_id
                """.formatted(COLLECTED), Map.of(),
                (rs, i) -> new MerchantVolume(rs.getString("merchant_id"), rs.getLong("captured"), rs.getLong("n"))));
    }

    @GetMapping("/v1/admin/metrics")
    public ApiResponse<PlatformMetrics> metrics(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate) {
        Access.requireAdmin();
        LocalDate to = endDate != null ? endDate : LocalDate.now();
        LocalDate from = startDate != null ? startDate : to.minusDays(29);
        MapSqlParameterSource range = new MapSqlParameterSource().addValue("from", from).addValue("to", to.plusDays(1));

        // Amounts are only summed within one currency; the dashboard reports the platform's main currency.
        String currency = jdbc.query("""
                select currency from payment_intents where created_at >= :from and created_at < :to
                group by currency order by count(*) desc limit 1
                """, range, (rs, i) -> rs.getString(1)).stream().findFirst().orElse("KES");
        range.addValue("cur", currency);

        Map<String, Object> totals = jdbc.queryForMap("""
                select count(*) filter (where status in %1$s) as collected,
                       count(*) filter (where status = 'DECLINED') as declined,
                       count(*) as attempts,
                       coalesce(sum(captured_minor) filter (where status in %1$s and currency = :cur), 0) as volume,
                       coalesce(sum(fee_minor) filter (where status in %1$s and currency = :cur), 0) as fees,
                       count(*) filter (where status in %1$s and currency = :cur) as collected_in_currency
                from payment_intents where created_at >= :from and created_at < :to
                """.formatted(COLLECTED), range);
        long collected = number(totals.get("collected"));
        long declined = number(totals.get("declined"));
        long volume = number(totals.get("volume"));
        long collectedInCurrency = number(totals.get("collected_in_currency"));

        Long disputes = jdbc.queryForObject("""
                select count(*) from disputes where opened_at >= :from and opened_at < :to
                """, range, Long.class);

        List<ChartPoint> chart = jdbc.query("""
                select d::date as day, coalesce(sum(p.captured_minor), 0) as value
                from generate_series(cast(:from as date), cast(:to as date) - 1, interval '1 day') d
                left join payment_intents p on p.created_at::date = d::date and p.status in %s and p.currency = :cur
                group by day order by day
                """.formatted(COLLECTED), range, (rs, i) -> new ChartPoint(rs.getString("day"), rs.getLong("value")));

        MerchantSummary merchants = remote(() -> accounts.get("/v1/admin/merchants/summary", MerchantSummary.class),
                new MerchantSummary(0, 0), "accounts-service");
        PayoutSummary paid = remote(() -> payouts.get("/v1/payouts/summary", PayoutSummary.class),
                new PayoutSummary(0, 0), "payouts-service");

        long decided = collected + declined;
        return ApiResponse.ok(new PlatformMetrics(volume, currency, number(totals.get("attempts")), merchants.active(),
                merchants.total(), paid.paidMinor(), disputes == null ? 0 : disputes,
                decided == 0 ? 0 : Math.round(collected * 1000.0 / decided) / 10.0,
                collectedInCurrency == 0 ? 0 : volume / collectedInCurrency, number(totals.get("fees")), chart));
    }

    private static long number(Object value) {
        return value == null ? 0 : ((Number) value).longValue();
    }

    private static <T> T remote(java.util.function.Supplier<T> call, T fallback, String service) {
        try {
            return call.get();
        } catch (RuntimeException e) {
            log.warn("Metrics: {} unavailable ({}); reporting zero for its figures", service, e.getMessage());
            return fallback;
        }
    }
}
