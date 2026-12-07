package com.collins.platform.payments.insights;

import com.collins.platform.commons.api.ApiRequest;
import com.collins.platform.commons.api.ApiResponse;
import com.collins.platform.commons.security.Access;
import com.collins.platform.commons.security.TenantInfo;
import com.collins.platform.payments.insights.ReportService.Report;
import com.collins.platform.payments.insights.ReportService.ReportFile;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;

/** Reports for merchants (their own data) and administrators (platform-wide, or one merchant). */
@RestController
public class ReportController {

    public record GenerateReportRequest(@NotBlank String type, String format, @NotNull LocalDate startDate,
                                        @NotNull LocalDate endDate, String merchantId) {
    }

    private final ReportService reports;

    public ReportController(ReportService reports) {
        this.reports = reports;
    }

    @PostMapping("/v1/reports")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<Report> generate(@Valid @RequestBody ApiRequest<GenerateReportRequest> request) {
        GenerateReportRequest p = request.payload();
        String merchantId = Access.scopeToMerchant(p.merchantId());
        String createdBy = Access.caller().map(TenantInfo::getUserId).orElse("system");
        return ApiResponse.ok(reports.generate(merchantId, p.type(), p.format(), p.startDate(), p.endDate(), createdBy));
    }

    @GetMapping("/v1/reports")
    public ApiResponse<List<Report>> list() {
        return ApiResponse.ok(reports.list(Access.scopeToMerchant(null)));
    }

    @GetMapping("/v1/reports/{reportId}")
    public ApiResponse<Report> get(@PathVariable String reportId) {
        return ApiResponse.ok(reports.get(reportId, Access.scopeToMerchant(null)));
    }

    @GetMapping("/v1/reports/{reportId}/download")
    public ResponseEntity<byte[]> download(@PathVariable String reportId) {
        ReportFile file = reports.download(reportId, Access.scopeToMerchant(null));
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(file.filename()).build().toString())
                .body(file.content().getBytes(StandardCharsets.UTF_8));
    }

    @DeleteMapping("/v1/reports/{reportId}")
    public ApiResponse<Void> delete(@PathVariable String reportId) {
        reports.delete(reportId, Access.scopeToMerchant(null));
        return ApiResponse.ok(null);
    }
}
