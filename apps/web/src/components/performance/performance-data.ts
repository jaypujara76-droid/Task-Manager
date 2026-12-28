export type PerformanceTask = {
  id: number;
  title: string;
  description: string;
  completed: boolean;
  priority: "low" | "medium" | "high";
};

const priorities = ["low", "medium", "high"] as const;

export function generatePerformanceTasks(count = 5000): PerformanceTask[] {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    title: `Task ${index + 1}`,
    description: `Description for performance task ${index + 1}`,
    completed: index % 3 === 0,
    priority: priorities[index % priorities.length]!,
  }));
}
