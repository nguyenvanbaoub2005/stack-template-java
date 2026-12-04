package com.example.app.handover;

import com.example.app.common.Shift;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

public record HandoverResponse(
    Long id,
    LocalDate date,
    Shift shift,
    String body,
    List<String> missingItems,
    String createdByName,
    OffsetDateTime createdAt,
    OffsetDateTime updatedAt) {}
