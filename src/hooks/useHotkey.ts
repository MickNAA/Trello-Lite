import { useEffect, useRef } from "react";

//true ถ้าโฟกัสอยู่ในช่องพิมพ์: ตอนพิมพ์ข้อความ กด "n" หรือ "/" ต้องเป็นตัวอักษร ไม่ใช่ shortcut
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

interface HotkeyOptions {
  enabled?: boolean;// ปิดชั่วคราวได้
  allowInInputs?: boolean;// Esc ต้องทำงานได้แม่อยู่ในช่องพิม
}

export function useHotkey(key: string, handler: (e: KeyboardEvent) => void, options: HotkeyOptions = {}) {
  const { enabled = true, allowInInputs = false } = options;

  //เก็บ handler ล่าสุดไว้ใน ref: listener 
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    if (!enabled) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== key) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return; //เช็คว่า Ctrl+n ไม่ทับกับของ browser
      if (!allowInInputs && isTypingTarget(e.target)) return;
      handlerRef.current(e);
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [key, enabled, allowInInputs]);
}