import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ConfirmContext, type ConfirmFn, type ConfirmOptions } from "../../hooks/useConfirm";

interface PendingConfirm {
  options: ConfirmOptions;
  resolve: (answer: boolean) => void;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const confirm = useCallback<ConfirmFn>((options) => {
    return new Promise<boolean>((resolve) => {
      returnFocusRef.current = document.activeElement as HTMLElement | null;
      setPending((prev) => {
        prev?.resolve(false); // มี dialog ค้างอยู่ก่อน → ถือว่ายกเลิกอันเก่า
        return { options, resolve };
      });
    });
  }, []);

  function answer(value: boolean) {
    pending?.resolve(value);
    setPending(null);
    returnFocusRef.current?.focus();
  }

  const answerRef = useRef(answer);
  useEffect(() => {
    answerRef.current = answer;
  });

  const isOpen = pending !== null;
  const danger = pending?.options.danger ?? false;

  useEffect(() => {
    if (!isOpen) return;

    (danger ? cancelRef : confirmRef).current?.focus();

    function onKeyDown(e: KeyboardEvent) {
      e.stopPropagation();

      if (e.key === "Escape") {
        e.preventDefault();
        answerRef.current(false);
        return;
      }

      if (e.key === "Tab") {
        e.preventDefault();
        const next = document.activeElement === cancelRef.current ? confirmRef.current : cancelRef.current;
        next?.focus();
      }
    }

    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [isOpen, danger]);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}

      {pending && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 px-4" onClick={() => answer(false)}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby={pending.options.message ? "confirm-message" : undefined}
            onClick={(e) => e.stopPropagation()}
            className="index-card w-full max-w-sm px-5 pb-4 pt-5 text-ink shadow-2xl"
          >
            <h2 id="confirm-title" className="font-display text-sm font-bold">
              {pending.options.title}
            </h2>
            {pending.options.message && (
              <p id="confirm-message" className="mt-2 text-sm text-ink-soft">
                {pending.options.message}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                ref={cancelRef}
                type="button"
                onClick={() => answer(false)}
                className="rounded-sm px-3 py-1.5 font-display text-[11px] font-bold uppercase tracking-wide text-ink-soft hover:bg-surface-2"
              >
                {pending.options.cancelLabel ?? "Cancel"}
              </button>
              <button
                ref={confirmRef}
                type="button"
                onClick={() => answer(true)}
                className={`rounded-sm px-3 py-1.5 font-display text-[11px] font-bold uppercase tracking-wide ${
                  danger ? "bg-rust text-surface" : "bg-accent text-ink"
                }`}
              >
                {pending.options.confirmLabel ?? "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}