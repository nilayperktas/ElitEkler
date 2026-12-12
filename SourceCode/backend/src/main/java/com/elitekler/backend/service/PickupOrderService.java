package com.elitekler.backend.service;

import com.elitekler.backend.dto.OrderData.PickupOrderRequest;
import com.elitekler.backend.dto.OrderData.PickupOrderResponse;
import com.elitekler.backend.dto.OrderData.OrderHistory;
import com.elitekler.backend.repository.BranchRepository;
import com.elitekler.backend.repository.PickupOrderRepository;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PickupOrderService {
    private static final Comparator<PickupOrderRequest.Item> BY_PRODUCT = Comparator.comparing(PickupOrderRequest.Item::productId);

    private final PickupOrderRepository orders;
    private final BranchRepository branches;

    public PickupOrderService(PickupOrderRepository orders, BranchRepository branches) {
        this.orders = orders;
        this.branches = branches;
    }

    @Transactional
    public PickupOrderResponse placeOrder(PickupOrderRequest request, String customerUid) {
        List<PickupOrderRequest.Item> items = validateItems(request);
        if (!branches.existsById(request.branchId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Pickup branch was not found.");
        }

        if (!orders.insertOrder(request, customerUid)) {
            PickupOrderResponse saved = orders.getOrder(request.id(), customerUid)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "This order reference is already in use."));
            List<PickupOrderRequest.Item> savedItems = orders.getOrderItems(request.id()).stream().sorted(BY_PRODUCT).toList();
            if (!saved.branchId().equals(request.branchId()) || !savedItems.equals(items)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "This order reference is already in use.");
            }
            return saved;
        }

        BigDecimal total = BigDecimal.ZERO;
        for (PickupOrderRequest.Item item : items) {
            PickupOrderRepository.ProductPrice product = orders.reduceStock(request.branchId(), item)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "An item no longer has enough stock. Review your cart."));
            orders.saveItem(request.id(), item, product);
            total = total.add(product.price().multiply(BigDecimal.valueOf(item.quantity())));
        }
        orders.updateTotal(request.id(), total);
        return orders.getOrder(request.id(), customerUid).orElseThrow();
    }

    @Transactional(readOnly = true)
    public List<OrderHistory> getHistory(String customerUid) {
        List<OrderHistory.Order> pastOrders = orders.getHistory(customerUid);
        Map<UUID, List<OrderHistory.Item>> itemsByOrder = new HashMap<>();

        // Group the purchased items by the order they belong to.
        for (OrderHistory.Item item : orders.getHistoryItems(customerUid)) {
            itemsByOrder.putIfAbsent(item.orderId(), new ArrayList<>());
            itemsByOrder.get(item.orderId()).add(item);
        }

        List<OrderHistory> history = new ArrayList<>();
        for (OrderHistory.Order order : pastOrders) {
            List<OrderHistory.Item> items = itemsByOrder.getOrDefault(order.id(), List.of());
            history.add(new OrderHistory(order, items));
        }
        return history;
    }

    private List<PickupOrderRequest.Item> validateItems(PickupOrderRequest request) {
        if (request.id() == null || request.branchId() == null || request.branchId().isBlank()
            || request.items() == null || request.items().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a branch and at least one product.");
        }
        Set<String> seenProducts = new HashSet<>();
        for (PickupOrderRequest.Item item : request.items()) {
            if (item == null || item.productId() == null || item.productId().isBlank()
                || item.quantity() == null || item.quantity() < 1 || !seenProducts.add(item.productId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Each product must appear once with a positive quantity.");
            }
        }
        // Update stock in a consistent order when several orders contain the same products.
        return request.items().stream().sorted(BY_PRODUCT).toList();
    }
}
