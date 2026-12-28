import { describe, expect, it, expectTypeOf } from "vitest";

import { createTabs } from "./tabs";
import { Text } from "./text";

type TaskStatus = "all" | "pending" | "completed";

const TaskTabs = createTabs<TaskStatus>();

describe("Component type safety", () => {
  it("accepts valid generic tab values", () => {
    const trigger = <TaskTabs.Trigger value="pending">Pending</TaskTabs.Trigger>;

    expect(trigger).toBeDefined();
  });

  it("infers the selected value type", () => {
    const root = (
      <TaskTabs.Root
        defaultValue="all"
        onValueChange={(value) => {
          expectTypeOf(value).toEqualTypeOf<TaskStatus>();
        }}
      >
        Content
      </TaskTabs.Root>
    );

    expect(root).toBeDefined();
  });

  it("rejects invalid tab values at compile time", () => {
    // @ts-expect-error Invalid TaskStatus value
    const trigger = <TaskTabs.Trigger value="unknown">Invalid</TaskTabs.Trigger>;

    expect(trigger).toBeDefined();
  });

  it("rejects invalid panel values at compile time", () => {
    // @ts-expect-error Invalid TaskStatus value
    const panel = <TaskTabs.Panel value="unknown">Invalid</TaskTabs.Panel>;

    expect(panel).toBeDefined();
  });

  it("rejects invalid default values at compile time", () => {
    // @ts-expect-error Invalid TaskStatus value
    const root = <TaskTabs.Root defaultValue="unknown">Content</TaskTabs.Root>;

    expect(root).toBeDefined();
  });

  it("rejects controlled and uncontrolled props together", () => {
    const root = (
      // @ts-expect-error Cannot provide value and defaultValue together
      <TaskTabs.Root value="all" defaultValue="pending" onValueChange={() => {}}>
        Content
      </TaskTabs.Root>
    );

    expect(root).toBeDefined();
  });

  it("accepts valid polymorphic properties", () => {
    const link = (
      <Text as="a" href="/dashboard/prisma">
        Dashboard
      </Text>
    );

    expect(link).toBeDefined();
  });

  it("rejects controlled and uncontrolled props together", () => {
    const root = (
      // @ts-expect-error Cannot provide value and defaultValue together
      <TaskTabs.Root value="all" defaultValue="pending" onValueChange={() => {}}>
        Content
      </TaskTabs.Root>
    );

    expect(root).toBeDefined();
  });
});
