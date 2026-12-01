import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, todayInJapan } from "./format";

describe("format", () => {
  it("日付を 2026/11/21 の形にする", () => {
    expect(formatDate("2026-11-21")).toBe("2026/11/21");
  });

  it("UTC の日時を、日本時間の 2026/11/23 14:30 の形にする", () => {
    expect(formatDateTime("2026-11-23T05:30:00Z")).toBe("2026/11/23 14:30");
  });

  it("日本時間で日付が変わる時刻も、日本の日付で出す", () => {
    expect(formatDateTime("2026-11-22T15:05:00Z")).toBe("2026/11/23 00:05");
  });

  it("今日は、日本時間の今日にする", () => {
    // UTC では 11月22日の 20時。日本では 11月23日の 5時
    expect(todayInJapan(new Date("2026-11-22T20:00:00Z"))).toBe("2026-11-23");
  });
});
