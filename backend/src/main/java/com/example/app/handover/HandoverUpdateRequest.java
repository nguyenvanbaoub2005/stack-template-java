package com.example.app.handover;

import com.example.app.common.Limits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record HandoverUpdateRequest(
    @NotBlank(message = "申し送り文を入力してください。")
        @Size(max = Limits.HANDOVER_BODY_MAX, message = "申し送り文は800文字以内で入力してください。")
        String body) {}
