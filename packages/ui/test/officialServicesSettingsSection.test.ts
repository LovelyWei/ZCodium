// @vitest-environment jsdom
import { createElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/i18n/IntlProvider.js", () => ({
  useZCodeIntl: () => ({
    intl: {
      formatMessage: ({ id }: { id: string }) => id,
    },
  }),
}));

import { OfficialServicesSettingsSection } from "@/settings/OfficialServicesSection.js";

afterEach(cleanup);

describe("OfficialServicesSettingsSection", () => {
  it("渲染桌面 Context Prompt 开关并回调 onToggle", () => {
    const onToggle = vi.fn();
    render(
      createElement(OfficialServicesSettingsSection, {
        switches: { marketplace: false, clientConfig: false, desktopContextPrompt: true },
        onToggle,
      }),
    );

    const desktopSwitch = screen.getByRole("switch", {
      name: "settings.officialServices.desktopContextPrompt.title",
    });
    expect(desktopSwitch.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(desktopSwitch);
    expect(onToggle).toHaveBeenCalledWith("desktopContextPrompt", false);
  });
});
