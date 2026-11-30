import type { PropertyResponse } from '../api/contract';
import { loadMembershipRole, roleFromMemberships } from './membershipRole';

const property = {
  id: 'prop-1',
  name: 'Casa',
  propertyType: 'house',
  occupancyStatus: 'owned',
  addressLine: null,
  city: null,
  state: null,
  country: 'MX',
  postalCode: null,
  timezone: 'America/Mexico_City',
  createdAt: '2026-10-29T18:00:00.000Z',
  updatedAt: '2026-10-29T18:00:00.000Z',
} as PropertyResponse;

describe('membership role', () => {
  it('uses the signed-in membership and lets owner win over viewer', () => {
    expect(
      roleFromMemberships(
        [
          { role: 'viewer', userId: 'user-1', status: 'active' },
          { role: 'owner', userId: 'user-2', status: 'active' },
        ],
        'user-1',
      ),
    ).toBe('viewer');
    expect(
      roleFromMemberships(
        [
          { role: 'viewer', userId: 'user-1', status: 'active' },
          { role: 'member', userId: 'user-1', status: 'active' },
        ],
        'user-1',
      ),
    ).toBe('member');
    expect(roleFromMemberships([], 'user-1')).toBeNull();
  });

  it('loads the role from the membership list and does not invent one', async () => {
    const viewer = await loadMembershipRole({
      async readServerSession() {
        return { sub: 'user-1', sid: 'sid-1' };
      },
      async listProperties() {
        return { items: [property] };
      },
      async listMemberships() {
        return { items: [{ role: 'viewer', userId: 'user-1', status: 'active' }] };
      },
    });
    expect(viewer).toBe('viewer');

    const missing = await loadMembershipRole({
      async readServerSession() {
        return { sub: 'user-1', sid: 'sid-1' };
      },
      async listProperties() {
        return { items: [property] };
      },
      async listMemberships() {
        return { items: [] };
      },
    });
    expect(missing).toBeNull();
  });
});
