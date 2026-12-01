"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type ToastKind = "success" | "error" | "info";
type ToastAction = { label: string; onClick: () => void };
type ToastItem = {
  id: number;
  message: string;
  kind: ToastKind;
  action?: ToastAction;
};
type ToastApi = {
  success: (message: string) => void;
  error: (message: string, action?: ToastAction) => void;
  info: (message: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

const TOAST_TITLES: Record<ToastKind, string> = {
  success: "Done",
  error: "Action failed",
  info: "Update",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const push = useCallback(
    (kind: ToastKind, message: string, action?: ToastAction) => {
      const id = ++nextId.current;
      setItems((current) => [
        ...current.slice(-2),
        { id, kind, message, action },
      ]);
      timers.current.set(
        id,
        setTimeout(() => {
          timers.current.delete(id);
          setItems((current) => current.filter((item) => item.id !== id));
        }, kind === "error" ? 6500 : 4000),
      );
    },
    [],
  );

  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
      timers.current.clear();
    },
    [],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (message) => push("success", message),
      error: (message, action) => push("error", message, action),
      info: (message) => push("info", message),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="app-toasts" aria-label="Notifications">
        {items.map((item) => (
          <div
            className={`app-toast app-toast-${item.kind}`}
            key={item.id}
            role={item.kind === "error" ? "alert" : "status"}
            aria-live={item.kind === "error" ? "assertive" : "polite"}
          >
            <span className="app-toast-icon" aria-hidden="true">
              {item.kind === "success" ? (
                <CheckCircle2 size={18} strokeWidth={2} />
              ) : item.kind === "error" ? (
                <AlertCircle size={18} strokeWidth={2} />
              ) : (
                <Info size={18} strokeWidth={2} />
              )}
            </span>
            <span className="app-toast-copy">
              <strong className="app-toast-title">
                {TOAST_TITLES[item.kind]}
              </strong>
              <span className="app-toast-message">{item.message}</span>
            </span>
            <span className="app-toast-controls">
              {item.action && (
                <button
                  type="button"
                  className="app-toast-action"
                  onClick={() => {
                    item.action?.onClick();
                    dismiss(item.id);
                  }}
                >
                  {item.action.label}
                </button>
              )}
              <button
                type="button"
                className="app-toast-dismiss"
                aria-label="Dismiss notification"
                onClick={() => dismiss(item.id)}
              >
                <X size={15} strokeWidth={2} />
              </button>
            </span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const value = useContext(ToastContext);
  if (!value) throw new Error("useToast must be used inside ToastProvider");
  return value;
}
