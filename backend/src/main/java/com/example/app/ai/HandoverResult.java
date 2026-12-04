package com.example.app.ai;

import java.util.List;

/** Structured Outputs で受け取る、申し送り文と記録の抜け漏れの指摘。 */
public record HandoverResult(String body, List<String> missingItems) {}
