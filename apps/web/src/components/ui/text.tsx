import type { ComponentPropsWithoutRef, ElementType } from "react";

type TextVariant = "heading" | "body" | "muted" | "caption";

type TextOwnProps<T extends ElementType> = {
  as?: T;
  variant?: TextVariant;
  className?: string;
};

type TextProps<T extends ElementType> = TextOwnProps<T> &
  Omit<ComponentPropsWithoutRef<NoInfer<T>>, keyof TextOwnProps<T>>;

const variantStyles: Record<TextVariant, string> = {
  heading: "text-lg font-semibold text-slate-900",
  body: "text-base text-slate-700",
  muted: "text-sm text-slate-500",
  caption: "text-xs text-slate-600",
};

export function Text<T extends ElementType = "p">({
  as,
  variant = "body",
  className = "",
  ...props
}: TextProps<T>) {
  const Component = as ?? "p";

  return <Component {...props} className={`${variantStyles[variant]} ${className}`} />;
}
