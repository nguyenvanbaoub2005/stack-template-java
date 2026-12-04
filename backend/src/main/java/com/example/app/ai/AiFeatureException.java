package com.example.app.ai;

/** AI の機能が失敗したとき（設定がない、出力が規約を守っていない、など）。コントローラーが 502 にする。 */
public class AiFeatureException extends RuntimeException {

  public AiFeatureException(String message) {
    super(message);
  }

  public AiFeatureException(String message, Throwable cause) {
    super(message, cause);
  }
}
