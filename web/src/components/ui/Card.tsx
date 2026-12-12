import type { ReactNode } from "react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-brand/10 bg-card p-5 ${className}`}>{children}</div>;
}