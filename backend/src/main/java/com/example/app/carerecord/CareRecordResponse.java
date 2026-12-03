package com.example.app.carerecord;

import com.example.app.common.Shift;
import java.time.OffsetDateTime;

public record CareRecordResponse(
    Long id,
    Long residentId,
    String residentName,
    OffsetDateTime recordedAt,
    Shift shift,
    String content,
    String createdByName) {

  static CareRecordResponse from(CareRecord r) {
    return new CareRecordResponse(
        r.getId(),
        r.getResident().getId(),
        r.getResident().getName(),
        r.getRecordedAt(),
        r.getShift(),
        r.getContent(),
        r.getCreatedBy().getName());
  }
}
