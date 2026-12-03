package com.example.app.carerecord;

import com.example.app.common.Limits;
import com.example.app.common.Shift;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;

public record CareRecordRequest(
    @NotNull(message = "利用者を選んでください。") Long residentId,
    @NotNull(message = "日時を入力してください。") OffsetDateTime recordedAt,
    @NotNull(message = "シフトを選んでください。") Shift shift,
    @NotBlank(message = "記録テキストを入力してください。")
        @Size(max = Limits.CARE_RECORD_CONTENT_MAX, message = "記録テキストは1000文字以内で入力してください。")
        String content) {}
