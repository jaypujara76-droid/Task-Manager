import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { Text } from "./text";

describe("Text", () => {
  it("renders a paragraph by default", () => {
    render(<Text>Task description</Text>);

    expect(screen.getByText("Task description").tagName).toBe("P");
  });

  it("renders a heading using the as prop", () => {
    render(
      <Text as="h2" variant="heading">
        Your tasks
      </Text>,
    );

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Your tasks",
      }),
    ).toBeInTheDocument();
  });

  it("renders a span", () => {
    render(
      <Text as="span" variant="caption">
        Completed
      </Text>,
    );

    expect(screen.getByText("Completed").tagName).toBe("SPAN");
  });

  it("supports anchor-specific properties", () => {
    render(
      <Text as="a" href="/dashboard/prisma">
        Dashboard
      </Text>,
    );

    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
      "href",
      "/dashboard/prisma",
    );
  });

  it("applies heading variant styles", () => {
    render(<Text variant="heading">Heading</Text>);

    expect(screen.getByText("Heading")).toHaveClass("font-semibold", "text-slate-900");
  });

  it("applies muted variant styles", () => {
    render(<Text variant="muted">Muted text</Text>);

    expect(screen.getByText("Muted text")).toHaveClass("text-sm", "text-slate-500");
  });

  it("preserves custom class names", () => {
    render(<Text className="mt-4">Custom text</Text>);

    expect(screen.getByText("Custom text")).toHaveClass("mt-4", "text-base");
  });

  it("forwards native HTML attributes", () => {
    render(
      <Text id="description" title="Task information">
        Information
      </Text>,
    );

    const element = screen.getByText("Information");

    expect(element).toHaveAttribute("id", "description");

    expect(element).toHaveAttribute("title", "Task information");
  });
});
