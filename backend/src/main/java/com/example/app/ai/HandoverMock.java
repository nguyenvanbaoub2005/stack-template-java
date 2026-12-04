package com.example.app.ai;

import java.util.List;

/** AI_MOCK=true のときに返す決まった出力（docs/requirements.md の出力例）。 */
public final class HandoverMock {

  public static final String BODY =
      """
      【申し送り】2026年12月2日（水）日勤 → 夜勤

      ■ 緊急性が高い
      ・鈴木 良子さん（305号室）
        事実：昼食（ミキサー食）の食事中にむせがあった。食事は「少し」食べた。
        要観察：むせがあったため、夕食時の様子を観察してください。
        確認依頼：食事量を確認してください。
      ・佐藤 花子さん（201号室）
        事実：14:30にぼんやりして口数が少なかった。「熱っぽい感じ」があったが、体温は測っていない。
        確認依頼：体温を測って確認してください。

      ■ 重要
      ・田中 一郎さん（202号室）
        事実：13:00に廊下で立ち上がろうとしてふらつき、職員が支えた。転倒はなかった。
        要観察：立ち上がりの場面の様子を観察してください。

      ■ 変化・その他
      ・佐藤 花子さん：朝食は「少し」、昼食は「あまり進まなかった」。食事量を確認してください。
      ・鈴木 良子さん：排便は今日もなかった。最終の排便日は記録にないため、確認してください。
      ・田中 一郎さん：食事・水分・排泄・睡眠・服薬の記録に問題となる記載はなかった。

      ■ 所感（職員の記述）
      ・佐藤 花子さん：「熱っぽい感じがした」""";

  public static final List<String> MISSING_ITEMS =
      List.of("佐藤 花子さん：睡眠、服薬の記録がありません。", "鈴木 良子さん：睡眠、服薬の記録がありません。", "田中 一郎さん：抜け漏れはありません。");

  public static HandoverResult result() {
    return new HandoverResult(BODY, MISSING_ITEMS);
  }

  private HandoverMock() {}
}
