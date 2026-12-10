# 設計 — 申し送りまとめ

## 共通の決まり

- 用語は要件定義に合わせる。**職員**＝アプリを使う人、**利用者（入居者）**＝ケアを受ける人。画面・メッセージ・API の説明で混ぜない。
- 利用者・ケア記録・申し送りは、施設内で共有する情報。ログインしている職員ならだれでも、すべての行を見たり変更したりできる（職員の種類は1つ）。
- 「作成した職員」を表す列（`created_by`）は、表示用に記録するだけで、権限の判定には使わない。
- 日時は、サーバーでは UTC で保存し、画面では日本時間（JST）で表示する。
- 型は text / integer / boolean / date / datetime のみを使う。
- 画面には「実在の利用者の情報は入力せず、架空のデータだけを入力してください」という注意書きを出す。

## テーブル（5個）

### users（テンプレートのものをそのまま使う。名前と列は変えない）

| 列 | 型 | 必須 | 補足 |
| --- | --- | --- | --- |
| id | integer (auto) | はい | 主キー |
| name | text | はい | 職員名。100文字まで |
| email | text | はい | 重複不可（一意）。小文字で保存する |
| password_hash | text | はい | パスワードのハッシュ。画面・API には返さない |
| created_at | datetime | はい | 登録日時 |

### residents（利用者〈入居者〉）

| 列 | 型 | 必須 | 補足 |
| --- | --- | --- | --- |
| id | integer (auto) | はい | 主キー |
| name | text | はい | 氏名（仮名）。50文字まで |
| room | text | いいえ | 居室（例：201号室）。20文字まで |
| care_level | integer | いいえ | 要介護度。1〜5 |
| notes | text | いいえ | 注意事項。200文字まで |
| created_by | integer | はい | 登録した職員。users.id を参照 |
| created_at | datetime | はい | 登録日時 |
| updated_at | datetime | はい | 最終更新日時 |

Relations: residents.created_by → users.id（多対1）。

### care_records（ケア記録）

| 列 | 型 | 必須 | 補足 |
| --- | --- | --- | --- |
| id | integer (auto) | はい | 主キー |
| resident_id | integer | はい | 利用者。residents.id を参照 |
| recorded_at | datetime | はい | 記録の日時。日付での絞り込みは、日本時間の日付で行う |
| shift | text | はい | `EARLY`（早番）/ `DAY`（日勤）/ `LATE`（遅番）/ `NIGHT`（夜勤）のいずれか |
| content | text | はい | 記録テキスト（走り書き）。1000文字まで |
| created_by | integer | はい | 記録した職員。users.id を参照 |
| created_at | datetime | はい | 登録日時 |
| updated_at | datetime | はい | 最終更新日時 |

Relations: care_records.resident_id → residents.id（多対1）。care_records.created_by → users.id（多対1）。利用者を削除したときは、その利用者のケア記録も一緒に削除する（確認ダイアログでその旨を表示する）。

### handovers（申し送り）

AI が作った申し送り文と、記録の抜け漏れの指摘を、職員が確認・修正した後の内容で保存するテーブル。AI の元の文章は残さない。

| 列 | 型 | 必須 | 補足 |
| --- | --- | --- | --- |
| id | integer (auto) | はい | 主キー |
| handover_date | date | はい | 申し送りの対象日 |
| shift | text | はい | 対象のシフト。`EARLY` / `DAY` / `LATE` / `NIGHT` |
| body | text | はい | 申し送り文の本文。職員が修正した後のもの。800文字まで |
| missing_items | text | いいえ | AI が出した記録の抜け漏れの指摘。1行1件の文章（例：`佐藤 花子さん：睡眠、服薬の記録がありません。`）を改行でつなぐ。5項目がすべてそろっていれば、「抜け漏れはありません」の行を入れる。保存後は変更しない |
| created_by | integer | はい | 保存した職員。users.id を参照。履歴の「作成した職員」に表示する |
| created_at | datetime | はい | 保存日時 |
| updated_at | datetime | はい | 最終更新日時（本文を編集したとき更新） |

Relations: handovers.created_by → users.id（多対1）。handovers は residents・care_records を直接は参照しない（利用者を削除しても、保存済みの申し送りは残る）。

### translation_cache（翻訳の結果を覚えておく表）

画面を日本語以外で見るときの翻訳（`POST /api/translate/texts`）の結果を覚えておき、同じ文を同じ言語に訳すときに AI を呼ばないようにするための表。元の文は保存しない。

| 列 | 型 | 必須 | 補足 |
| --- | --- | --- | --- |
| id | integer (auto) | はい | 主キー |
| lang | text | はい | 翻訳先の言語。`en` / `vi` |
| source_hash | text | はい | 元の文の SHA-256（16進数）。`lang` との組み合わせで一意 |
| translated_text | text | はい | 翻訳した文 |
| created_at | datetime | はい | 保存日時 |

## AI 機能の扱い

- 「申し送りを作る」で呼ぶ API（`POST /api/handovers/generate`）は、**AI の結果を保存しない**。結果を画面に返すだけ。
- 保存は、職員が画面で本文を確認・修正して「保存」を押したときだけ（`POST /api/handovers`）。このとき、本文（`body`）と抜け漏れの指摘（`missing_items`）を `handovers` に保存する。「破棄」は画面側で結果を消すだけで、API は呼ばない。
- サーバーは、選ばれた日付・シフトのケア記録を利用者ごとにまとめて OpenAI に送る。AI には次を守らせる（要件定義「抜け漏れチェックの決まり」「AIに勝手に情報を足させない決まり」）。
  - 固定の5項目（食事・水分・排泄・睡眠・服薬）の抜けを、利用者ごとに指摘する。
  - 記録にない数字・事実・原因・診断・所感を足さない。曖昧な表現は曖昧なまま扱い、職員への確認依頼を書く。
  - 本文（`body`）は「■ 緊急性が高い → ■ 重要 → ■ 変化・その他」の見出しの順に並べ、むせ・発熱の疑いなどは「緊急性が高い」、ふらつきなどは「重要」に入れる。事実と所感（■ 所感）を分け、要観察を示す。本文は800文字以内。
- AI からは「本文（`body`）」と「抜け漏れの指摘の一覧（`missingItems`）」の2つを分けて受け取る（JSON）。抜け漏れの指摘は `body` に含めない。`body` は800文字以内で、`missingItems` は文字数に含めない。形式が不正なときは AI 呼び出しの失敗として扱う。
- 対象の記録が0件のときは、AI を呼ばずに 422 を返す。

## API

認証：`/api/auth/register`、`/api/auth/login`、`/api/csrf`、`/api/health` 以外は、すべてログインが必要。ログインしていないときは 401 を返し、画面はログイン画面に移る。POST / PUT / DELETE は、`/api/csrf` で得た CSRF トークンを付けて呼ぶ。

エラーの形：入力エラーは 400 とし、`{ "errors": [{ "field": "name", "message": "..." }] }` を返す。画面はどの項目が悪いかを表示する。存在しない id は 404。

一覧の共通：`page`（0始まり、省略時は0）で指定し、1ページ20件。レスポンスは `{ "items": [...], "page": 0, "totalPages": 1, "totalItems": 3 }`。

### 認証（テンプレートのものを再利用。新しく作らない）

| Method | Path | ログイン | What it does | Request | Response |
| --- | --- | --- | --- | --- | --- |
| GET | /api/csrf | 不要 | CSRF トークンを Cookie で受け取る | — | 204 |
| POST | /api/auth/register | 不要 | 職員の新規登録。メールアドレス重複は 409、入力エラーは 400 | `{ name, email, password }`（name 必須100文字まで、password 8〜128文字） | 201 `{ id, name, email }` |
| POST | /api/auth/login | 不要 | ログイン。失敗は 401 | `{ email, password }` | 200 `{ id, name, email }` |
| POST | /api/auth/logout | 必要 | ログアウト | — | 200 |
| GET | /api/auth/me | 必要 | ログインしている職員を返す。画面の起動時に、ログイン状態の確認に使う | — | 200 `{ id, name, email }` |

### 利用者（residents）

| Method | Path | ログイン | What it does | Request | Response |
| --- | --- | --- | --- | --- | --- |
| GET | /api/residents | 必要 | 利用者の一覧（氏名の五十音順、1ページ20件） | クエリ `page` | `{ items: [{ id, name, room, careLevel, notes }], page, totalPages, totalItems }` |
| GET | /api/residents/all | 必要 | ケア記録の入力欄の選択肢用に、全利用者を ID・氏名・居室だけで返す（ページなし） | — | `[{ id, name, room }]` |
| POST | /api/residents | 必要 | 利用者の登録 | `{ name, room, careLevel, notes }`（name 必須50文字まで、notes 200文字まで、careLevel 1〜5） | 201 `{ id, name, room, careLevel, notes }` |
| PUT | /api/residents/{id} | 必要 | 利用者の編集 | POST と同じ | 200 `{ id, name, room, careLevel, notes }` |
| DELETE | /api/residents/{id} | 必要 | 利用者の削除（その利用者のケア記録も削除） | — | 204 |

### ケア記録（care-records）

| Method | Path | ログイン | What it does | Request | Response |
| --- | --- | --- | --- | --- | --- |
| GET | /api/care-records | 必要 | ケア記録の一覧（記録日時の新しい順、1ページ20件）。日付とシフトで絞り込める | クエリ `page`、`date`（任意、`YYYY-MM-DD`）、`shift`（任意） | `{ items: [{ id, residentId, residentName, recordedAt, shift, content, createdByName }], page, totalPages, totalItems }` |
| POST | /api/care-records | 必要 | ケア記録の登録 | `{ residentId, recordedAt, shift, content }`（すべて必須、content 1000文字まで） | 201 `{ id, residentId, residentName, recordedAt, shift, content, createdByName }` |
| PUT | /api/care-records/{id} | 必要 | ケア記録の編集 | POST と同じ | 200 同上 |
| DELETE | /api/care-records/{id} | 必要 | ケア記録の削除 | — | 204 |

### 申し送り（handovers）

| Method | Path | ログイン | What it does | Request | Response |
| --- | --- | --- | --- | --- | --- |
| POST | /api/handovers/generate | 必要 | **AI を呼ぶ API。** 選んだ日付・シフトのケア記録を利用者ごとにまとめて AI に送り、申し送り文と抜け漏れの指摘を作る。**保存はしない。** 記録が0件なら AI を呼ばず 422（「対象の記録がありません」）。AI の呼び出しに失敗したら 502（エラーメッセージ） | `{ date, shift }`（どちらも必須） | 200 `{ body, missingItems: ["佐藤 花子さん：睡眠、服薬の記録がありません。", "..."] }` |
| POST | /api/handovers | 必要 | 職員が確認・修正した申し送りを保存する。`createdBy` はログイン中の職員 | `{ date, shift, body, missingItems }`（body 必須800文字まで、missingItems は文字列の配列） | 201 `{ id, date, shift, body, missingItems, createdByName, createdAt, updatedAt }` |
| POST | /api/handovers/translate | 必要 | **AI を呼ぶ API。** 申し送りの本文と抜け漏れの指摘を、参考のために英語（`en`）かベトナム語（`vi`）に翻訳する。**何も保存しない。** 原文（日本語）が正式な記録。AI の呼び出しに失敗したら 502、タイムアウトは 504（固定メッセージ） | `{ body, missingItems, lang }`（body 必須800文字まで、lang は `en` か `vi`） | 200 `{ body, missingItems }` |
| POST | /api/translate/texts | 必要 | **AI を呼ぶ API。** 画面に出す文（1画面分。最大100件、各1000文字まで）を、参考のために英語（`en`）かベトナム語（`vi`）にまとめて翻訳する。入力と同じ件数・同じ順番で返す。同じ文は `translation_cache` に覚えておき、2回目からは AI を呼ばない。**元のデータは変えない。** 失敗したら 502、タイムアウトは 504（固定メッセージ） | `{ texts, lang }`（lang は `en` か `vi`） | 200 `{ texts }` |
| GET | /api/handovers | 必要 | 保存した申し送りの履歴（対象日の新しい順、同じ日は作成日時の新しい順、1ページ20件）。他の職員が作ったものも含む | クエリ `page` | `{ items: [{ id, date, shift, createdByName, createdAt, excerpt }], page, totalPages, totalItems }`（`excerpt` は本文の先頭100文字。改行は空白にし、長ければ「…」をつける） |
| GET | /api/handovers/{id} | 必要 | 申し送りの詳細（本文と抜け漏れの指摘） | — | 200 `{ id, date, shift, body, missingItems, createdByName, createdAt, updatedAt }` |
| PUT | /api/handovers/{id} | 必要 | 保存済みの申し送りの本文を編集する。`missingItems` は変更しない | `{ body }`（必須800文字まで） | 200 詳細と同じ |
| DELETE | /api/handovers/{id} | 必要 | 申し送りの削除 | — | 204 |

補足：`missingItems` は API では文字列の配列で扱い、`handovers.missing_items` には改行でつないだ1つの text として保存する。

## 画面（6つ）

画面上部のメニュー（利用者一覧・ケア記録・申し送り作成・申し送り履歴・ログアウト）は、ログイン後の全画面に出す。ログインしていない状態でログイン・新規登録以外の画面を開くと、ログイン画面に移る。

| 画面 | パス | 見えるもの | 使う API |
| --- | --- | --- | --- |
| ログイン | /login | メールアドレス欄、パスワード欄、ログインボタン、新規登録へのリンク。失敗時はエラーメッセージ | GET /api/csrf、POST /api/auth/login |
| 新規登録 | /register | 職員名欄、メールアドレス欄、パスワード欄、登録ボタン、ログインへのリンク。メール重複・未入力などのエラーメッセージ | GET /api/csrf、POST /api/auth/register |
| 利用者一覧 | /residents | 利用者の一覧（氏名〈仮名〉、居室、要介護度、注意事項）、1ページ20件のページ送り、新規登録ボタン、登録・編集フォーム（氏名必須50文字まで、注意事項200文字まで。項目ごとのエラー表示）、各行の編集・削除ボタン、削除の確認ダイアログ、メニュー、架空データの注意書き | GET /api/auth/me、POST /api/auth/logout、GET・POST /api/residents、PUT・DELETE /api/residents/{id} |
| ケア記録の登録・一覧 | /care-records | 入力欄（利用者の選択、日時、シフト、記録テキスト〈必須1000文字まで〉）、登録ボタン、記録の一覧（新しい順、1ページ20件）、日付とシフトでの絞り込みと絞り込みボタン、各行の編集・削除ボタン、削除の確認ダイアログ、架空データの注意書き | GET /api/residents/all、GET・POST /api/care-records、PUT・DELETE /api/care-records/{id} |
| 申し送り作成（AI） | /handovers/new | 日付の選択、シフトの選択、「申し送りを作る」ボタン（作成中は「作成中」と表示してボタンを押せなくする）、作成後は申し送り文（編集できる入力欄）と記録の抜け漏れの指摘の一覧、「保存」ボタン、「破棄」ボタン。記録が0件のときは「対象の記録がありません」、AI の失敗時はエラーメッセージ（入力済みのデータは残し、もう一度押せる） | POST /api/handovers/generate、POST /api/handovers |
| 申し送り履歴・詳細 | /handovers（一覧）、/handovers/{id}（詳細） | 一覧：保存した申し送り（日付、シフト、作成した職員、新しい順、1ページ20件）、各行の詳細ボタン。詳細：本文と抜け漏れの指摘、編集ボタン（本文の編集と保存）、削除ボタン、削除の確認ダイアログ | GET /api/handovers、GET・PUT・DELETE /api/handovers/{id} |

## 要件との対応の確認

| 要件（何をするか・動作） | API | 画面 |
| --- | --- | --- |
| 新規登録・ログイン・ログアウト | /api/auth/register、/api/auth/login、/api/auth/logout | 新規登録、ログイン、メニュー |
| ログインしていないときはログイン画面に移る | すべての API が 401 を返す（`/api/auth/me` で確認） | 全画面 |
| 利用者の登録・一覧・編集・削除 | /api/residents 系 | 利用者一覧 |
| ケア記録の登録・一覧・編集・削除、日付・シフトでの絞り込み | /api/care-records 系、/api/residents/all | ケア記録の登録・一覧 |
| 日付とシフトを選んで AI が申し送り文と抜け漏れの指摘を作る | POST /api/handovers/generate | 申し送り作成（AI） |
| 確認・修正してから保存、破棄 | POST /api/handovers（破棄は API なし） | 申し送り作成（AI） |
| 保存した申し送りの履歴・詳細・編集・削除（他の職員のものも見られる） | /api/handovers 系 | 申し送り履歴・詳細 |
| 入力エラーの表示、AI 失敗時のエラー表示 | 400（項目ごとのエラー）、422、502 | 各画面 |
| 架空データの注意書き | — | 利用者一覧、ケア記録、申し送り作成 |
