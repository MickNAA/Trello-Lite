import { useRef, useState, type KeyboardEvent } from "react";
import type { z } from "zod";

interface InlineEditableProps {
  value: string;
  onSave: (value: string) => void;
  className?: string;
  as?: "input" | "textarea";
  placeholder?: string;
  schema?: z.ZodType<string, string>;
}

export function InlineEditable({ value, onSave, className = "", as = "input", placeholder, schema }: InlineEditableProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);

  function commit() {
    let next: string | null;
    if (schema) {
      const result = schema.safeParse(draft);
      next = result.success ? result.data : null;
    } else {
      next = draft.trim() || null;
    }

    if (next !== null && next !== value) onSave(next);
    else setDraft(value);
    setEditing(false);
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (e.key === "Enter" && as === "input") {
      e.preventDefault();
      commit();
    } else if (e.key === "Escape") {
      setDraft(value);
      setEditing(false);
    }
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => {
          setDraft(value);
          setEditing(true);
          requestAnimationFrame(() => ref.current?.focus());
        }}
        className={`text-left ${className}`}
      >
        {value || <span className="text-ink-soft italic">{placeholder}</span>}
      </button>
    );
  }

  const Field = as === "textarea" ? "textarea" : "input";

  return (
    <Field
      ref={ref as never}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={handleKeyDown}
      placeholder={placeholder}
      className={`w-full resize-none rounded-sm border border-accent bg-white/60 px-1 py-0.5 outline-none ${className}`}
    />
  );
}