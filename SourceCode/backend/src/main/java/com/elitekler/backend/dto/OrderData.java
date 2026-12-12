package com.elitekler.backend.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class OrderData {
    private OrderData() {
    }

    public record PickupOrderRequest(UUID id, String branchId, List<Item> items) {
        public record Item(String productId, Integer quantity) {
        }
    }

    public record PickupOrderResponse(UUID id, String branchId, String branchName, BigDecimal total) {
    }

    public record OrderHistory(Order order, List<Item> items) {
        public record Order(UUID id, String branchName, OffsetDateTime orderedAt, BigDecimal total) {
        }

        public record Item(UUID orderId, String productName, int quantity, BigDecimal unitPrice) {
        }
    }
}
