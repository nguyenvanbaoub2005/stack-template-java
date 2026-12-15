import { expect, test } from "@playwright/test";

// 発表で見せる操作を通すテスト。今は「登録 → 利用者の登録・一覧 → ケア記録の登録・一覧 → ログアウト」まで
test("登録すると、名前が出て、ログアウトできる", async ({ page }) => {
  const stamp = Date.now();
  const email = `e2e-${stamp}@example.com`;
  // テスト用の DB には前の実行のデータが残り、一覧は1ページ20件なので、登録したものが毎回1ページ目に出るようにする。
  // 利用者は氏名の順なので、実行のたびに小さくなる数字を付けて先頭にする。ケア記録は新しい順なので、遠い未来の日時にする
  const residentName = `!E2E${String(10 ** 13 - stamp)}`;
  const recordText = `E2Eテスト：昼食を全量食べた（${stamp}）`;

  await page.goto("/");
  await page.getByRole("button", { name: "はじめての人は、登録へ" }).click();
  await page.getByLabel("名前").fill("E2E テスト");
  await page.getByLabel("メールアドレス").fill(email);
  await page.getByLabel("パスワード（8文字以上）").fill("password-1234");
  await page.getByRole("button", { name: "登録する" }).click();

  await expect(page.getByText("E2E テスト さんがログインしています。")).toBeVisible();

  // ホームには、使い方の中にも同じ名前のリンクがあるので、メニューの中のリンクを選ぶ
  await page
    .getByRole("navigation", { name: "メニュー" })
    .getByRole("link", { name: "利用者一覧" })
    .click();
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
  await page.getByLabel("日時（日本時間）").fill("2099-12-31T12:00");
  await page.getByLabel("記録テキスト").fill(recordText);
  await page.getByRole("button", { name: "登録する" }).click();
  await expect(page.getByText(recordText)).toBeVisible();
  await expect(
    page.getByText(new RegExp(`${residentName}\\s\\d{4}/\\d{2}/\\d{2} \\d{2}:\\d{2}`)),
  ).toBeVisible();

  await page.getByRole("button", { name: "ログアウト" }).click();
  await expect(page.getByRole("heading", { name: "ログイン" })).toBeVisible();
});
