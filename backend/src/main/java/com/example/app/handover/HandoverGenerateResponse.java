package com.example.app.handover;

import java.util.List;

public record HandoverGenerateResponse(String body, List<String> missingItems) {}
