package com.example.app.carerecord;

import com.example.app.common.Shift;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CareRecordRepository
    extends JpaRepository<CareRecord, Long>, JpaSpecificationExecutor<CareRecord> {

  /** 一覧で、利用者と記録した職員を1回のクエリで読む（1件ずつ読むと遅い）。 */
  @Override
  @EntityGraph(attributePaths = {"resident", "createdBy"})
  Page<CareRecord> findAll(Specification<CareRecord> spec, Pageable pageable);

  /** 記録日時が [from, to) で、指定のシフトの記録を、利用者ごと・記録日時の順に返す。 */
  @Query(
      """
      select r from CareRecord r
      join fetch r.resident join fetch r.createdBy
      where r.recordedAt >= :from and r.recordedAt < :to and r.shift = :shift
      order by r.resident.name asc, r.resident.id asc, r.recordedAt asc, r.id asc
      """)
  List<CareRecord> findForHandover(
      @Param("from") OffsetDateTime from,
      @Param("to") OffsetDateTime to,
      @Param("shift") Shift shift);
}
