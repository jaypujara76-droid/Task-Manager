import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { createTabs } from "./tabs";

type TabValue = "all" | "pending" | "completed";

const Tabs = createTabs<TabValue>();

function TestTabs({
  orientation = "horizontal",
  disablePending = false,
}: {
  orientation?: "horizontal" | "vertical";
  disablePending?: boolean;
}) {
  return (
    <Tabs.Root defaultValue="all" orientation={orientation}>
      <Tabs.List aria-label="Task status">
        <Tabs.Trigger value="all">All tasks</Tabs.Trigger>

        <Tabs.Trigger value="pending" disabled={disablePending}>
          Pending tasks
        </Tabs.Trigger>

        <Tabs.Trigger value="completed">Completed tasks</Tabs.Trigger>
      </Tabs.List>

      <Tabs.Panel value="all">All tasks content</Tabs.Panel>

      <Tabs.Panel value="pending">Pending tasks content</Tabs.Panel>

      <Tabs.Panel value="completed">Completed tasks content</Tabs.Panel>
    </Tabs.Root>
  );
}

describe("Tabs", () => {
  it("renders an accessible tablist", () => {
    render(<TestTabs />);

    expect(screen.getByRole("tablist", { name: "Task status" })).toBeInTheDocument();

    expect(screen.getAllByRole("tab")).toHaveLength(3);
  });

  it("selects the default tab", () => {
    render(<TestTabs />);

    expect(screen.getByRole("tab", { name: "All tasks" })).toHaveAttribute("aria-selected", "true");
  });

  it("displays only the selected panel", () => {
    render(<TestTabs />);

    expect(screen.getByText("All tasks content")).toBeVisible();

    expect(screen.getByText("Pending tasks content")).not.toBeVisible();

    expect(screen.getByText("Completed tasks content")).not.toBeVisible();
  });

  it("changes the selected tab when clicked", async () => {
    const user = userEvent.setup();

    render(<TestTabs />);

    await user.click(screen.getByRole("tab", { name: "Pending tasks" }));

    expect(screen.getByRole("tab", { name: "Pending tasks" })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    expect(screen.getByText("Pending tasks content")).toBeVisible();

    expect(screen.getByText("All tasks content")).not.toBeVisible();
  });

  it("connects tabs and panels through ARIA attributes", () => {
    render(<TestTabs />);

    const tab = screen.getByRole("tab", { name: "All tasks" });

    const panel = screen.getByRole("tabpanel", {
      name: "All tasks",
    });

    expect(tab).toHaveAttribute("aria-controls", panel.id);

    expect(panel).toHaveAttribute("aria-labelledby", tab.id);
  });

  it("uses roving tabindex", () => {
    render(<TestTabs />);

    expect(screen.getByRole("tab", { name: "All tasks" })).toHaveAttribute("tabindex", "0");

    expect(screen.getByRole("tab", { name: "Pending tasks" })).toHaveAttribute("tabindex", "-1");
  });

  it("focuses the selected tab using Tab", async () => {
    const user = userEvent.setup();

    render(<TestTabs />);

    await user.tab();

    expect(screen.getByRole("tab", { name: "All tasks" })).toHaveFocus();
  });

  it("navigates using ArrowRight", async () => {
    const user = userEvent.setup();

    render(<TestTabs />);

    await user.tab();
    await user.keyboard("{ArrowRight}");

    const pending = screen.getByRole("tab", {
      name: "Pending tasks",
    });

    expect(pending).toHaveFocus();
    expect(pending).toHaveAttribute("aria-selected", "true");
  });

  it("navigates using ArrowLeft and wraps around", async () => {
    const user = userEvent.setup();

    render(<TestTabs />);

    await user.tab();
    await user.keyboard("{ArrowLeft}");

    expect(screen.getByRole("tab", { name: "Completed tasks" })).toHaveFocus();
  });

  it("wraps from the last tab to the first", async () => {
    const user = userEvent.setup();

    render(<TestTabs />);

    await user.tab();
    await user.keyboard("{End}{ArrowRight}");

    expect(screen.getByRole("tab", { name: "All tasks" })).toHaveFocus();
  });

  it("supports Home and End navigation", async () => {
    const user = userEvent.setup();

    render(<TestTabs />);

    await user.tab();
    await user.keyboard("{End}");

    expect(screen.getByRole("tab", { name: "Completed tasks" })).toHaveFocus();

    await user.keyboard("{Home}");

    expect(screen.getByRole("tab", { name: "All tasks" })).toHaveFocus();
  });

  it("skips disabled tabs during keyboard navigation", async () => {
    const user = userEvent.setup();

    render(<TestTabs disablePending />);

    await user.tab();
    await user.keyboard("{ArrowRight}");

    expect(screen.getByRole("tab", { name: "Pending tasks" })).toBeDisabled();

    expect(screen.getByRole("tab", { name: "Completed tasks" })).toHaveFocus();
  });

  it("does not select a disabled tab when clicked", async () => {
    const user = userEvent.setup();

    render(<TestTabs disablePending />);

    await user.click(screen.getByRole("tab", { name: "Pending tasks" }));

    expect(screen.getByRole("tab", { name: "All tasks" })).toHaveAttribute("aria-selected", "true");
  });

  it("supports vertical keyboard navigation", async () => {
    const user = userEvent.setup();

    render(<TestTabs orientation="vertical" />);

    expect(screen.getByRole("tablist")).toHaveAttribute("aria-orientation", "vertical");

    await user.tab();
    await user.keyboard("{ArrowDown}");

    expect(screen.getByRole("tab", { name: "Pending tasks" })).toHaveFocus();

    await user.keyboard("{ArrowUp}");

    expect(screen.getByRole("tab", { name: "All tasks" })).toHaveFocus();
  });

  it("supports controlled state", async () => {
    const user = userEvent.setup();

    function ControlledTabs() {
      const [value, setValue] = useState<TabValue>("all");

      return (
        <Tabs.Root value={value} onValueChange={setValue}>
          <Tabs.List aria-label="Controlled tabs">
            <Tabs.Trigger value="all">All</Tabs.Trigger>
            <Tabs.Trigger value="pending">Pending</Tabs.Trigger>
          </Tabs.List>

          <Tabs.Panel value="all">All content</Tabs.Panel>

          <Tabs.Panel value="pending">Pending content</Tabs.Panel>
        </Tabs.Root>
      );
    }

    render(<ControlledTabs />);

    await user.click(screen.getByRole("tab", { name: "Pending" }));

    expect(screen.getByText("Pending content")).toBeVisible();
  });

  it("calls onValueChange with the selected value", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    render(
      <Tabs.Root defaultValue="all" onValueChange={onValueChange}>
        <Tabs.List aria-label="Task status">
          <Tabs.Trigger value="all">All</Tabs.Trigger>
          <Tabs.Trigger value="pending">Pending</Tabs.Trigger>
        </Tabs.List>

        <Tabs.Panel value="all">All content</Tabs.Panel>

        <Tabs.Panel value="pending">Pending content</Tabs.Panel>
      </Tabs.Root>,
    );

    await user.click(screen.getByRole("tab", { name: "Pending" }));

    expect(onValueChange).toHaveBeenCalledTimes(1);

    expect(onValueChange).toHaveBeenCalledWith("pending");
  });

  it("generates unique IDs for separate tab groups", () => {
    render(
      <>
        <TestTabs />
        <TestTabs />
      </>,
    );

    const ids = screen.getAllByRole("tab").map((tab) => tab.id);

    expect(new Set(ids).size).toBe(ids.length);
  });
});
