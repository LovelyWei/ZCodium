import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadBuiltinProviderConfig } from "../../../scripts/builtin-provider-config.mjs";

const rootPackageJson = JSON.parse(
  readFileSync(resolve(import.meta.dirname, "../../../package.json"), "utf8"),
) as { version: string; zcodeCompatibility?: { minCompatibleVersion?: string } };

async function loadServerCliDefines(appVersion = "") {
  vi.resetModules();
  vi.stubEnv("ZCODE_APP_VERSION", appVersion);
  const { SERVER_CLI_DEFINES } = await import("../tsup.config.js");
  return SERVER_CLI_DEFINES;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("server cli tsup config", () => {
  it("embeds the selected environment's Built-in config used by Server Core", async () => {
    const expected = await loadBuiltinProviderConfig();
    const defines = await loadServerCliDefines();
    expect(JSON.parse(defines.__ZCODE_BUILTIN_PROVIDER_CONFIG_JSON__)).toBe(expected.content);
  });

  it("embeds the product version and the Source Server compatibility floor", async () => {
    const defines = await loadServerCliDefines();
    expect(JSON.parse(defines.__ZCODE_VERSION__)).toBe(rootPackageJson.version);
    // 缺少这个 define 时 shared 的 ZCODE_MIN_COMPATIBLE_VERSION 会回退为产品版本，
    // Desktop 与远端 Server 的兼容性判定就失去了独立的下限。
    expect(JSON.parse(defines.__ZCODE_MIN_COMPATIBLE_VERSION__)).toBe(
      rootPackageJson.zcodeCompatibility?.minCompatibleVersion ?? rootPackageJson.version,
    );
  });

  it("embeds ZCODE_APP_VERSION injected by release builds without lifting the compatibility floor", async () => {
    // Bug 原因：发布 workflow 不改根 package.json，只通过 ZCODE_APP_VERSION 注入 tag 版本；
    // 只读 package.json 会让 Supervisor/Core 自报旧版本，updateHandoff 收敛校验失败。
    const defines = await loadServerCliDefines("1.20.1");
    expect(JSON.parse(defines.__ZCODE_VERSION__)).toBe("1.20.1");
    expect(JSON.parse(defines.__ZCODE_MIN_COMPATIBLE_VERSION__)).toBe(
      rootPackageJson.zcodeCompatibility?.minCompatibleVersion ?? rootPackageJson.version,
    );
  });
});

const execFileAsync = promisify(execFile);
const packageRoot = resolve(import.meta.dirname, "..");
const require = createRequire(import.meta.url);
const tsupCli = join(dirname(require.resolve("tsup/package.json")), "dist/cli-default.js");

it("embeds ZCODE_APP_VERSION in the real ESM Server CLI bundle before handling a version probe", async () => {
  const runtimeDir = await mkdtemp(join(tmpdir(), "zcode-server-bundle-"));
  const releaseVersion = "1.20.1-audit.20261215.test";
  try {
    // Bug 原因：源码测试不会经过真实 ESM 打包，模拟发行包也不会加载真实 services。
    // 必须执行实际 ESM 产物，才能捕获间接依赖 yazl 内的 require("fs") 启动崩溃。
    await execFileAsync(process.execPath, [tsupCli, "--out-dir", runtimeDir, "--silent"], {
      cwd: packageRoot,
      env: { ...process.env, ZCODE_APP_VERSION: releaseVersion },
      timeout: 25_000,
    });
    await writeFile(join(runtimeDir, "package.json"), '{"type":"module"}\n', "utf8");
    await symlink(
      resolve(packageRoot, "../../node_modules"),
      join(runtimeDir, "node_modules"),
      process.platform === "win32" ? "junction" : "dir",
    );
    const { stdout } = await execFileAsync(
      process.execPath,
      [join(runtimeDir, "server-cli.js"), "--version", "--json"],
      {
        cwd: runtimeDir,
        // 不继承测试加载器；发行入口需要依靠 Node 自身的模块加载规则启动。
        // 清空运行时 ZCODE_APP_VERSION，确认版本来自编译期注入而不是环境变量。
        env: { ...process.env, NODE_OPTIONS: "", ZCODE_APP_VERSION: "" },
        timeout: 10_000,
      },
    );
    expect(JSON.parse(stdout)).toEqual({
      product: "zcode-server",
      version: releaseVersion,
    });
  } finally {
    await rm(runtimeDir, { recursive: true, force: true });
  }
}, 45_000);
