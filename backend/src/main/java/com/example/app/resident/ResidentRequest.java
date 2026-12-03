package com.example.app.resident;

import com.example.app.common.Limits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ResidentRequest(
    @NotBlank(message = "氏名を入力してください。")
        @Size(max = Limits.RESIDENT_NAME_MAX, message = "氏名は50文字以内で入力してください。")
        String name,
    @Size(max = Limits.RESIDENT_ROOM_MAX, message = "居室は20文字以内で入力してください。") String room,
    @Min(value = Limits.CARE_LEVEL_MIN, message = "要介護度は1〜5で入力してください。")
        @Max(value = Limits.CARE_LEVEL_MAX, message = "要介護度は1〜5で入力してください。")
        Integer careLevel,
    @Size(max = Limits.RESIDENT_NOTES_MAX, message = "注意事項は200文字以内で入力してください。") String notes) {}
