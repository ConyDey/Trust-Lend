import type { ReactNode } from "react";

type Tone = "success" | "warn" | "neutral";

const tones: Record<Tone, string> = {
  success: "bg-card text-brand",
  warn: "bg-warn-bg text-warn",
  neutral: "bg-black/5 text-text",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}