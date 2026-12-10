package com.example.app.handover;

import java.util.List;

public record HandoverTranslateResponse(String body, List<String> missingItems) {}
