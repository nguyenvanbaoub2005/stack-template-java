package com.example.app.handover;

import com.example.app.common.Shift;
import java.time.LocalDate;
import java.time.OffsetDateTime;

public record HandoverListItem(
    Long id, LocalDate date, Shift shift, String createdByName, OffsetDateTime createdAt) {}
