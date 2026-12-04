package com.example.app.handover;

/** 選んだ日付・シフトのケア記録が1件もない。422 にする。 */
public class NoCareRecordsException extends RuntimeException {

  public NoCareRecordsException() {
    super("対象の記録がありません");
  }
}
