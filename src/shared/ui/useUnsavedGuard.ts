"use client";
import { useEffect } from "react";
export function useUnsavedGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const unload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    const click = (e: MouseEvent) => {
      const anchor = (e.target as Element).closest("a");
      if (
        anchor &&
        anchor.origin === location.origin &&
        anchor.pathname !== location.pathname &&
        !window.confirm("Leave this form? Unsaved draft fields will be lost.")
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const pop = () => {
      if (
        !window.confirm("Leave this form? Unsaved draft fields will be lost.")
      )
        history.forward();
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", click, true);
    window.addEventListener("popstate", pop);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", click, true);
      window.removeEventListener("popstate", pop);
    };
  }, [dirty]);
}
