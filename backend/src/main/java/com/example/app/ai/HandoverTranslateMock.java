package com.example.app.ai;

/** AI_MOCK=true のときに返す、決まった翻訳（件数は入力と同じ）。 */
public final class HandoverTranslateMock {

  /** 抜粋をまとめて翻訳するときの、決まった出力（件数は入力と同じ）。 */
  public static TextsTranslation texts(String lang, int count) {
    String label =
        switch (lang) {
          case "vi" -> "Bản dịch mẫu";
          case "id" -> "Terjemahan contoh";
          case "ms" -> "Contoh terjemahan";
          default -> "Mock translation";
        };
    return new TextsTranslation(
        java.util.stream.IntStream.rangeClosed(1, count).mapToObj(i -> label + " " + i).toList());
  }

  private HandoverTranslateMock() {}
}
