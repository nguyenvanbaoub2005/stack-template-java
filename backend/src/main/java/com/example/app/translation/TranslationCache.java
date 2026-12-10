package com.example.app.translation;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;

/** 翻訳の結果。元の文は持たず、元の文の SHA-256 と、翻訳した文だけを持つ。 */
@Entity
@Table(name = "translation_cache")
public class TranslationCache {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false)
  private String lang;

  @Column(name = "source_hash", nullable = false)
  private String sourceHash;

  @Column(name = "translated_text", nullable = false)
  private String translatedText;

  @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
  private OffsetDateTime createdAt;

  protected TranslationCache() {}

  public String getSourceHash() {
    return sourceHash;
  }

  public String getTranslatedText() {
    return translatedText;
  }
}
