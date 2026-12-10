-- 翻訳の結果を覚えておく表。同じ文を、同じ言語に2回目からは AI を呼ばずに返すために使う。
-- 元の文は保存せず、元の文の SHA-256（source_hash）と、翻訳した文だけを持つ。
CREATE TABLE translation_cache (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    lang TEXT NOT NULL CHECK (lang IN ('en', 'vi')),
    source_hash TEXT NOT NULL,
    translated_text TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    CONSTRAINT uq_translation_cache UNIQUE (lang, source_hash)
);
