package com.example.app.handover;

import com.example.app.common.Limits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

public record HandoverTranslateRequest(
    @NotBlank(message = "申し送り文を入力してください。")
        @Size(max = Limits.HANDOVER_BODY_MAX, message = "申し送り文は800文字以内で入力してください。")
        String body,
    @Size(max = 100, message = "入力の形式が正しくありません。") List<String> missingItems,
    @NotNull(message = "翻訳先の言語を選んでください。") @Pattern(regexp = "en|vi", message = "翻訳先の言語を選んでください。")
        String lang) {}
