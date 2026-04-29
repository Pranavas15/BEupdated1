package com.example.planner.repository;

import com.example.planner.model.Part;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PartRepository extends JpaRepository<Part, Long> {
    List<Part> findByParentIsNull();

    List<Part> findAllByOrderByIdAsc();

    List<Part> findByThicknessIgnoreCase(String thickness);

    List<Part> findByNameContainingIgnoreCase(String name);

    Page<Part> findAllBy(Pageable pageable);

    Page<Part> findByParentIsNull(Pageable pageable);

    Page<Part> findByThicknessIgnoreCase(String thickness, Pageable pageable);

    Page<Part> findByNameContainingIgnoreCase(String name, Pageable pageable);
}
