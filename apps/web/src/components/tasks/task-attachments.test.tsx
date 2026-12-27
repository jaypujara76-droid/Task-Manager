import { beforeEach, describe, expect, it, vi } from "vitest";

import { render, screen, within } from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { TaskAttachments } from "./task-attachments";

const TASK_ID = 18;

const mocks = vi.hoisted(() => ({
  attachmentUpload: vi.fn(),
  attachmentList: vi.fn(),
}));

vi.mock("./attachment-upload", () => ({
  AttachmentUpload: ({ taskId }: { taskId: number }) => {
    mocks.attachmentUpload(taskId);

    return (
      <div data-testid="attachment-upload">
        <label>
          Mock file selection
          <input type="text" />
        </label>
      </div>
    );
  },
}));

vi.mock("./attachment-list", () => ({
  AttachmentList: ({ taskId }: { taskId: number }) => {
    mocks.attachmentList(taskId);

    return <div data-testid="attachment-list">Attachments for task {taskId}</div>;
  },
}));

function getToggleButton() {
  return screen.getByRole("button", {
    name: /^attachments$/i,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});
describe("TaskAttachments initial rendering", () => {
  it("renders the attachments toggle button", () => {
    render(<TaskAttachments taskId={TASK_ID} />);

    expect(getToggleButton()).toBeInTheDocument();
  });

  it("is collapsed initially", () => {
    render(<TaskAttachments taskId={TASK_ID} />);

    expect(getToggleButton()).toHaveAttribute("aria-expanded", "false");
  });

  it("does not mount the upload component initially", () => {
    render(<TaskAttachments taskId={TASK_ID} />);

    expect(screen.queryByTestId("attachment-upload")).not.toBeInTheDocument();

    expect(mocks.attachmentUpload).not.toHaveBeenCalled();
  });

  it("does not mount the list component initially", () => {
    render(<TaskAttachments taskId={TASK_ID} />);

    expect(screen.queryByTestId("attachment-list")).not.toBeInTheDocument();

    expect(mocks.attachmentList).not.toHaveBeenCalled();
  });
});
describe("TaskAttachments expansion and collapse", () => {
  it("expands when the toggle button is clicked", async () => {
    const user = userEvent.setup();

    render(<TaskAttachments taskId={TASK_ID} />);

    await user.click(getToggleButton());

    expect(getToggleButton()).toHaveAttribute("aria-expanded", "true");

    expect(screen.getByTestId("attachment-upload")).toBeVisible();

    expect(screen.getByTestId("attachment-list")).toBeVisible();
  });

  it("passes the correct task ID to both child components", async () => {
    const user = userEvent.setup();

    render(<TaskAttachments taskId={TASK_ID} />);

    await user.click(getToggleButton());

    expect(mocks.attachmentUpload).toHaveBeenCalledWith(TASK_ID);

    expect(mocks.attachmentList).toHaveBeenCalledWith(TASK_ID);
  });

  it("collapses when the toggle button is clicked again", async () => {
    const user = userEvent.setup();

    render(<TaskAttachments taskId={TASK_ID} />);

    await user.click(getToggleButton());

    await user.click(getToggleButton());

    expect(getToggleButton()).toHaveAttribute("aria-expanded", "false");

    expect(screen.getByTestId("attachment-upload")).not.toBeVisible();

    expect(screen.getByTestId("attachment-list")).not.toBeVisible();
  });

  it("keeps child components mounted after collapsing", async () => {
    const user = userEvent.setup();

    render(<TaskAttachments taskId={TASK_ID} />);

    await user.click(getToggleButton());

    const uploadComponent = screen.getByTestId("attachment-upload");

    const listComponent = screen.getByTestId("attachment-list");

    await user.click(getToggleButton());

    expect(uploadComponent).toBeInTheDocument();

    expect(listComponent).toBeInTheDocument();

    expect(screen.getByTestId("attachment-upload")).toBe(uploadComponent);

    expect(screen.getByTestId("attachment-list")).toBe(listComponent);
  });

  it("displays the child components again after reopening", async () => {
    const user = userEvent.setup();

    render(<TaskAttachments taskId={TASK_ID} />);

    await user.click(getToggleButton());
    await user.click(getToggleButton());
    await user.click(getToggleButton());

    expect(getToggleButton()).toHaveAttribute("aria-expanded", "true");

    expect(screen.getByTestId("attachment-upload")).toBeVisible();

    expect(screen.getByTestId("attachment-list")).toBeVisible();
  });

  it("preserves child input state after collapsing and reopening", async () => {
    const user = userEvent.setup();

    render(<TaskAttachments taskId={TASK_ID} />);

    await user.click(getToggleButton());

    const input = screen.getByRole("textbox", {
      name: "Mock file selection",
    });

    await user.type(input, "selected-file.png");

    await user.click(getToggleButton());

    expect(input).not.toBeVisible();

    await user.click(getToggleButton());

    expect(input).toBeVisible();

    expect(input).toHaveValue("selected-file.png");

    expect(
      screen.getByRole("textbox", {
        name: "Mock file selection",
      }),
    ).toBe(input);
  });
});
describe("TaskAttachments accessibility", () => {
  it("associates the toggle button with its panel", () => {
    render(<TaskAttachments taskId={TASK_ID} />);

    const panelId = getToggleButton().getAttribute("aria-controls");

    expect(panelId).toBeTruthy();

    const panel = document.getElementById(panelId ?? "");

    expect(panel).toBeInTheDocument();

    expect(panel).toHaveAttribute("hidden");
  });

  it("removes the hidden attribute when expanded", async () => {
    const user = userEvent.setup();

    render(<TaskAttachments taskId={TASK_ID} />);

    const panelId = getToggleButton().getAttribute("aria-controls");

    const panel = document.getElementById(panelId ?? "");

    await user.click(getToggleButton());

    expect(panel).not.toHaveAttribute("hidden");

    await user.click(getToggleButton());

    expect(panel).toHaveAttribute("hidden");
  });

  it("supports keyboard navigation and expansion", async () => {
    const user = userEvent.setup();

    render(<TaskAttachments taskId={TASK_ID} />);

    await user.tab();

    expect(getToggleButton()).toHaveFocus();

    await user.keyboard("{Enter}");

    expect(getToggleButton()).toHaveAttribute("aria-expanded", "true");

    await user.keyboard("{Enter}");

    expect(getToggleButton()).toHaveAttribute("aria-expanded", "false");
  });

  it("generates unique panel IDs for different tasks", () => {
    render(
      <>
        <TaskAttachments taskId={18} />
        <TaskAttachments taskId={19} />
      </>,
    );

    const buttons = screen.getAllByRole("button", {
      name: /^attachments$/i,
    });

    expect(buttons).toHaveLength(2);

    const panelIds = buttons.map((button) => button.getAttribute("aria-controls"));

    expect(panelIds.every(Boolean)).toBe(true);

    expect(new Set(panelIds).size).toBe(2);
  });
});
describe("TaskAttachments task isolation", () => {
  it("expands one task without expanding another task", async () => {
    const user = userEvent.setup();

    render(
      <>
        <div data-testid="task-18">
          <TaskAttachments taskId={18} />
        </div>

        <div data-testid="task-19">
          <TaskAttachments taskId={19} />
        </div>
      </>,
    );

    const firstTask = within(screen.getByTestId("task-18"));

    const secondTask = within(screen.getByTestId("task-19"));

    const firstToggle = firstTask.getByRole("button", {
      name: /^attachments$/i,
    });

    const secondToggle = secondTask.getByRole("button", {
      name: /^attachments$/i,
    });

    await user.click(firstToggle);

    expect(firstToggle).toHaveAttribute("aria-expanded", "true");

    expect(secondToggle).toHaveAttribute("aria-expanded", "false");

    expect(firstTask.getByTestId("attachment-list")).toBeVisible();

    expect(secondTask.queryByTestId("attachment-list")).not.toBeInTheDocument();

    expect(mocks.attachmentList).toHaveBeenCalledWith(18);

    expect(mocks.attachmentList).not.toHaveBeenCalledWith(19);
  });

  it("maintains independent attachment panels for each task", async () => {
    const user = userEvent.setup();

    render(
      <>
        <div data-testid="task-18">
          <TaskAttachments taskId={18} />
        </div>

        <div data-testid="task-19">
          <TaskAttachments taskId={19} />
        </div>
      </>,
    );

    const firstTask = within(screen.getByTestId("task-18"));

    const secondTask = within(screen.getByTestId("task-19"));

    const firstToggle = firstTask.getByRole("button", {
      name: /^attachments$/i,
    });

    const secondToggle = secondTask.getByRole("button", {
      name: /^attachments$/i,
    });

    await user.click(firstToggle);
    await user.click(secondToggle);

    expect(firstTask.getByText("Attachments for task 18")).toBeVisible();

    expect(secondTask.getByText("Attachments for task 19")).toBeVisible();

    await user.click(firstToggle);

    expect(firstTask.getByTestId("attachment-list")).not.toBeVisible();

    expect(secondTask.getByTestId("attachment-list")).toBeVisible();

    expect(secondToggle).toHaveAttribute("aria-expanded", "true");
  });
});
