package com.elitekler.backend.controller;

import com.elitekler.backend.dto.CatalogData.BranchResponse;
import com.elitekler.backend.dto.CatalogData.MenuProduct;
import com.elitekler.backend.dto.CatalogData.ProductQuestion;
import com.elitekler.backend.dto.OrderData.OrderHistory;
import com.elitekler.backend.dto.OrderData.PickupOrderRequest;
import com.elitekler.backend.dto.OrderData.PickupOrderResponse;
import com.elitekler.backend.service.CatalogService;
import com.elitekler.backend.service.PickupOrderService;
import java.math.BigDecimal;
import java.security.Principal;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class StoreController {
    private final CatalogService catalog;
    private final PickupOrderService orders;

    public StoreController(CatalogService catalog, PickupOrderService orders) {
        this.catalog = catalog;
        this.orders = orders;
    }

    @GetMapping("/api/branches")
    public List<BranchResponse> getBranches() {
        return catalog.getBranches();
    }

    @GetMapping("/api/branches/{branchId}/menu")
    public List<MenuProduct> getMenu(@PathVariable String branchId) {
        return catalog.getMenu(branchId);
    }

    @PostMapping("/api/admin/products")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, String> addProduct(@RequestBody ProductRequest request) {
        return Map.of("id", catalog.addProduct(request.name(), request.price()));
    }

    @DeleteMapping("/api/admin/products/{productId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeProduct(@PathVariable String productId) {
        catalog.removeProduct(productId);
    }

    @PutMapping("/api/admin/branches/{branchId}/stock/{productId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changeStock(@PathVariable String branchId, @PathVariable String productId, @RequestBody StockRequest request) {
        catalog.changeStock(branchId, productId, request.quantity());
    }

    @PostMapping("/api/orders")
    public PickupOrderResponse placeOrder(@RequestBody PickupOrderRequest request, Principal user) {
        return orders.placeOrder(request, user.getName());
    }

    @GetMapping("/api/orders")
    public List<OrderHistory> history(Principal user) {
        return orders.getHistory(user.getName());
    }

    public record ProductRequest(String name, BigDecimal price) {
    }

    public record StockRequest(Integer quantity) {
    }

    @GetMapping("/api/account")
    public Map<String, Object> account(Authentication user) {
        boolean admin = user.getAuthorities().stream().anyMatch(role -> role.getAuthority().equals("ROLE_ADMIN"));
        return Map.of("id", user.getName(), "admin", admin);
    }

    @GetMapping("/api/products/{productId}/questions")
    public List<ProductQuestion> answered(@PathVariable String productId) {
        return catalog.getAnsweredQuestions(productId);
    }

    @PostMapping("/api/products/{productId}/questions")
    @ResponseStatus(HttpStatus.CREATED)
    public void ask(@PathVariable String productId, @RequestBody TextRequest body, Principal user) {
        catalog.askQuestion(productId, user.getName(), body.text());
    }

    @GetMapping("/api/admin/questions")
    public List<ProductQuestion> pendingQuestions() {
        return catalog.getPendingQuestions();
    }

    @PutMapping("/api/admin/questions/{id}/answer")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void answer(@PathVariable long id, @RequestBody TextRequest body) {
        catalog.answerQuestion(id, body.text());
    }

    public record TextRequest(String text) {
    }
}
