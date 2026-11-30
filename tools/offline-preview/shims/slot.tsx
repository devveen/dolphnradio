import { cloneElement, isValidElement, type ReactNode } from "react";
export function Slot({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) {
  if (!isValidElement(children)) return null;
  const child = children as React.ReactElement<Record<string, unknown>>;
  return cloneElement(child, { ...props, ...child.props, className: [props.className, child.props.className].filter(Boolean).join(" ") });
}
