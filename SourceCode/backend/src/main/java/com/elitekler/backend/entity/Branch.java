package com.elitekler.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "branches")
public class Branch {
    @Id
    @Column(length = 40)
    private String id;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(name = "is_main", nullable = false)
    private boolean mainBranch;

    protected Branch() {
    }

    public String getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public boolean isMainBranch() {
        return mainBranch;
    }
}
