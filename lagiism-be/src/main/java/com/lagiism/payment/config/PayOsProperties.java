package com.lagiism.payment.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Component
@ConfigurationProperties(prefix = "app.payos")
@Getter
@Setter
public class PayOsProperties {
    private String clientId = "";
    private String apiKey = "";
    private String checksumKey = "";
    private String baseUrl = "https://api-merchant.payos.vn";
    private String returnUrl = "http://localhost:5173/profile?tab=HISTORY";
    private String cancelUrl = "http://localhost:5173/profile?tab=HISTORY";
    private long qrExpirySeconds = 1200L;

    public boolean isConfigured() {
        return clientId != null && !clientId.isBlank()
                && apiKey != null && !apiKey.isBlank()
                && checksumKey != null && !checksumKey.isBlank();
    }
}
