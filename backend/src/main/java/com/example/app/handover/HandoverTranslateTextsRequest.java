package com.example.app.handover;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

/** 履歴の一覧の抜粋（最大20件。1ページ分）を翻訳するリクエスト。 */
public record HandoverTranslateTextsRequest(
    @NotEmpty(message = "入力の形式が正しくありません。") @Size(max = 20, message = "入力の形式が正しくありません。")
        List<
                @NotBlank(message = "入力の形式が正しくありません。") @Size(max = 300, message = "入力の形式が正しくありません。")
                String>
            texts,
    @NotNull(message = "翻訳先の言語を選んでください。") @Pattern(regexp = "en|vi", message = "翻訳先の言語を選んでください。")
        String lang) {}
