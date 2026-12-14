import { createContext, useContext } from "react";

export type ToastType = "success" | "error" | "info";

export interface ToastOptions {
  message: string;
  type?: ToastType;
  action?: { label: string; onClick: () => void };
  duration?: number;
}

export interface ToastApi {
  show: (options: ToastOptions | string) => string;
  success: (message: string) => string;
  error: (message: string) => string;
  dismiss: (id: string) => void;
}

export const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const toast = useContext(ToastContext);
  if (!toast) throw new Error("useToast must be used inside <ToastProvider>");
  return toast;
}
