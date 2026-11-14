"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";

interface OrganizationContextType {
  activeOrgId: string;
  setActiveOrgId: (orgId: string) => void;
}

const OrganizationContext = createContext<OrganizationContextType | null>(null);

export function OrganizationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [activeOrgId, setActiveOrgId] = useState("org-delta");

  useEffect(() => {
    const saved = localStorage.getItem("fieldops_active_org_id");
    if (saved && (saved === "org-delta" || saved === "org-coast")) {
      setActiveOrgId(saved);
    }
  }, []);

  const handleSetActiveOrg = useCallback((orgId: string) => {
    setActiveOrgId(orgId);
    localStorage.setItem("fieldops_active_org_id", orgId);
  }, []);

  return (
    <OrganizationContext.Provider
      value={{
        activeOrgId,
        setActiveOrgId: handleSetActiveOrg,
      }}
    >
      {children}
    </OrganizationContext.Provider>
  );
}

export function useOrganization() {
  const context = useContext(OrganizationContext);
  if (!context) {
    throw new Error(
      "useOrganization must be used within an OrganizationProvider",
    );
  }
  return context;
}
