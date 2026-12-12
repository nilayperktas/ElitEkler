package com.elitekler.backend.repository;

import com.elitekler.backend.dto.OrderData.PickupOrderRequest;
import com.elitekler.backend.dto.OrderData.PickupOrderResponse;
import com.elitekler.backend.dto.OrderData.OrderHistory;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class PickupOrderRepository {
    private final JdbcClient jdbc;

    public PickupOrderRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public boolean insertOrder(PickupOrderRequest request, String customerUid) {
        return jdbc.sql("""
                INSERT INTO pickup_orders (id, branch_id, total, customer_uid)
                VALUES (:id, :branchId, 0, :customerUid)
                ON CONFLICT (id) DO NOTHING
                """)
            .param("id", request.id())
            .param("branchId", request.branchId())
            .param("customerUid", customerUid)
            .update() == 1;
    }

    public Optional<ProductPrice> reduceStock(String branchId, PickupOrderRequest.Item item) {
        return jdbc.sql("""
                UPDATE branch_stock s SET quantity = s.quantity - :quantity
                FROM products p
                WHERE s.branch_id = :branchId AND s.product_id = :productId
                    AND s.product_id = p.id AND p.is_active AND s.quantity >= :quantity
                RETURNING p.name, p.price
                """)
            .param("quantity", item.quantity())
            .param("branchId", branchId)
            .param("productId", item.productId())
            .query(ProductPrice.class)
            .optional();
    }

    public void saveItem(UUID orderId, PickupOrderRequest.Item item, ProductPrice product) {
        jdbc.sql("""
                INSERT INTO pickup_order_items (order_id, product_id, product_name, quantity, unit_price)
                VALUES (:orderId, :productId, :name, :quantity, :price)
                """)
            .param("orderId", orderId)
            .param("productId", item.productId())
            .param("name", product.name())
            .param("quantity", item.quantity())
            .param("price", product.price())
            .update();
    }

    public void updateTotal(UUID orderId, BigDecimal total) {
        jdbc.sql("UPDATE pickup_orders SET total = :total WHERE id = :orderId")
            .param("total", total)
            .param("orderId", orderId)
            .update();
    }

    public Optional<PickupOrderResponse> getOrder(UUID orderId, String customerUid) {
        return jdbc.sql("""
                SELECT o.id, o.branch_id, b.name AS branch_name, o.total
                FROM pickup_orders o JOIN branches b ON b.id = o.branch_id
                WHERE o.id = :orderId AND o.customer_uid = :customerUid
                """)
            .param("orderId", orderId)
            .param("customerUid", customerUid)
            .query(PickupOrderResponse.class)
            .optional();
    }

    public List<PickupOrderRequest.Item> getOrderItems(UUID orderId) {
        return jdbc.sql("""
                SELECT product_id, quantity FROM pickup_order_items WHERE order_id = :orderId
                """)
            .param("orderId", orderId)
            .query(PickupOrderRequest.Item.class)
            .list();
    }

    public List<OrderHistory.Order> getHistory(String customerUid) {
        return jdbc.sql("""
                SELECT o.id, b.name AS branch_name, o.ordered_at, o.total
                FROM pickup_orders o JOIN branches b ON b.id = o.branch_id
                WHERE o.customer_uid = :customerUid
                ORDER BY o.ordered_at DESC, o.id
                """).param("customerUid", customerUid).query(OrderHistory.Order.class).list();
    }

    public List<OrderHistory.Item> getHistoryItems(String customerUid) {
        return jdbc.sql("""
                SELECT i.order_id, i.product_name, i.quantity, i.unit_price
                FROM pickup_order_items i JOIN pickup_orders o ON o.id = i.order_id
                WHERE o.customer_uid = :customerUid
                ORDER BY i.product_name, i.product_id
                """).param("customerUid", customerUid).query(OrderHistory.Item.class).list();
    }

    public record ProductPrice(String name, BigDecimal price) {
    }
}
