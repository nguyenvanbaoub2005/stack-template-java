package com.example.app.handover;

import com.example.app.common.Shift;
import java.time.LocalDate;
import java.time.OffsetDateTime;

/** 履歴の一覧の1行。excerpt は本文の先頭（改行を空白にして、長ければ「…」で切ったもの）。 */
public record HandoverListItem(
    Long id,
    LocalDate date,
    Shift shift,
    String createdByName,
    OffsetDateTime createdAt,
    String excerpt) {}
