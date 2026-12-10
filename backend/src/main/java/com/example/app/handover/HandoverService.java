package com.example.app.handover;

import com.example.app.ai.HandoverAiService;
import com.example.app.ai.HandoverResult;
import com.example.app.auth.User;
import com.example.app.carerecord.CareRecord;
import com.example.app.carerecord.CareRecordRepository;
import com.example.app.common.Limits;
import com.example.app.common.PageResponse;
import com.example.app.common.Shift;
import com.example.app.resident.Resident;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class HandoverService {

  private static final ZoneId JST = ZoneId.of("Asia/Tokyo");
  private static final DateTimeFormatter DATE_FORMAT =
      DateTimeFormatter.ofPattern("yyyy年M月d日（E）", Locale.JAPANESE);

  private final HandoverRepository handovers;
  private final CareRecordRepository records;
  private final HandoverAiService ai;

  public HandoverService(
      HandoverRepository handovers, CareRecordRepository records, HandoverAiService ai) {
    this.handovers = handovers;
    this.records = records;
    this.ai = ai;
  }

  /** 選んだ日付・シフトのケア記録から、申し送り文と指摘を作る。何も保存しない。記録が0件なら AI を呼ばない。 */
  public HandoverGenerateResponse generate(LocalDate date, Shift shift) {
    List<CareRecord> found =
        records.findForHandover(
            date.atStartOfDay(JST).toOffsetDateTime(),
            date.plusDays(1).atStartOfDay(JST).toOffsetDateTime(),
            shift);
    if (found.isEmpty()) {
      throw new NoCareRecordsException();
    }
    HandoverResult result = ai.generate(toInputText(date, shift, found));
    return new HandoverGenerateResponse(result.body(), result.missingItems());
  }

  @Transactional
  public HandoverResponse create(HandoverRequest request, User user) {
    Handover saved =
        handovers.save(
            new Handover(
                request.date(),
                request.shift(),
                request.body(),
                joinMissingItems(request.missingItems()),
                user));
    return toResponse(saved);
  }

  @Transactional(readOnly = true)
  public PageResponse<HandoverListItem> list(int page) {
    var pageable =
        PageRequest.of(
            Math.max(page, 0),
            Limits.PAGE_SIZE,
            Sort.by(
                Sort.Order.desc("handoverDate"),
                Sort.Order.desc("createdAt"),
                Sort.Order.desc("id")));
    return PageResponse.from(handovers.findAll(pageable), HandoverService::toListItem);
  }

  @Transactional(readOnly = true)
  public Optional<HandoverResponse> find(Long id) {
    return handovers.findById(id).map(HandoverService::toResponse);
  }

  /** 本文と更新日時だけを変える。missing_items は変えない。無ければ empty。 */
  @Transactional
  public Optional<HandoverResponse> updateBody(Long id, String body) {
    return handovers
        .findById(id)
        .map(
            h -> {
              h.updateBody(body);
              return toResponse(handovers.saveAndFlush(h));
            });
  }

  /** 削除できたら true。無ければ false。 */
  @Transactional
  public boolean delete(Long id) {
    if (!handovers.existsById(id)) {
      return false;
    }
    handovers.deleteById(id);
    return true;
  }

  static String toInputText(LocalDate date, Shift shift, List<CareRecord> found) {
    Map<Resident, List<CareRecord>> byResident = new LinkedHashMap<>();
    for (CareRecord r : found) {
      byResident.computeIfAbsent(r.getResident(), k -> new ArrayList<>()).add(r);
    }
    StringBuilder sb = new StringBuilder();
    sb.append("対象：").append(DATE_FORMAT.format(date)).append(shiftLabel(shift)).append("\n\n");
    for (List<CareRecord> group : byResident.values()) {
      Resident resident = group.get(0).getResident();
      sb.append("【").append(resident.getName()).append("さん（仮名）");
      if (resident.getRoom() != null && !resident.getRoom().isBlank()) {
        sb.append("／").append(resident.getRoom());
      }
      if (resident.getCareLevel() != null) {
        sb.append("／要介護").append(resident.getCareLevel());
      }
      sb.append("】\n");
      for (CareRecord r : group) {
        sb.append(r.getContent()).append("\n");
      }
      sb.append("\n");
    }
    return sb.toString();
  }

  static String shiftLabel(Shift shift) {
    return switch (shift) {
      case EARLY -> "早番";
      case DAY -> "日勤";
      case LATE -> "遅番";
      case NIGHT -> "夜勤";
    };
  }

  /** 指摘の一覧を、1行1件にして改行でつなぐ。1件の中の改行は空白にする。空なら null。 */
  static String joinMissingItems(List<String> items) {
    if (items == null) {
      return null;
    }
    List<String> lines =
        items.stream()
            .filter(s -> s != null)
            .map(s -> s.replaceAll("\\s*[\\r\\n]+\\s*", " ").strip())
            .filter(s -> !s.isEmpty())
            .toList();
    return lines.isEmpty() ? null : String.join("\n", lines);
  }

  static List<String> splitMissingItems(String stored) {
    if (stored == null || stored.isBlank()) {
      return List.of();
    }
    return Arrays.asList(stored.split("\n"));
  }

  /** 一覧に出す本文の先頭の文字数。 */
  static final int EXCERPT_LENGTH = 100;

  /** 本文の先頭を、改行と連続した空白を1つの空白にして取り出す。長ければ「…」をつける。 */
  static String excerpt(String body) {
    String flat = body.replaceAll("\\s+", " ").strip();
    if (flat.codePointCount(0, flat.length()) <= EXCERPT_LENGTH) {
      return flat;
    }
    return flat.substring(0, flat.offsetByCodePoints(0, EXCERPT_LENGTH)) + "…";
  }

  private static HandoverListItem toListItem(Handover h) {
    return new HandoverListItem(
        h.getId(),
        h.getHandoverDate(),
        h.getShift(),
        h.getCreatedBy().getName(),
        h.getCreatedAt(),
        excerpt(h.getBody()));
  }

  private static HandoverResponse toResponse(Handover h) {
    return new HandoverResponse(
        h.getId(),
        h.getHandoverDate(),
        h.getShift(),
        h.getBody(),
        splitMissingItems(h.getMissingItems()),
        h.getCreatedBy().getName(),
        h.getCreatedAt(),
        h.getUpdatedAt());
  }
}
