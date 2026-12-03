package com.lagiism.location.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

@Component
@Slf4j
public class GoongGeocoderClient {

    public record GoongPrediction(
            String description,
            String mainText,
            String secondaryText,
            String provinceText,
            String districtText,
            String communeText
    ) {
    }

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    @Value("${app.goong.api-key:}")
    private String apiKey;

    @Value("${app.goong.base-url:https://rsapi.goong.io}")
    private String baseUrl;

    public GoongGeocoderClient(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(3))
                .build();
    }

    public boolean isConfigured() {
        return apiKey != null && !apiKey.isBlank();
    }

    public List<GoongPrediction> autocomplete(String query, int limit) {
        if (!isConfigured() || query == null || query.isBlank()) {
            return List.of();
        }
        try {
            String encodedInput = URLEncoder.encode(query.trim(), StandardCharsets.UTF_8);
            String encodedKey = URLEncoder.encode(apiKey.trim(), StandardCharsets.UTF_8);
            String endpoint = baseUrl.replaceAll("/+$", "")
                    + "/v2/place/autocomplete?input=" + encodedInput
                    + "&limit=" + Math.max(1, Math.min(limit, 8))
                    + "&api_key=" + encodedKey;

            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint))
                    .timeout(Duration.ofSeconds(4))
                    .header("Accept", "application/json")
                    .GET()
                    .build();

            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() != 200) {
                log.warn("Goong autocomplete returned HTTP {}", resp.statusCode());
                return List.of();
            }

            JsonNode root = objectMapper.readTree(resp.body());
            JsonNode predictions = root.path("predictions");
            if (!predictions.isArray()) {
                return List.of();
            }

            List<GoongPrediction> results = new ArrayList<>();
            for (JsonNode p : predictions) {
                String desc = p.path("description").asText("").trim();
                if (desc.isBlank()) continue;
                JsonNode fmt = p.path("structured_formatting");
                String mainText = fmt.path("main_text").asText("").trim();
                String secondaryText = fmt.path("secondary_text").asText("").trim();
                JsonNode compound = p.path("compound");
                String provinceText = compound.path("province").asText("").trim();
                String districtText = compound.path("district").asText("").trim();
                String communeText = compound.path("commune").asText("").trim();
                results.add(new GoongPrediction(desc, mainText, secondaryText, provinceText, districtText, communeText));
            }
            return results;
        } catch (Exception e) {
            log.warn("Goong autocomplete lookup failed: {}", e.getMessage());
            return List.of();
        }
    }
}
