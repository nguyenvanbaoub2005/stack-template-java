package com.example.app.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class AiClientTest {

  @Test
  void AI_MOCKの設定を返す() {
    assertThat(new AiClient("", "", true).isMock()).isTrue();
    assertThat(new AiClient("", "", false).isMock()).isFalse();
  }

  @Test
  void OPENAI_MODELが無いとエラーにする() {
    assertThatThrownBy(() -> new AiClient("", "", false).model())
        .hasMessageContaining("OPENAI_MODEL");
  }
}
