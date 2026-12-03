# 工程3のレポート

## やったこと

- 環境構築と OpenCode の設定を行い、このアプリ向けの規約を追加した（[PR #3](https://github.com/nguyenvanbaoub2005/stack-template-java/pull/3)「chore: add app-specific conventions and auto-load in OpenCode」、マージ済み）。
  - `.cursor/rules/project-conventions.mdc` に日本語の規約を追加した：
    1. 共有データの扱い（`user_id` での絞り込み・404 ルールの例外。既存の矛盾する記述も修正）
    2. 用語の統一（職員 / 利用者）
    3. 固定値・文字数上限の一元管理（`Shift` enum、定数クラス、400 エラー形式、ページング）
    4. 申し送り AI のルール（保存しない、0件は 422、`body` / `missingItems` の分離、プロンプト、モック）
    5. 日時・日付絞り込み・削除連動（`ON DELETE CASCADE`、`missing_items` の保存形式）
  - `AGENTS.md` を新規追加し、規約ファイルと docs を参照するようにした。
  - `opencode.json` の `instructions` で `project-conventions.mdc` と `task-cycle.mdc` を毎回読み込むようにした。
- タスク1「利用者とケア記録の登録・一覧」を作った（[PR #4](https://github.com/nguyenvanbaoub2005/stack-template-java/pull/4)、マージ済み）。
  - バックエンド：`resident`・`carerecord` 機能（Controller / Service / Repository / Entity / Request・Response）、Flyway の `V2__create_residents.sql`・`V3__create_care_records.sql`、共通の `Limits`・`Shift`・`PageResponse`・`ApiExceptionHandler`。
  - フロントエンド：`ResidentsPage`・`CareRecordsPage`、`Pager`、`api.ts`・`format.ts` の追加、日本時間の表示。
  - テスト：Controller の単体テスト、結合テスト `CareDataIntegrationTest`、フロントのテスト、E2E の更新。新しい依存関係はなし。

### PR #4 の「完了条件」と確認結果

| 完了条件 | 結果 |
| -------- | ---- |
| 新規登録・ログイン後にメニュー表示、ログアウトでログイン画面へ | OK |
| 未ログインで `/residents` を開くとログイン画面 | OK |
| 利用者の登録・五十音順・1ページ20件のページ送り | OK |
| 氏名が空 / 51文字以上、注意事項201文字以上は項目ごとにエラー（400 `errors[]`） | OK |
| ケア記録の登録（新しい順、日本時間表示）、記録テキスト空 / 1001文字以上はエラー | OK |
| 日付・シフトでの絞り込み（日本時間の日付） | OK |
| 両画面に架空データの注意書き | OK |
| `npm run check`・`npm run e2e` が通る | OK |

### 実行結果

| コマンド | 結果 |
| -------- | ---- |
| `npm run check` | バックエンド：BUILD SUCCESSFUL ／ フロントエンド：17 テストすべて pass |
| `npm run e2e` | pass |

### ブラウザでの手動確認

- `/register` で職員を登録し、メニューが表示されること、ログアウトでログイン画面に戻ることを確認した。
- 未ログインで `/residents` を開くとログイン画面になることを確認した。
- 利用者を登録して五十音順に並ぶこと、21件以上でページ送りができることを確認した。
- 氏名の空・51文字以上、注意事項の201文字以上で、項目ごとにエラーが出ることを確認した。
- ケア記録を登録して新しい順・日本時間で表示されること、記録テキストの空・1001文字以上でエラーが出ることを確認した。
- 日付・シフトで絞り込めること、両画面に「架空のデータだけを入力してください」の注意書きがあることを確認した。

## AI に任せたことと、自分で確かめたこと

| AI に任せたこと | 自分で確かめたこと・直したこと |
| --------------- | ------------------------------ |
| 規約（`project-conventions.mdc`）の追加・修正、`AGENTS.md`・`opencode.json` の作成 | 共有データは `user_id` で絞らない例外と、職員 / 利用者の用語が規約に入っているかを確認した。矛盾していた既存の記述を直した |
| タスク1の実装（バックエンド・フロントエンド・テスト） | `docs/design.md` の文字数上限、並び順、ページングと合っているかを確認した。`npm run check` と `npm run e2e` を実行して通ることを確かめた |
| 画面の動作 | ブラウザで完了条件の各項目を手で確かめた |

## 詰まったことと、解決のしかた

なし

## かかった時間

| 手順 | 時間 |
| ---- | ---- |
| 資料・スライド確認 | 1時間 |
| 環境構築・Neon接続・規約更新 | 1時間 |
| タスク1実装・E2Eテスト追加 | 3時間 |
| mainブランチ動作確認・レポート作成 | 1時間 |
| 合計 | 約6時間 |

レビュー結果：FAIL なし（初回で PASS）
