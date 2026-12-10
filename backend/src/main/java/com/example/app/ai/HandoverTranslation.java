package com.example.app.ai;

import java.util.List;

/** Structured Outputs で受け取る、翻訳した申し送り文と抜け漏れの指摘。 */
public record HandoverTranslation(String body, List<String> missingItems) {}
