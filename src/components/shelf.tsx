import type { ReactNode } from "react";

export function Shelf({
  label,
  aside,
  children,
}: {
  label: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="shelf-block" aria-label={label}>
      <div className="shelf-head">
        <h2 className="font-serif text-2xl tracking-tight">{label}</h2>
        {aside}
      </div>
      <div className="shelf">{children}</div>
    </section>
  );
}

export function SpineFace({
  index,
  title,
  foot,
}: {
  index?: string;
  title: string;
  foot: string;
}) {
  return (
    <>
      {index ? <span className="spine-index">{index}</span> : <span />}
      <span className="spine-title">{title}</span>
      <span className="spine-foot">{foot}</span>
    </>
  );
}
