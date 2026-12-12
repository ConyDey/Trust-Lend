"use client";

import { useId, type InputHTMLAttributes } from "react";

export function Input({
  label,
  error,
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        className={`rounded-md border bg-white px-3 py-2 text-sm ${error ? "border-red-700" : "border-brand/30"} ${className}`}
        {...props}
      />
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}