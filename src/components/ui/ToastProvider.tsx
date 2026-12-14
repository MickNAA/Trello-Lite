import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { nanoid } from "nanoid";
import { ToastContext, type ToastApi, type ToastOptions, type ToastType } from "../../hooks/useToast";

interface ToastItem extends ToastOptions {
  id: string;
  type: ToastType;
}

const MAX_VISIBLE = 3;

const ACCENT: Record<ToastType, string> = {
  success: "bg-pine",
  error: "bg-rust",
  info: "bg-slate",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef(new Map<string, number>());

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  const show = useCallback(
    (input: ToastOptions | string) => {
      const options = typeof input === "string" ? { message: input } : input;
      const id = nanoid();
      setToasts((prev) => [...prev, { type: "info" as const, ...options, id }].slice(-MAX_VISIBLE));
      const duration = options.duration ?? (options.action ? 6000 : 3500);
      timersRef.current.set(id, window.setTimeout(() => dismiss(id), duration));
      return id;
    },
    [dismiss]
  );

  const api = useMemo<ToastApi>(
    () => ({
      show,
      dismiss,
      success: (message) => show({ message, type: "success" }),
      error: (message) => show({ message, type: "error" }),
    }),
    [show, dismiss]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  return (
    <ToastContext.Provider value={api}>
      {children}

      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-6 right-6 z-[70] flex w-80 max-w-[calc(100vw-3rem)] flex-col gap-2"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.type === "error" ? "alert" : "status"}
            className="pointer-events-auto flex items-stretch overflow-hidden rounded-md bg-surface text-ink shadow-[0_8px_24px_rgba(0,0,0,0.4)]"
          >
            <span aria-hidden className={`w-1.5 shrink-0 ${ACCENT[t.type]}`} />
            <p className="flex-1 px-3 py-2.5 text-sm">{t.message}</p>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  t.action?.onClick();
                  dismiss(t.id);
                }}
                className="px-3 font-display text-[11px] font-bold uppercase tracking-wide text-accent hover:bg-surface-2"
              >
                {t.action.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="px-2.5 text-xs text-ink-soft hover:bg-surface-2"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
