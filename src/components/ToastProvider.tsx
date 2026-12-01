"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useMemo,
} from "react";

type ToastKind = "success" | "error" | "info";
type ToastAction = { label: string; onClick: () => void };
type ToastItem = { id: number; message: string; kind: ToastKind; action?: ToastAction };
type ToastApi = {
  success: (message: string) => void;
  error: (message: string, action?: ToastAction) => void;
  info: (message: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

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

  const push = useCallback((kind: ToastKind, message: string, action?: ToastAction) => {
    const id = ++nextId.current;
    setItems((current) => [...current.slice(-2), { id, kind, message, action }]);
    timers.current.set(id, setTimeout(() => {
      timers.current.delete(id);
      setItems((current) => current.filter((item) => item.id !== id));
    }, kind === "error" ? 6000 : 4000));
  }, []);

  useEffect(() => () => {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
  }, []);

  const api = useMemo<ToastApi>(() => ({
    success: (message) => push("success", message),
    error: (message, action) => push("error", message, action),
    info: (message) => push("info", message),
  }), [push]);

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
              {item.kind === "success" ? "✓" : item.kind === "error" ? "!" : "i"}
            </span>
            <span className="app-toast-message">{item.message}</span>
            {item.action && <button type="button" className="app-toast-action" onClick={() => { item.action?.onClick(); dismiss(item.id); }}>{item.action.label}</button>}
            <button type="button" aria-label="Dismiss notification" onClick={() => dismiss(item.id)}>×</button>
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
