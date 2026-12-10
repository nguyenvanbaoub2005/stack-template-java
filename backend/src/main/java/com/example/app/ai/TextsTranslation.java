package com.example.app.ai;

import java.util.List;

/** Structured Outputs で受け取る、翻訳した短い文の一覧（入力と同じ件数・同じ順番）。 */
public record TextsTranslation(List<String> texts) {}
