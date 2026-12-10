package com.example.app.translation;

import com.example.app.ai.AiClient;
import com.example.app.ai.HandoverTranslateService;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

/**
 * 短い文を、まとめて翻訳する。同じ文を同じ言語に訳した結果は表に覚えておき、2回目からは AI を呼ばない。
 *
 * <p>AI を待つ間、データベースの接続を持ち続けないように、このクラスはトランザクションを張らない。
 */
@Service
public class TranslationService {

  private final TranslationCacheRepository cache;
  private final HandoverTranslateService ai;
  private final AiClient aiClient;

  public TranslationService(
      TranslationCacheRepository cache, HandoverTranslateService ai, AiClient aiClient) {
    this.cache = cache;
    this.ai = ai;
    this.aiClient = aiClient;
  }

  /** 入力と同じ件数・同じ順番で返す。 */
  public List<String> translate(List<String> texts, String lang) {
    // モックの出力を、本物の翻訳として覚えてしまわないように、モックのときは表を使わない
    if (aiClient.isMock()) {
      return ai.translateTexts(texts, lang);
    }
    List<String> hashes = texts.stream().map(TranslationService::hash).toList();
    Map<String, String> known = new HashMap<>();
    cache
        .findByLangAndSourceHashIn(lang, hashes)
        .forEach(c -> known.put(c.getSourceHash(), c.getTranslatedText()));

    // まだ覚えていない文だけを、重複をなくして1回で翻訳する
    Map<String, String> missing = new LinkedHashMap<>();
    for (int i = 0; i < texts.size(); i++) {
      if (!known.containsKey(hashes.get(i))) {
        missing.putIfAbsent(hashes.get(i), texts.get(i));
      }
    }
    if (!missing.isEmpty()) {
      List<String> sources = List.copyOf(missing.values());
      List<String> translated = ai.translateTexts(sources, lang);
      List<String> missingHashes = List.copyOf(missing.keySet());
      for (int i = 0; i < sources.size(); i++) {
        cache.insertIfAbsent(lang, missingHashes.get(i), translated.get(i));
        known.put(missingHashes.get(i), translated.get(i));
      }
    }
    return hashes.stream().map(known::get).toList();
  }

  /** 翻訳のプロンプトを変えたら、この番号を上げる。古い翻訳を、覚えている表から使わなくなる。 */
  static final String PROMPT_VERSION = "v2";

  static String hash(String text) {
    try {
      byte[] digest =
          MessageDigest.getInstance("SHA-256")
              .digest((PROMPT_VERSION + "\n" + text).getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(digest);
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }
}
