package com.example.app.ai;

/** AI_MOCK=true のときに返す、決まった翻訳（言語ごと）。 */
public final class HandoverTranslateMock {

  public static final String EN_BODY =
      """
      [Handover] Day shift (mock translation)

      ■ High urgency
      ・Suzuki Yoshiko (Room 305)
        Fact: She choked while eating lunch.
        Needs observation: Please watch her at dinner.
        Please confirm: the amount of food she ate.""";

  public static final String VI_BODY =
      """
      [Bàn giao] Ca ngày (bản dịch mẫu)

      ■ Mức khẩn cấp cao
      ・Suzuki Yoshiko (phòng 305)
        Sự việc: Bà bị sặc khi ăn trưa.
        Cần theo dõi: Vui lòng theo dõi bà vào bữa tối.
        Đề nghị xác nhận: lượng thức ăn bà đã ăn.""";

  public static HandoverTranslation result(String lang, int missingCount) {
    boolean vi = "vi".equals(lang);
    String line =
        vi
            ? "Không có mục nào còn thiếu. (bản dịch mẫu)"
            : "Nothing is missing. (mock translation)";
    return new HandoverTranslation(
        vi ? VI_BODY : EN_BODY, java.util.Collections.nCopies(missingCount, line));
  }

  /** 抜粋をまとめて翻訳するときの、決まった出力（件数は入力と同じ）。 */
  public static TextsTranslation texts(String lang, int count) {
    String label = "vi".equals(lang) ? "Bản dịch mẫu" : "Mock translation";
    return new TextsTranslation(
        java.util.stream.IntStream.rangeClosed(1, count).mapToObj(i -> label + " " + i).toList());
  }

  private HandoverTranslateMock() {}
}
