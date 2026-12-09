import { useRef, useState, type KeyboardEvent } from "react";
import type { z } from "zod";

interface InlineEditableProps {
  value: string;
  onSave: (value: string) => void;
  className?: string;
  as?: "input" | "textarea";
  placeholder?: string;
  schema?: z.ZodType<string, string>;
  label?: string; // ใช้เป็น aria-label และ tooltip เช่น "Rename board"
}

export function InlineEditable({
  value,
  onSave,
  className = "",
  as = "input",
  placeholder,
  schema,
  label = "Click to edit",
}: InlineEditableProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);

  function commit() {
    let next: string | null;
    if (schema) {
      const result = schema.safeParse(draft);
      next = result.success ? result.data : null;
    } else {
      next = draft.trim() || null; // ไม่มี schema: กฎเดิมคือห้ามว่าง
    }

    if (next !== null && next !== value) onSave(next);
    else setDraft(value);
    setEditing(false);
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (e.key === "Enter" && (as === "input" || e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      commit();
    } else if (e.key === "Escape") {
      e.stopPropagation(); // ยกเลิกการแก้ไขอย่างเดียว ไม่ให้ Esc ไปทำอย่างอื่นต่อ
      setDraft(value);
      setEditing(false);
    }
  }

  if (!editing) {
    return (
      <button
        type="button"
        title={label}
        aria-label={value ? `${label}: ${value}` : label}
        onClick={() => {
          setDraft(value);
          setEditing(true);
          requestAnimationFrame(() => ref.current?.focus());
        }}
        className={`rounded-sm text-left hover:bg-white/5 ${className}`}
      >
        {value || <span className="italic opacity-50">{placeholder}</span>}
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
      rows={as === "textarea" ? 3 : undefined}
      className={`w-full resize-none rounded-sm border border-accent bg-white/90 px-1 py-0.5 text-ink outline-none ${className}`}
    />
  );
}