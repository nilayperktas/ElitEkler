package com.elitekler.backend.repository;

import com.elitekler.backend.dto.CatalogData.MenuProduct;
import com.elitekler.backend.dto.CatalogData.ProductQuestion;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class CatalogRepository {
    private static final String QUESTION_ROWS = """
        SELECT q.id, q.product_id, p.name AS product_name, q.question, q.answer
        FROM product_questions q JOIN products p ON p.id = q.product_id
        """;

    private final JdbcClient jdbc;

    public CatalogRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public List<MenuProduct> findByBranch(String branchId) {
        return jdbc.sql("""
                SELECT p.id, p.name, p.image, p.price, COALESCE(s.quantity, 0) AS quantity
                FROM products p
                LEFT JOIN branch_stock s ON s.product_id = p.id AND s.branch_id = :branchId
                WHERE p.is_active
                ORDER BY p.display_order, p.id
                """)
            .param("branchId", branchId)
            .query(MenuProduct.class)
            .list();
    }

    public boolean hasProduct(String id) {
        return jdbc.sql("SELECT EXISTS (SELECT 1 FROM products WHERE id = :id AND is_active)")
            .param("id", id).query(Boolean.class).single();
    }

    public void addProduct(String id, String name, BigDecimal price) {
        jdbc.sql("""
                INSERT INTO products (id, name, image, price, display_order)
                VALUES (:id, :name, 'art-elit-ekler-logo.jpg', :price,
                    (SELECT COALESCE(MAX(display_order), 0) + 1 FROM products))
                """).param("id", id).param("name", name).param("price", price).update();
    }

    public void setStock(String branchId, String productId, int quantity) {
        jdbc.sql("""
            INSERT INTO branch_stock (branch_id, product_id, quantity) VALUES (:branchId, :productId, :quantity)
            ON CONFLICT (branch_id, product_id) DO UPDATE SET quantity = EXCLUDED.quantity
            """).param("branchId", branchId).param("productId", productId).param("quantity", quantity).update();
    }

    public boolean removeFromMenu(String productId) {
        return jdbc.sql("UPDATE products SET is_active = FALSE WHERE id = :id")
            .param("id", productId).update() == 1;
    }

    public List<ProductQuestion> findAnsweredQuestions(String productId) {
        return jdbc.sql(QUESTION_ROWS + " WHERE q.product_id = :productId AND q.answer IS NOT NULL ORDER BY q.id DESC")
            .param("productId", productId).query(ProductQuestion.class).list();
    }

    public List<ProductQuestion> findPendingQuestions() {
        return jdbc.sql(QUESTION_ROWS + " WHERE p.is_active AND q.answer IS NULL ORDER BY q.asked_at DESC, q.id DESC")
            .query(ProductQuestion.class).list();
    }

    public void addQuestion(String productId, String uid, String question) {
        jdbc.sql("INSERT INTO product_questions (product_id, customer_uid, question) VALUES (:productId, :uid, :question)")
            .param("productId", productId).param("uid", uid).param("question", question).update();
    }

    public int saveAnswer(long questionId, String answer) {
        return jdbc.sql("""
                UPDATE product_questions q SET answer = :answer
                FROM products p
                WHERE q.id = :id AND q.answer IS NULL AND q.product_id = p.id AND p.is_active
                """)
            .param("answer", answer).param("id", questionId).update();
    }
}
