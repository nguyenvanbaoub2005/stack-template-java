package com.example.app.handover;

import com.example.app.common.Limits;
import com.example.app.common.Shift;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;

public record HandoverRequest(
    @NotNull(message = "日付を選んでください。") LocalDate date,
    @NotNull(message = "シフトを選んでください。") Shift shift,
    @NotBlank(message = "申し送り文を入力してください。")
        @Size(max = Limits.HANDOVER_BODY_MAX, message = "申し送り文は800文字以内で入力してください。")
        String body,
    List<String> missingItems) {}
