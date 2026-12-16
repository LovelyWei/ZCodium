import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SERVER_HTTP_EXTERNAL_DEPENDENCIES } from "../tsup.config.js";
import { loadBuiltinProviderConfig } from "../../../scripts/builtin-provider-config.mjs";

const rootPackageJson = JSON.parse(
  readFileSync(resolve(import.meta.dirname, "../../../package.json"), "utf8"),
) as { version: string; zcodeCompatibility?: { minCompatibleVersion?: string } };

async function loadServerHttpDefines(appVersion = "") {
  vi.resetModules();
  vi.stubEnv("ZCODE_APP_VERSION", appVersion);
  const { SERVER_HTTP_DEFINES } = await import("../tsup.config.js");
  return SERVER_HTTP_DEFINES;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("server tsup config", () => {
  it("embeds the selected environment's Built-in config used by the HTTP entry", async () => {
    const expected = await loadBuiltinProviderConfig();
    const defines = await loadServerHttpDefines();
    expect(JSON.parse(defines.__ZCODE_BUILTIN_PROVIDER_CONFIG_JSON__)).toBe(expected.content);
    expect(JSON.parse(defines.__ZCODE_ENV__)).toBe(expected.environment);
  });

  it("embeds the package version and compatibility floor by default", async () => {
    const defines = await loadServerHttpDefines();
    expect(JSON.parse(defines.__ZCODE_VERSION__)).toBe(rootPackageJson.version);
    expect(JSON.parse(defines.__ZCODE_MIN_COMPATIBLE_VERSION__)).toBe(
      rootPackageJson.zcodeCompatibility?.minCompatibleVersion ?? rootPackageJson.version,
    );
  });

  it("prefers ZCODE_APP_VERSION for release builds without lifting the compatibility floor", async () => {
    // Bug 原因：上游同步覆盖了此前的 ZCODE_APP_VERSION 注入；fork 发布不改 package.json，
    // server bundle 只读 package.json 会带旧版本，与桌面端和远端 manifest 不一致。
    const defines = await loadServerHttpDefines("1.20.1");
    expect(JSON.parse(defines.__ZCODE_VERSION__)).toBe("1.20.1");
    expect(JSON.parse(defines.__ZCODE_MIN_COMPATIBLE_VERSION__)).toBe(
      rootPackageJson.zcodeCompatibility?.minCompatibleVersion ?? rootPackageJson.version,
    );
  });

  it("externalizes CommonJS multipart dependencies for the ESM HTTP dev bundle", () => {
    expect(SERVER_HTTP_EXTERNAL_DEPENDENCIES).toEqual(
      expect.arrayContaining([
        "axios",
        "form-data",
        "combined-stream",
        "proxy-from-env",
        "follow-redirects",
        "yazl",
        "node-forge",
        "yaml",
      ]),
    );
  });

  it("declares external runtime dependencies in the server package", () => {
    const packageJsonPath = resolve(import.meta.dirname, "../package.json");
    const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf-8")) as {
      dependencies?: Record<string, string>;
    };

    // Bugfix: pnpm 不会把传递依赖暴露给 @zcode/server；HTTP bundle 外置后必须从 server 自身解析。
    expect(Object.keys(packageJson.dependencies ?? {})).toEqual(
      expect.arrayContaining(SERVER_HTTP_EXTERNAL_DEPENDENCIES),
    );
  });
});
