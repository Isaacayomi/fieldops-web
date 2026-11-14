export type UserRole = "owner" | "manager" | "dispatcher" | "technician";

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
}

export interface OrganizationMembership {
  organizationId: string;
  organizationName: string;
  timezone: string; // e.g. "Africa/Lagos", "America/New_York"
  role: UserRole;
  technicianId?: string; // Present if role is 'technician'
}

export interface Session {
  user: User;
  memberships: readonly OrganizationMembership[];
  activeOrganizationId: string | null;
}

export function activeMembership(
  session: Session | null,
): OrganizationMembership | null {
  return (
    session?.memberships.find(
      (m) => m.organizationId === session.activeOrganizationId,
    ) ?? null
  );
}

export function entryDestination(
  session: Session | null,
): "/sign-in" | "/organizations" | "/today" {
  return !session
    ? "/sign-in"
    : activeMembership(session)
      ? "/today"
      : "/organizations";
}
