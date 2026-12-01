// backend/ の Gradle Wrapper を、Windows と Mac のどちらでも同じコマンドで実行する
// 例: node scripts/gradlew.mjs check
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const backendDir = fileURLToPath(new URL("../backend", import.meta.url));
const isWindows = process.platform === "win32";
const command = isWindows ? "gradlew.bat" : "./gradlew";

const result = spawnSync(command, process.argv.slice(2), {
  cwd: backendDir,
  stdio: "inherit",
  shell: isWindows,
});
process.exit(result.status ?? 1);
