"use client";

import {
  createContext,
  useContext,
  useId,
  useState,
  type ReactNode,
  type KeyboardEvent,
} from "react";

type Orientation = "horizontal" | "vertical";

type TabsContextValue<T extends string> = {
  value: T;
  setValue: (value: T) => void;
  orientation: Orientation;
  baseId: string;
};

type CommonRootProps = {
  children: ReactNode;
  orientation?: Orientation;
  className?: string;
};

type TabsRootProps<T extends string> = CommonRootProps &
  (
    | {
        value: T;
        onValueChange: (value: T) => void;
        defaultValue?: never;
      }
    | {
        defaultValue: T;
        value?: never;
        onValueChange?: (value: T) => void;
      }
  );

type TabsListProps = {
  children: ReactNode;
  "aria-label": string;
  className?: string;
};

type TabsTriggerProps<T extends string> = {
  value: T;
  children: ReactNode;
  disabled?: boolean;
  className?: string;
};

type TabsPanelProps<T extends string> = {
  value: T;
  children: ReactNode;
  className?: string;
};

export function createTabs<T extends string>() {
  const TabsContext = createContext<TabsContextValue<T> | null>(null);

  function useTabsContext() {
    const context = useContext(TabsContext);

    if (!context) {
      throw new Error("Tabs components must be used inside Tabs.Root");
    }

    return context;
  }

  function Root({
    children,
    value,
    defaultValue,
    onValueChange,
    orientation = "horizontal",
    className = "",
  }: TabsRootProps<T>) {
    const baseId = useId();

    const [internalValue, setInternalValue] = useState<T>(() => {
      const initialValue = defaultValue ?? value;

      if (initialValue === undefined) {
        throw new Error("Tabs.Root requires either value or defaultValue");
      }

      return initialValue;
    });

    const selectedValue = value ?? internalValue;
    function setValue(nextValue: T) {
      if (nextValue === selectedValue) return;

      if (value === undefined) {
        setInternalValue(nextValue);
      }

      onValueChange?.(nextValue);
    }

    return (
      <TabsContext.Provider
        value={{
          value: selectedValue,
          setValue,
          orientation,
          baseId,
        }}
      >
        <div className={className}>{children}</div>
      </TabsContext.Provider>
    );
  }

  function List({ children, className = "", "aria-label": ariaLabel }: TabsListProps) {
    const { orientation } = useTabsContext();

    function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
      const tabs = Array.from(
        event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)'),
      ).filter((tab) => tab.closest('[role="tablist"]') === event.currentTarget);

      if (tabs.length === 0) return;

      const currentIndex = tabs.findIndex((tab) => tab === document.activeElement);

      if (currentIndex === -1) return;

      const nextKey = orientation === "horizontal" ? "ArrowRight" : "ArrowDown";

      const previousKey = orientation === "horizontal" ? "ArrowLeft" : "ArrowUp";

      let nextIndex: number;

      switch (event.key) {
        case nextKey:
          nextIndex = (currentIndex + 1) % tabs.length;
          break;

        case previousKey:
          nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
          break;

        case "Home":
          nextIndex = 0;
          break;

        case "End":
          nextIndex = tabs.length - 1;
          break;

        default:
          return;
      }

      event.preventDefault();

      const nextTab = tabs[nextIndex];

      if (nextTab) {
        nextTab.focus();
        nextTab.click();
      }
    }

    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        aria-orientation={orientation}
        onKeyDown={handleKeyDown}
        className={`flex gap-2 rounded-xl border border-slate-200 bg-slate-100 p-1.5 ${
          orientation === "vertical" ? "flex-col" : "flex-row flex-wrap"
        } ${className}`}
      >
        {children}
      </div>
    );
  }

  function Trigger({ value, children, disabled = false, className = "" }: TabsTriggerProps<T>) {
    const context = useTabsContext();

    const selected = context.value === value;
    const id = encodeURIComponent(value);

    return (
      <button
        type="button"
        role="tab"
        id={`${context.baseId}-tab-${id}`}
        aria-selected={selected}
        aria-controls={`${context.baseId}-panel-${id}`}
        tabIndex={selected && !disabled ? 0 : -1}
        disabled={disabled}
        onClick={() => context.setValue(value)}
        className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50 ${
          selected
            ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200"
            : "text-slate-600 hover:bg-slate-200 hover:text-slate-900"
        } ${className}`}
      >
        {children}
      </button>
    );
  }

  function Panel({ value, children, className = "" }: TabsPanelProps<T>) {
    const context = useTabsContext();

    const selected = context.value === value;
    const id = encodeURIComponent(value);

    return (
      <div
        role="tabpanel"
        id={`${context.baseId}-panel-${id}`}
        aria-labelledby={`${context.baseId}-tab-${id}`}
        hidden={!selected}
        tabIndex={0}
        className={`mt-4 focus-visible:outline-2
          focus-visible:outline-indigo-600 ${className}`}
      >
        {children}
      </div>
    );
  }

  return {
    Root,
    List,
    Trigger,
    Panel,
  };
}
