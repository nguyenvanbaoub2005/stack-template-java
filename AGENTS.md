# AGENTS.md

作業を始める前に、必ず次のファイルを読み、従うこと（`opencode.json` の `instructions` でも毎回読み込まれる）。

- `.cursor/rules/project-conventions.mdc` — このプロジェクトのコード規約（Java バックエンド、DB、ログイン、AI、画面、テスト）。
- `.cursor/rules/task-cycle.mdc` — `docs/tasks.md` のタスクを作るときの手順。
- `docs/requirements.md`、`docs/design.md` — 要件と設計。

規約が互いに矛盾する場合は、`project-conventions.mdc` の「このアプリの例外」と `docs/design.md` を優先する。

## Git と PR

- PR の本文（説明）は、すべての PR で日本語で書く。
- PR のタイトル：`docs/tasks.md` のタスクの PR は日本語（タスク番号つき。例：`タスク3：申し送り履歴・詳細`）。それ以外の PR（修正、ドキュメント、設定など）は英語。
- コード中のコメントは日本語で書く。
