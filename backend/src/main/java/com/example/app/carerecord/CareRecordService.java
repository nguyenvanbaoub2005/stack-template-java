package com.example.app.carerecord;

import com.example.app.auth.User;
import com.example.app.common.Limits;
import com.example.app.common.PageResponse;
import com.example.app.common.Shift;
import com.example.app.resident.ResidentRepository;
import jakarta.persistence.criteria.Predicate;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CareRecordService {

  private static final ZoneId JST = ZoneId.of("Asia/Tokyo");

  private final CareRecordRepository records;
  private final ResidentRepository residents;

  public CareRecordService(CareRecordRepository records, ResidentRepository residents) {
    this.records = records;
    this.residents = residents;
  }

  @Transactional(readOnly = true)
  public PageResponse<CareRecordResponse> list(int page, LocalDate date, Shift shift) {
    Specification<CareRecord> spec =
        (root, query, cb) -> {
          List<Predicate> ps = new ArrayList<>();
          if (date != null) {
            ps.add(
                cb.greaterThanOrEqualTo(
                    root.get("recordedAt"), date.atStartOfDay(JST).toOffsetDateTime()));
            ps.add(
                cb.lessThan(
                    root.get("recordedAt"), date.plusDays(1).atStartOfDay(JST).toOffsetDateTime()));
          }
          if (shift != null) {
            ps.add(cb.equal(root.get("shift"), shift));
          }
          return cb.and(ps.toArray(new Predicate[0]));
        };
    var pageable =
        PageRequest.of(
            Math.max(page, 0),
            Limits.PAGE_SIZE,
            Sort.by(Sort.Order.desc("recordedAt"), Sort.Order.desc("id")));
    return PageResponse.from(records.findAll(spec, pageable), CareRecordResponse::from);
  }

  /** 利用者が存在しなければ empty。 */
  @Transactional
  public java.util.Optional<CareRecordResponse> create(CareRecordRequest request, User user) {
    return residents
        .findById(request.residentId())
        .map(
            resident ->
                CareRecordResponse.from(
                    records.save(
                        new CareRecord(
                            resident,
                            request.recordedAt(),
                            request.shift(),
                            request.content(),
                            user))));
  }

  public enum UpdateResult {
    UPDATED,
    RECORD_NOT_FOUND,
    RESIDENT_NOT_FOUND
  }

  public record UpdateOutcome(UpdateResult result, CareRecordResponse record) {}

  @Transactional
  public UpdateOutcome update(Long id, CareRecordRequest request) {
    var found = records.findById(id);
    if (found.isEmpty()) {
      return new UpdateOutcome(UpdateResult.RECORD_NOT_FOUND, null);
    }
    var resident = residents.findById(request.residentId());
    if (resident.isEmpty()) {
      return new UpdateOutcome(UpdateResult.RESIDENT_NOT_FOUND, null);
    }
    CareRecord record = found.get();
    record.update(resident.get(), request.recordedAt(), request.shift(), request.content());
    return new UpdateOutcome(
        UpdateResult.UPDATED, CareRecordResponse.from(records.saveAndFlush(record)));
  }

  /** 削除できたら true。無ければ false。 */
  @Transactional
  public boolean delete(Long id) {
    if (!records.existsById(id)) {
      return false;
    }
    records.deleteById(id);
    return true;
  }
}
