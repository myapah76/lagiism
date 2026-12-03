package com.lagiism.location.service;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.List;
import java.util.regex.Pattern;

public final class AddressNormalizationUtil {

    private static final Pattern COMBINING_MARKS = Pattern.compile("\\p{InCombiningDiacriticalMarks}+");
    private static final Pattern NON_ALNUM = Pattern.compile("[^a-z0-9/\\s]");
    private static final Pattern MULTI_SPACE = Pattern.compile("\\s+");
    private static final Pattern STREET_HINT = Pattern.compile(".*\\d+.*");

    private AddressNormalizationUtil() {
    }

    public static String normalize(String input) {
        if (input == null || input.isBlank()) {
            return "";
        }
        String decomposed = Normalizer.normalize(input, Normalizer.Form.NFD);
        String stripped = COMBINING_MARKS.matcher(decomposed).replaceAll("")
                .replace('đ', 'd')
                .replace('Đ', 'd')
                .toLowerCase();
        String cleaned = NON_ALNUM.matcher(stripped).replaceAll(" ");
        return MULTI_SPACE.matcher(cleaned).replaceAll(" ").trim();
    }

    public static List<String> tokenize(String normalized) {
        if (normalized == null || normalized.isBlank()) {
            return List.of();
        }
        return Arrays.stream(normalized.split("\\s+"))
                .filter(t -> !t.isBlank())
                .toList();
    }

    public static boolean containsAllTokens(String normalizedHaystack, List<String> tokens) {
        if (tokens.isEmpty()) {
            return true;
        }
        for (String token : tokens) {
            if (!normalizedHaystack.contains(token)) {
                return false;
            }
        }
        return true;
    }

    public static boolean looksLikeStreetQuery(String rawQuery, List<String> tokens) {
        if (rawQuery == null || rawQuery.isBlank()) {
            return false;
        }
        if (STREET_HINT.matcher(rawQuery).matches()) {
            return true;
        }
        return tokens.size() >= 3;
    }
}
