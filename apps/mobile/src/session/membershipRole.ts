import type { ApiClient } from '../api/client';
import type { MembershipRole } from '../payments/voidPayment';

function isRole(role: string): role is MembershipRole {
  return role === 'owner' || role === 'member' || role === 'viewer';
}

function strongest(roles: MembershipRole[]): MembershipRole | null {
  if (roles.includes('owner')) {
    return 'owner';
  }
  if (roles.includes('member')) {
    return 'member';
  }
  if (roles.includes('viewer')) {
    return 'viewer';
  }
  return null;
}

/** The signed-in user's role from membership rows. Owner wins over member, then viewer. */
export function roleFromMemberships(items: unknown[], userId: string | null): MembershipRole | null {
  const roles: MembershipRole[] = [];
  for (const item of items) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const row = item as { role?: unknown; userId?: unknown; status?: unknown };
    if (typeof row.role !== 'string' || !isRole(row.role)) {
      continue;
    }
    if (row.status !== undefined && row.status !== 'active') {
      continue;
    }
    if (typeof row.userId === 'string' && userId && row.userId !== userId) {
      continue;
    }
    roles.push(row.role);
  }
  return strongest(roles);
}

/**
 * Reads the session subject and each property's memberships.
 * Returns null when the API has no role for this user. Never invents one.
 */
export async function loadMembershipRole(
  client: Pick<ApiClient, 'listProperties' | 'listMemberships' | 'readServerSession'>,
): Promise<MembershipRole | null> {
  try {
    const session = await client.readServerSession();
    const properties = await client.listProperties();
    const roles: MembershipRole[] = [];
    for (const property of properties.items) {
      const page = await client.listMemberships(property.id);
      const role = roleFromMemberships(page.items, session.sub);
      if (role) {
        roles.push(role);
      }
    }
    return strongest(roles);
  } catch {
    return null;
  }
}
