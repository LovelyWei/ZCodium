import { describe, expect, it } from "vitest";

const { resolveElectronBuilderUnpackedDirName } = await import("../scripts/bundle.mjs");

describe("electron-builder 下载失败重试清理", () => {
  it("按平台和架构定位上次失败留下的解包目录", () => {
    // Windows 下载 Electron zip 中断后会留下半解压的 win-unpacked；
    // 重试前必须清理，否则 afterExtract 读取 LICENSE.electron.txt 会 ENOENT。
    expect(resolveElectronBuilderUnpackedDirName("win", "x64")).toBe("win-unpacked");
    expect(resolveElectronBuilderUnpackedDirName("win", "arm64")).toBe("win-arm64-unpacked");
    expect(resolveElectronBuilderUnpackedDirName("mac", "arm64")).toBe("mac-arm64");
    expect(resolveElectronBuilderUnpackedDirName("mac", "x64")).toBe("mac");
    expect(resolveElectronBuilderUnpackedDirName("linux", "x64")).toBe("linux-unpacked");
    expect(resolveElectronBuilderUnpackedDirName("linux", "arm64")).toBe("linux-arm64-unpacked");
  });
});
