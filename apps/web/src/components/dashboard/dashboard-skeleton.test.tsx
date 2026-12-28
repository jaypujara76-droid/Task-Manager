import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DashboardSkeleton } from "./dashboard-skeleton";
import { AnalyticsSkeleton } from "./analytics-skeleton";

describe("Dashboard loading skeletons", () => {
  it("renders the dashboard loading landmark", () => {
    render(<DashboardSkeleton />);

    expect(
      screen.getByRole("main", {
        name: "Loading dashboard",
      }),
    ).toBeInTheDocument();
  });

  it("announces dashboard loading", () => {
    render(<DashboardSkeleton />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading dashboard. Please wait.");
  });

  it("renders the analytics loading region", () => {
    render(<AnalyticsSkeleton />);

    expect(
      screen.getByRole("region", {
        name: "Loading task analytics",
      }),
    ).toBeInTheDocument();
  });

  it("announces analytics loading", () => {
    render(<AnalyticsSkeleton />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading task analytics.");
  });
});
