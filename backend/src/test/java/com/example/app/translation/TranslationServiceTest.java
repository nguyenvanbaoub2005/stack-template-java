package com.example.app.translation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.example.app.ai.AiClient;
import com.example.app.ai.HandoverTranslateService;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

class TranslationServiceTest {

  private TranslationCacheRepository cache;
  private HandoverTranslateService ai;
  private AiClient aiClient;
  private TranslationService service;

  private static TranslationCache cached(String source, String translated) {
    TranslationCache c = mock(TranslationCache.class);
    when(c.getSourceHash()).thenReturn(TranslationService.hash(source));
    when(c.getTranslatedText()).thenReturn(translated);
    return c;
  }

  @BeforeEach
  void setUp() {
    cache = mock(TranslationCacheRepository.class);
    ai = mock(HandoverTranslateService.class);
    aiClient = mock(AiClient.class);
    service = new TranslationService(cache, ai, aiClient);
  }

  @Test
  void すべて覚えているときは_AIを呼ばず_入力の順番で返す() {
    List<TranslationCache> known = List.of(cached("二", "Two"), cached("一", "One"));
    when(cache.findByLangAndSourceHashIn(anyString(), any())).thenReturn(known);
    assertThat(service.translate(List.of("一", "二", "一"), "en"))
        .containsExactly("One", "Two", "One");
    verify(ai, never()).translateTexts(any(), any());
    verify(cache, never()).insertIfAbsent(any(), any(), any());
  }

  @Test
  void 覚えていない文だけを重複なしで1回で翻訳し_覚えて_順番どおりに返す() {
    List<TranslationCache> known = List.of(cached("一", "One"));
    when(cache.findByLangAndSourceHashIn(anyString(), any())).thenReturn(known);
    when(ai.translateTexts(List.of("二", "三"), "en")).thenReturn(List.of("Two", "Three"));
    assertThat(service.translate(List.of("二", "一", "三", "二"), "en"))
        .containsExactly("Two", "One", "Three", "Two");
    verify(ai).translateTexts(List.of("二", "三"), "en");
    verify(cache).insertIfAbsent("en", TranslationService.hash("二"), "Two");
    verify(cache).insertIfAbsent("en", TranslationService.hash("三"), "Three");
    verify(cache, Mockito.times(2)).insertIfAbsent(any(), any(), any());
  }

  @Test
  void モックのときは表を使わず_モックの出力を覚えない() {
    when(aiClient.isMock()).thenReturn(true);
    when(ai.translateTexts(List.of("一"), "vi")).thenReturn(List.of("Bản dịch mẫu 1"));
    assertThat(service.translate(List.of("一"), "vi")).containsExactly("Bản dịch mẫu 1");
    verify(cache, never()).findByLangAndSourceHashIn(any(), any());
    verify(cache, never()).insertIfAbsent(any(), any(), any());
  }

  @Test
  void AIが失敗したら_何も覚えない() {
    when(cache.findByLangAndSourceHashIn(anyString(), any())).thenReturn(List.of());
    when(ai.translateTexts(any(), any())).thenThrow(new IllegalStateException("fail"));
    try {
      service.translate(List.of("一"), "en");
    } catch (IllegalStateException expected) {
      // 失敗は、そのまま呼び出し元に伝える
    }
    verify(cache, never()).insertIfAbsent(any(), any(), any());
  }

  @Test
  void ハッシュは同じ文なら同じで_違う文なら違う() {
    assertThat(TranslationService.hash("あ")).isEqualTo(TranslationService.hash("あ")).hasSize(64);
    assertThat(TranslationService.hash("あ")).isNotEqualTo(TranslationService.hash("い"));
  }
}
