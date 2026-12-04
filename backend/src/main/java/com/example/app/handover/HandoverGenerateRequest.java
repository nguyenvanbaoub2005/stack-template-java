package com.example.app.handover;

import com.example.app.common.Shift;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record HandoverGenerateRequest(
    @NotNull(message = "日付を選んでください。") LocalDate date,
    @NotNull(message = "シフトを選んでください。") Shift shift) {}
