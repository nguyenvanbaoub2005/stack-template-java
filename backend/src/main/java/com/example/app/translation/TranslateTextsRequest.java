package com.example.app.translation;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

/** 画面に出す文（1画面分。最大100件、各1000文字まで）を翻訳するリクエスト。 */
public record TranslateTextsRequest(
    @NotEmpty(message = "入力の形式が正しくありません。") @Size(max = 100, message = "入力の形式が正しくありません。")
        List<
                @NotBlank(message = "入力の形式が正しくありません。")
                @Size(max = 1000, message = "入力の形式が正しくありません。") String>
            texts,
    @NotNull(message = "翻訳先の言語を選んでください。")
        @Pattern(regexp = "en|vi|id|ms", message = "翻訳先の言語を選んでください。")
        String lang) {}
