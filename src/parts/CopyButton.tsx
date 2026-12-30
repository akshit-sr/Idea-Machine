import { useEffect, useState } from "react";

export function CopyButton({ text, children, className = "soft-button", disabled }: { text: string; children: string; className?: string; disabled?: boolean }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const id = setTimeout(() => setState("idle"), 1800);
    return () => clearTimeout(id);
  }, [state]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  };
  // The resting label stays in place underneath, so the button never changes width.
  return (
    <button type="button" className={`copy ${className}`} data-state={state} onClick={copy} disabled={disabled}>
      <span className="copy-rest">{children}</span>
      <span className="copy-said" role="status">
        {state === "copied" ? "Copied" : state === "failed" ? "Couldn't copy" : ""}
      </span>
    </button>
  );
}
