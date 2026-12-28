import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { RefreshAnalyticsButton } from "./refresh-analytics-button";

const { refresh } = vi.hoisted(() => ({
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh,
  }),
}));

describe("RefreshAnalyticsButton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders an accessible refresh button", () => {
    render(<RefreshAnalyticsButton />);

    expect(
      screen.getByRole("button", {
        name: "Refresh analytics",
      }),
    ).toBeEnabled();
  });

  it("refreshes the route when clicked", async () => {
    const user = userEvent.setup();

    render(<RefreshAnalyticsButton />);

    await user.click(
      screen.getByRole("button", {
        name: "Refresh analytics",
      }),
    );

    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
