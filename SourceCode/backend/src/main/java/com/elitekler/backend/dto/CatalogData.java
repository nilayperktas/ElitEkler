package com.elitekler.backend.dto;

import java.math.BigDecimal;

public final class CatalogData {
    private CatalogData() {
    }

    public record BranchResponse(String id, String name, boolean isMain) {
    }

    public record MenuProduct(String id, String name, String image, BigDecimal price, int quantity) {
    }

    public record ProductQuestion(long id, String productId, String productName, String question, String answer) {
    }
}
