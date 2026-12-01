package com.example.app.ai;

import com.openai.client.OpenAIClient;
import com.openai.client.okhttp.OpenAIOkHttpClient;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * OpenAI のクライアントと、使うモデル、AI_MOCK の設定をまとめたもの。
 *
 * <p>画面で利用者を待たせすぎないように、タイムアウトを30秒、再試行を1回にしている（SDK の既定は10分・2回）。 API
 * キーが無くてもアプリが起動できるように、クライアントは最初に使うときに作る。
 */
@Component
public class AiClient {

  private final String apiKey;
  private final String model;
  private final boolean mock;
  private OpenAIClient client;

  public AiClient(
      @Value("${OPENAI_API_KEY:}") String apiKey,
      @Value("${OPENAI_MODEL:}") String model,
      @Value("${AI_MOCK:false}") boolean mock) {
    this.apiKey = apiKey;
    this.model = model;
    this.mock = mock;
  }

  /** OpenAI のクライアント。API キーは .env の OPENAI_API_KEY から読む。 */
  public synchronized OpenAIClient client() {
    if (client == null) {
      client =
          OpenAIOkHttpClient.builder()
              .apiKey(apiKey)
              .timeout(Duration.ofSeconds(30))
              .maxRetries(1)
              .build();
    }
    return client;
  }

  /** 使うモデル。教材にモデル名を書かないため、メンターが指定したものを .env の OPENAI_MODEL に入れる。 */
  public String model() {
    if (model.isBlank()) {
      throw new IllegalStateException("OPENAI_MODEL が設定されていません。backend/.env を確認してください。");
    }
    return model;
  }

  /** AI_MOCK=true のときは OpenAI を呼ばず、決まった出力を返す（E2E テストで使う）。 */
  public boolean isMock() {
    return mock;
  }
}
