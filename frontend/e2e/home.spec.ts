import { expect, test } from "@playwright/test";

// 発表で見せる操作を通すテスト。「登録 → 利用者の登録・一覧 → ケア記録の登録・一覧 → 申し送りを作る（AI）・保存 → ログアウト」
test("登録して記録を入れ、申し送りを作って保存し、ログアウトできる", async ({ page }) => {
  const stamp = Date.now();
  const email = `e2e-${stamp}@example.com`;
  // テスト用の DB には前の実行のデータが残るので、名前と記録は毎回変える
  const residentName = `E2Eテスト${stamp}`;
  const recordText = `E2Eテスト：昼食を全量食べた（${stamp}）`;

  await page.goto("/");
  await page.getByRole("button", { name: "はじめての人は、登録へ" }).click();
  await page.getByLabel("名前").fill("E2E テスト");
  await page.getByLabel("メールアドレス").fill(email);
  await page.getByLabel("パスワード（8文字以上）").fill("password-1234");
  await page.getByRole("button", { name: "登録する" }).click();

  await expect(page.getByText("E2E テスト さんがログインしています。")).toBeVisible();

  await page.getByRole("link", { name: "利用者一覧" }).click();
  await page.getByLabel("氏名（仮名）").fill(residentName);
  await page.getByLabel("居室").fill("201号室");
  await page.getByLabel("要介護度").selectOption("3");
  await page.getByLabel("注意事項").fill("E2Eテスト用の架空データ");
  await page.getByRole("button", { name: "登録する" }).click();
  await expect(page.getByText(residentName)).toBeVisible();

  await page.getByRole("link", { name: "ケア記録" }).click();
  await page
    .getByLabel("利用者", { exact: true })
    .selectOption({ label: `${residentName}（201号室）` });
  await page.getByLabel("シフト", { exact: true }).selectOption("DAY");
  await page.getByLabel("記録テキスト").fill(recordText);
  await page.getByRole("button", { name: "登録する" }).click();
  // 登録が終わる（入力欄が空になる）のを待つ。終わると絞り込みの入力も消えるため
  await expect(page.getByLabel("記録テキスト")).toHaveValue("");
  // テスト用の DB には他のテストの記録も入っているので、今日の日付で絞り込んでから確かめる
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(new Date());
  await page.getByLabel("日付", { exact: true }).fill(today);
  // 登録のあとの一覧の読み込みと重なることがあるので、出るまで絞り込みを押し直す
  await expect(async () => {
    await page.getByRole("button", { name: "絞り込み" }).click();
    await expect(page.getByText(recordText)).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 20_000 });
  await expect(
    page.getByText(new RegExp(`${residentName}　\\d{4}/\\d{2}/\\d{2} \\d{2}:\\d{2}`)),
  ).toBeVisible();

  // AI の機能。E2E は AI_MOCK=true で動くので、HandoverMock の決まった出力が出る
  await page.getByRole("link", { name: "申し送り作成" }).click();
  await page.getByLabel("シフト", { exact: true }).selectOption("DAY");
  await page.getByRole("button", { name: "申し送りを作る" }).click();
  const body = page.getByLabel("申し送り文");
  await expect(body).toHaveValue(/■ 緊急性が高い[\s\S]*■ 重要[\s\S]*■ 変化・その他/);
  await expect(body).toHaveValue(/要観察/);
  await expect(body).toHaveValue(/食事量を確認してください/);
  await expect(page.getByText("佐藤 花子さん：睡眠、服薬の記録がありません。")).toBeVisible();
  await expect(page.getByText("田中 一郎さん：抜け漏れはありません。")).toBeVisible();
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page.getByText("申し送りを保存しました。")).toBeVisible();

  await page.getByRole("button", { name: "ログアウト" }).click();
  await expect(page.getByRole("heading", { name: "ログイン" })).toBeVisible();
});
