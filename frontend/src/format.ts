// 日付・日時の表示の形。画面で日付を直接整形せず、ここの関数を使う（日本時間で出す）

const dateTimeFormat = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// "2026-11-21"（API の日付）→ "2026/11/21"。日付の列だけに使う（日時は formatDateTime を使う）
export function formatDate(isoDate: string): string {
  return isoDate.slice(0, 10).replaceAll("-", "/");
}

// API の日時（UTC。例: "2026-11-23T05:30:00Z"）→ 日本時間の "2026/11/23 14:30"
export function formatDateTime(iso: string): string {
  const parts = Object.fromEntries(
    dateTimeFormat.formatToParts(new Date(iso)).map((p) => [p.type, p.value]),
  );
  return `${parts.year}/${parts.month}/${parts.day} ${parts.hour}:${parts.minute}`;
}

// 日本時間の今日（"2026-11-23"）。日付の入力欄の初期値や上限に使う
export function todayInJapan(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(now);
}
