package com.example.app.translation;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface TranslationCacheRepository extends JpaRepository<TranslationCache, Long> {

  List<TranslationCache> findByLangAndSourceHashIn(String lang, Collection<String> sourceHashes);

  /** 同時に同じ文を保存しても失敗しないように、すでにあれば何もしない。 */
  @Modifying
  @Transactional
  @Query(
      value =
          "INSERT INTO translation_cache (lang, source_hash, translated_text)"
              + " VALUES (:lang, :hash, :text) ON CONFLICT (lang, source_hash) DO NOTHING",
      nativeQuery = true)
  void insertIfAbsent(
      @Param("lang") String lang, @Param("hash") String hash, @Param("text") String text);
}
