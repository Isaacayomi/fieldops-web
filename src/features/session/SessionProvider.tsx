"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import type { Session } from "@/domain/model";
import { createServices } from "@/services";
import type { FieldOpsService } from "@/services/contracts";
type PreviewMode = "normal" | "offline" | "error";
type Context = {
  mode: PreviewMode;
  setMode: (mode: PreviewMode) => void;
  session: Session | null;
  service: FieldOpsService;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
};
const SessionContext = createContext<Context | null>(null);
export function SessionProvider({ children }: { children: ReactNode }) {
  const [service] = useState(createServices);
  const [mode, updateMode] = useState<PreviewMode>("normal");
  const [session, setSession] = useState<Session | null>(null);
  return (
    <SessionContext
      value={{
        session,
        service,
        mode,
        setMode: (next) => {
          updateMode(next);
          service.setMode(next);
        },
        signIn: async (email, password) => {
          const nextSession = await service.signIn(email, password);
          service.reset();
          updateMode("normal");
          setSession(nextSession);
        },
        signOut: () => {
          setSession(null);
          service.reset();
          updateMode("normal");
        },
      }}
    >
      {children}
    </SessionContext>
  );
}
export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("Missing session provider");
  return value;
}
