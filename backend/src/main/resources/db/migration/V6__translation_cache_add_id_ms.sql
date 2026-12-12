-- 翻訳先の言語に、インドネシア語（id）とマレー語（ms）を足す。V5 は変えず、制約だけ作り直す。
ALTER TABLE translation_cache DROP CONSTRAINT IF EXISTS translation_cache_lang_check;
ALTER TABLE translation_cache
    ADD CONSTRAINT translation_cache_lang_check CHECK (lang IN ('en', 'vi', 'id', 'ms'));
