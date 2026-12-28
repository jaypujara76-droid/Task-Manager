import { describe, expect, it } from "vitest";

import {
  toLocalDateTimeInput,
  toUtcDateTime,
  formatTaskDueDate,
  getTaskDueStatus,
} from "./task-date";

describe("Task date utilities", () => {
  describe("toLocalDateTimeInput", () => {
    it("returns an empty string for undefined", () => {
      expect(toLocalDateTimeInput(undefined)).toBe("");
    });

    it("returns an empty string for null", () => {
      expect(toLocalDateTimeInput(null)).toBe("");
    });

    it("returns an empty string for invalid dates", () => {
      expect(toLocalDateTimeInput("invalid")).toBe("");
    });

    it("converts UTC to local datetime input format", () => {
      const localDate = new Date(2026, 11, 29, 17, 30);

      expect(toLocalDateTimeInput(localDate.toISOString())).toBe("2026-12-29T17:30");
    });
  });

  describe("toUtcDateTime", () => {
    it("returns null for an empty deadline", () => {
      expect(toUtcDateTime("")).toBeNull();
    });

    it("throws an error for an invalid date", () => {
      expect(() => toUtcDateTime("invalid")).toThrow("Invalid due date");
    });

    it("converts local datetime to UTC", () => {
      const expected = new Date(2026, 11, 29, 17, 30).toISOString();

      expect(toUtcDateTime("2026-12-29T17:30")).toBe(expected);
    });

    it("supports round-trip date conversion", () => {
      const original = "2026-12-29T12:00:00.000Z";

      expect(toUtcDateTime(toLocalDateTimeInput(original))).toBe(original);
    });
  });

  describe("formatTaskDueDate", () => {
    it("formats a valid deadline using the local timezone", () => {
      const value = "2026-12-29T12:00:00.000Z";

      const expected = new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value));

      expect(formatTaskDueDate(value)).toBe(expected);
    });
  });

  describe("getTaskDueStatus", () => {
    const now = Date.parse("2026-12-29T12:00:00.000Z");

    function deadlineAfter(minutes: number) {
      return new Date(now + minutes * 60 * 1000).toISOString();
    }

    it("returns no-deadline for undefined", () => {
      expect(getTaskDueStatus(undefined, false, now)).toBe("no-deadline");
    });

    it("returns no-deadline for null", () => {
      expect(getTaskDueStatus(null, false, now)).toBe("no-deadline");
    });

    it("returns no-deadline for invalid dates", () => {
      expect(getTaskDueStatus("invalid", false, now)).toBe("no-deadline");
    });

    it("returns completed for a completed task", () => {
      expect(getTaskDueStatus(deadlineAfter(15), true, now)).toBe("completed");
    });

    it("returns completed even after the deadline", () => {
      expect(getTaskDueStatus(deadlineAfter(-15), true, now)).toBe("completed");
    });

    it("returns overdue for a past deadline", () => {
      expect(getTaskDueStatus(deadlineAfter(-1), false, now)).toBe("overdue");
    });

    it("returns overdue at the exact deadline", () => {
      expect(getTaskDueStatus(deadlineAfter(0), false, now)).toBe("overdue");
    });

    it("returns due-soon within 30 minutes", () => {
      expect(getTaskDueStatus(deadlineAfter(15), false, now)).toBe("due-soon");
    });

    it("returns due-soon at exactly 30 minutes", () => {
      expect(getTaskDueStatus(deadlineAfter(30), false, now)).toBe("due-soon");
    });

    it("returns upcoming beyond 30 minutes", () => {
      expect(getTaskDueStatus(deadlineAfter(31), false, now)).toBe("upcoming");
    });
  });
});
