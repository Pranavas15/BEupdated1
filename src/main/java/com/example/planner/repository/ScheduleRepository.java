package com.example.planner.repository;

import com.example.planner.model.Schedule;
import com.example.planner.model.ScheduleType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

public interface ScheduleRepository extends JpaRepository<Schedule, Long> {

    List<Schedule> findByReferenceIdAndType(Long referenceId, ScheduleType type);

    @Query("SELECT s FROM Schedule s WHERE s.thickness = :thickness AND s.type = :type")
    List<Schedule> findByThicknessAndType(@Param("thickness") String thickness, @Param("type") ScheduleType type);

    List<Schedule> findByPartName(String partName);

    @Query("SELECT s FROM Schedule s WHERE s.targetDate BETWEEN :start AND :end")
    List<Schedule> findByDateRange(LocalDate start, LocalDate end);

    List<Schedule> findAllByOrderByTargetDateAscIdAsc();

    void deleteByReferenceIdAndType(Long referenceId, ScheduleType type); // For recalc

    void deleteByReferenceIdInAndType(Collection<Long> referenceIds, ScheduleType type);
}
