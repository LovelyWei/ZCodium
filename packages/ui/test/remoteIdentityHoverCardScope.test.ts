// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RemoteIdentityHoverCard } from "@/project-sidebar/RemoteIdentityHoverCard.js";

vi.mock("@/i18n/IntlProvider.js", () => ({
  useZCodeIntl: () => ({
    intl: { formatMessage: ({ id }: { id: string }) => id },
  }),
}));

vi.mock("@/project-sidebar/RemoteConnectionProgressSection.js", () => ({
  RemoteConnectionProgressSection: () =>
    createElement("div", { "data-testid": "remote-connection-progress" }),
}));

const host = {
  id: "remote:server:qa",
  membershipId: "member-1",
  kind: "ssh",
  connectionStatus: "online",
  target: { kind: "ssh", host: "remote.example.com", username: "dev" },
} as never;

function renderIdentityHoverCard(anchorToMenu = false) {
  return render(
    createElement(
      RemoteIdentityHoverCard,
      {
        host,
        title: "Remote project",
        projectName: "Remote project",
        paths: ["/remote/project"],
        anchorToMenu,
      },
      createElement("button", { type: "button" }, "remote-project-row"),
    ),
  );
}

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("RemoteIdentityHoverCard scope", () => {
  it("远程项目行存在有效 Host 时不会因 HoverCardPortal 丢失 scope 崩溃", () => {
    renderIdentityHoverCard();
    expect(screen.getByText("remote-project-row")).toBeTruthy();
  });

  it("展开后身份详情仍可通过 Portal 渲染", () => {
    vi.useFakeTimers();
    renderIdentityHoverCard();
    fireEvent.pointerEnter(screen.getByText("remote-project-row"));
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(screen.getByTestId("remote-identity-details")).toBeTruthy();
  });

  it("菜单锚点模式沿用同一自定义 scope 展开详情", () => {
    vi.useFakeTimers();
    renderIdentityHoverCard(true);
    fireEvent.pointerEnter(screen.getByText("remote-project-row"));
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(screen.getByTestId("remote-identity-details")).toBeTruthy();
  });
});
