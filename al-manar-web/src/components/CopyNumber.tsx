"use client";

import { useState } from "react";

export function CopyNumber({ value, label, done }: { value: string; label: string; done: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <>
      <button
        type="button"
        className="btn"
        onClick={async () => {
          try { await navigator.clipboard.writeText(value); setCopied(true); window.setTimeout(() => setCopied(false), 2500); } catch { setCopied(false); }
        }}
      >
        {copied ? done : label}
      </button>
      <span className="visually-hidden" role="status">{copied ? done : ""}</span>
    </>
  );
}
