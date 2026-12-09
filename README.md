# 申し送りまとめ

介護・福祉施設（特別養護老人ホーム・デイサービス）の職員が、その日のケア記録（走り書き）から、次のシフトに渡す申し送り文を AI で作るアプリです。「緊急性が高い → 重要 → 変化・その他」の順に整理した申し送り文と、記録の抜け漏れの指摘を作り、職員が確認・修正して保存します。

実在の利用者の情報は入力せず、架空のデータだけを入力してください。

言語編（Java編）の課題で作るアプリです。

## できること

| 画面 | パス | 内容 |
|---|---|---|
| ログイン・新規登録 | `/login`、`/register` | 職員のログインと登録 |
| 利用者一覧 | `/residents` | 利用者（入居者）の登録・編集・削除。削除すると、その利用者のケア記録も削除される |
| ケア記録 | `/care-records` | 記録の登録・編集・削除。日付とシフトで絞り込める |
| 申し送り作成（AI） | `/handovers/new` | 日付とシフトを選ぶと AI が申し送り文と抜け漏れの指摘を作る。確認・修正して保存するか、破棄する |
| 申し送り履歴・詳細 | `/handovers`、`/handovers/{id}` | 保存した申し送り（他の職員が作ったものも含む）の一覧・詳細・本文の編集・削除 |

用語：**職員**はアプリを使う人、**利用者（入居者）**はケアを受ける人です。要件と設計は `docs/requirements.md`、`docs/design.md` にあります。

## 使っている技術

| 役割 | 使っているもの |
|---|---|
| API（`backend/`） | Spring Boot 4（Java 25、Gradle Wrapper でビルド） |
| データベース | Neon（PostgreSQL）＋ Spring Data JPA ＋ Flyway |
| ログイン | Spring Security（セッション ＋ CSRF 対策）。ログインのテーブル（`users`）は最初のマイグレーションで作られる |
| AI | OpenAI の API（openai-java） |
| 画面（`frontend/`） | Vite ＋ React ＋ TypeScript |
| テスト | JUnit 5（ユニット・統合）、Vitest（画面のユニット）、Playwright（E2E） |
| 書式・リンタ | Spotless（google-java-format）／TypeScript、oxlint、Prettier（フロントエンド） |

JDK 25 と Node.js 22 以上が必要です。JDK は Microsoft Build of OpenJDK 25 を勧めます（Windows は `winget install Microsoft.OpenJDK.25`、Mac は `brew install --cask microsoft-openjdk@25`）。Gradle は入れなくて構いません（`backend/gradlew` が自動で用意します）。

Cursor に入れる拡張機能は、`.vscode/extensions.json` に一覧があります（Extension Pack for Java・Gradle for Java・Spring Boot Extension Pack など）。

## 最初にやること（工程3）

1. パッケージを入れる

   ```bash
   cd frontend
   npm install
   npx playwright install chromium
   cd ..
   ```

2. `backend/.env.example` をコピーして `backend/.env` を作り、Neon の開発用のブランチの接続文字列を入れる（値は `""` で囲まない）
3. `backend/.env` に、OpenAI の API キー（`OPENAI_API_KEY`）と使うモデル（`OPENAI_MODEL`）も入れる（メンターから配られたもの）。`AI_MOCK=true` にすると、OpenAI を呼ばずに決まった出力を返す
4. `backend/.env.test.example` をコピーして `backend/.env.test` を作り、Neon の `test` ブランチの接続文字列を入れる
5. チェックがすべて通ることを確かめる（リポジトリのいちばん上で実行する。初回は Gradle と依存関係のダウンロードに時間がかかる）

   ```bash
   npm run check
   ```

`backend/.env` と `backend/.env.test` は Git に入れません（`.gitignore` 済み）。Cursor のエージェントにも読ませません（`.cursorignore` 済み）。

## 開発用のサーバーを起動する

ターミナルを2つ使います。

```bash
# 1つ目: バックエンド（http://localhost:8080）
cd backend
./gradlew bootRun        # Windows は gradlew.bat bootRun
```

```bash
# 2つ目: フロントエンド（http://localhost:5173）
cd frontend
npm run dev
```

画面は http://localhost:5173 で開きます。`/api` で始まるリクエストは、Vite がバックエンドに転送します。

## コマンド（リポジトリのいちばん上で実行する）

| コマンド | すること |
|---|---|
| `npm run check` | バックエンド（書式・コンパイル・ユニットテスト・統合テスト）とフロントエンド（リンタ・書式・型・テスト）をまとめて実行する |
| `npm run e2e` | E2E テストを実行する（`test` ブランチを使い、開発用とは別のポートでサーバーを起動する） |
| `npm run format` | 書式を自動で直す |

## データベースのテーブルを変えたとき

`backend/src/main/resources/db/migration/` に、`V2__add_status_to_items.sql` のような名前で SQL のファイルを足します（`V` + 番号 + `__` + 説明）。

- 開発用のブランチには、アプリを起動したときに Flyway が反映します。
- `test` ブランチには、統合テスト（`npm run check`）を実行したときに反映されます。
- 一度反映したファイルは書き換えません。変えるときは、次の番号のファイルを足します。

## フォルダの構成

| 場所 | 中身 |
|---|---|
| `docs/` | テーマ・要件・設計・タスク・レポート |
| `backend/src/main/java/com/example/app/` | API。機能ごとのパッケージに、Controller・Service・Repository・エンティティを置く |
| `backend/src/main/java/com/example/app/ai/` | OpenAI を使う処理（`AiClient` と、AI の機能ごとの Service・プロンプト・テスト用の決まった出力） |
| `backend/src/main/java/com/example/app/config/` | Neon への接続（`DatabaseConfig`・`NeonUrl`） |
| `backend/src/main/java/com/example/app/auth/` | ログイン（`SecurityConfig`・`AuthController` など） |
| `backend/src/main/resources/db/migration/` | マイグレーション（Flyway） |
| `backend/src/test/` | ユニットテストと統合テスト（`@Tag("integration")`。Neon の `test` ブランチを使う） |
| `frontend/src/` | 画面。`App.tsx` に画面のパス（React Router）、`index.css` に色と共通の見た目、`format.ts` に日付の表示の形 |
| `frontend/src/pages/` | 画面を1つずつ（利用者一覧・ケア記録・申し送りの作成／履歴／詳細・ホーム・「見つかりません」） |
| `frontend/src/components/` | 画面の共通の部品（`ui.tsx` のボタン・カード・入力欄、削除の確認の `ConfirmDelete.tsx`） |
| `frontend/e2e/` | E2E テスト（発表で見せる操作の1本） |
| `.cursor/` | ルール・サブエージェント・Skill（ハーネス） |
