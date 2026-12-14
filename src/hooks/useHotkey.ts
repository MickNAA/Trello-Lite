import { useEffect, useRef } from "react";

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

interface HotkeyOptions {
  enabled?: boolean;
  allowInInputs?: boolean;
  mod?: boolean;
}

export function useHotkey(key: string, handler: (e: KeyboardEvent) => void, options: HotkeyOptions = {}) {
  const { enabled = true, allowInInputs = false, mod = false } = options;

  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    if (!enabled) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== key) return;
      const hasMod = e.ctrlKey || e.metaKey;
      if (e.altKey || hasMod !== mod) return;
      if (!allowInInputs && isTypingTarget(e.target)) return;
      handlerRef.current(e);
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [key, enabled, allowInInputs, mod]);
}