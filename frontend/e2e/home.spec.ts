import { expect, test } from "@playwright/test";

// 発表で見せる操作を通すテスト。今は「登録 → 利用者の登録・一覧 → ケア記録の登録・一覧 → ログアウト」まで
test("登録すると、名前が出て、ログアウトできる", async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;

  await page.goto("/");
  await page.getByRole("button", { name: "はじめての人は、登録へ" }).click();
  await page.getByLabel("名前").fill("E2E テスト");
  await page.getByLabel("メールアドレス").fill(email);
  await page.getByLabel("パスワード（8文字以上）").fill("password-1234");
  await page.getByRole("button", { name: "登録する" }).click();

  await expect(page.getByText("E2E テスト さんがログインしています。")).toBeVisible();

  await page.getByRole("link", { name: "利用者一覧" }).click();
  await page.getByLabel("氏名（仮名）").fill("E2Eテスト太郎");
  await page.getByLabel("居室").fill("201号室");
  await page.getByLabel("要介護度").selectOption("3");
  await page.getByLabel("注意事項").fill("E2Eテスト用の架空データ");
  await page.getByRole("button", { name: "登録する" }).click();
  await expect(page.getByText("E2Eテスト太郎")).toBeVisible();

  await page.getByRole("link", { name: "ケア記録" }).click();
  await page
    .getByLabel("利用者", { exact: true })
    .selectOption({ label: "E2Eテスト太郎（201号室）" });
  await page.getByLabel("シフト", { exact: true }).selectOption("DAY");
  await page.getByLabel("記録テキスト").fill("E2Eテスト：昼食を全量食べた");
  await page.getByRole("button", { name: "登録する" }).click();
  await expect(page.getByText("E2Eテスト：昼食を全量食べた")).toBeVisible();
  await expect(page.getByText(/E2Eテスト太郎　\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}/)).toBeVisible();

  await page.getByRole("button", { name: "ログアウト" }).click();
  await expect(page.getByRole("heading", { name: "ログイン" })).toBeVisible();
});
