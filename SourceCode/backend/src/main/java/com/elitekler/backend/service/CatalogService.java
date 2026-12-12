package com.elitekler.backend.service;

import com.elitekler.backend.dto.CatalogData.BranchResponse;
import com.elitekler.backend.dto.CatalogData.MenuProduct;
import com.elitekler.backend.dto.CatalogData.ProductQuestion;
import com.elitekler.backend.repository.BranchRepository;
import com.elitekler.backend.repository.CatalogRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CatalogService {
    private final BranchRepository branches;
    private final CatalogRepository catalog;

    public CatalogService(BranchRepository branches, CatalogRepository catalog) {
        this.branches = branches;
        this.catalog = catalog;
    }

    public List<BranchResponse> getBranches() {
        return branches.findAllByOrderByMainBranchDescNameAsc().stream()
            .map(branch -> new BranchResponse(branch.getId(), branch.getName(), branch.isMainBranch()))
            .toList();
    }

    public List<MenuProduct> getMenu(String branchId) {
        if (!branches.existsById(branchId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Pickup branch was not found.");
        }
        return catalog.findByBranch(branchId);
    }

    public String addProduct(String name, BigDecimal price) {
        if (name == null || name.isBlank() || name.strip().length() > 140
            || price == null || price.signum() < 0 || price.stripTrailingZeros().scale() > 2
            || price.compareTo(new BigDecimal("99999999.99")) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a name and a valid price.");
        }
        String id = UUID.randomUUID().toString();
        catalog.addProduct(id, name.strip(), price);
        return id;
    }

    public void changeStock(String branchId, String productId, Integer quantity) {
        if (quantity == null || quantity < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a nonnegative whole stock quantity.");
        }
        if (!branches.existsById(branchId) || !catalog.hasProduct(productId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Branch or product was not found.");
        }
        catalog.setStock(branchId, productId, quantity);
    }

    public void removeProduct(String productId) {
        if (!catalog.removeFromMenu(productId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Product was not found.");
        }
    }

    public List<ProductQuestion> getAnsweredQuestions(String productId) {
        ensureProduct(productId);
        return catalog.findAnsweredQuestions(productId);
    }

    public List<ProductQuestion> getPendingQuestions() {
        return catalog.findPendingQuestions();
    }

    public void askQuestion(String productId, String uid, String question) {
        ensureProduct(productId);
        catalog.addQuestion(productId, uid, requiredText(question, 600, "Question"));
    }

    public void answerQuestion(long id, String answer) {
        if (catalog.saveAnswer(id, requiredText(answer, 1000, "Answer")) == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "This question is no longer waiting for an answer.");
        }
    }

    private void ensureProduct(String productId) {
        if (!catalog.hasProduct(productId)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Product was not found.");
    }

    private String requiredText(String text, int limit, String label) {
        if (text == null || text.isBlank() || text.strip().length() > limit) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + " must have between 1 and " + limit + " characters.");
        }
        return text.strip();
    }
}
