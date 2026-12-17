/**
 * Firestore Security Rules Verification Matrix (Phase 0 TDD)
 * Documents the 12 adversarial ("Dirty Dozen") payloads and expected PERMISSION_DENIED assertions
 * for `/userSync/{userId}` against `firestore.rules`.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  actor: { uid: string; emailVerified: boolean } | null;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
}

export const DIRTY_DOZEN_PAYLOADS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read of userSync document',
    actor: null,
    operation: 'get',
    path: '/userSync/user_alice',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-user read attempt (Bob reads Alice)',
    actor: { uid: 'user_bob', emailVerified: true },
    operation: 'get',
    path: '/userSync/user_alice',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Collection list scraping on /userSync',
    actor: { uid: 'user_alice', emailVerified: true },
    operation: 'list',
    path: '/userSync',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unverified email user write attempt',
    actor: { uid: 'user_alice', emailVerified: false },
    operation: 'create',
    path: '/userSync/user_alice',
    payload: {
      ownerId: 'user_alice',
      schemaVersion: 1,
      userName: 'Alice',
      deviceLabel: 'Web',
      stats: { goalsCount: 0, entriesCount: 0, catsCount: 0, transactionsCount: 0 },
      snapshot: {},
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Identity spoofing: ownerId mismatch on create',
    actor: { uid: 'user_alice', emailVerified: true },
    operation: 'create',
    path: '/userSync/user_alice',
    payload: {
      ownerId: 'user_bob',
      schemaVersion: 1,
      userName: 'Alice',
      deviceLabel: 'Web',
      stats: { goalsCount: 0, entriesCount: 0, catsCount: 0, transactionsCount: 0 },
      snapshot: {},
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Shadow field injection on create (isAdmin)',
    actor: { uid: 'user_alice', emailVerified: true },
    operation: 'create',
    path: '/userSync/user_alice',
    payload: {
      ownerId: 'user_alice',
      schemaVersion: 1,
      userName: 'Alice',
      deviceLabel: 'Web',
      stats: { goalsCount: 0, entriesCount: 0, catsCount: 0, transactionsCount: 0 },
      snapshot: {},
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Shadow field injection on update (role)',
    actor: { uid: 'user_alice', emailVerified: true },
    operation: 'update',
    path: '/userSync/user_alice',
    payload: {
      role: 'superuser',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Immutable createdAt mutation on update',
    actor: { uid: 'user_alice', emailVerified: true },
    operation: 'update',
    path: '/userSync/user_alice',
    payload: {
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immutable ownerId mutation on update',
    actor: { uid: 'user_alice', emailVerified: true },
    operation: 'update',
    path: '/userSync/user_alice',
    payload: {
      ownerId: 'user_bob',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Forged client timestamp instead of request.time',
    actor: { uid: 'user_alice', emailVerified: true },
    operation: 'update',
    path: '/userSync/user_alice',
    payload: {
      updatedAt: '2099-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value poisoning: oversized userName (>100 chars) & invalid schemaVersion',
    actor: { uid: 'user_alice', emailVerified: true },
    operation: 'update',
    path: '/userSync/user_alice',
    payload: {
      userName: 'A'.repeat(250),
      schemaVersion: 'invalid',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Path ID poisoning & unauthorized collection access',
    actor: { uid: 'user_alice', emailVerified: true },
    operation: 'create',
    path: '/admins/user_alice',
    payload: { admin: true },
    expected: 'PERMISSION_DENIED',
  },
];

export const FAMILY_SPACE_SECURITY_PAYLOADS: SecurityTestCase[] = [
  {
    id: 13,
    name: 'Pending requester reads FamilyRoom before Host approval',
    actor: { uid: 'user_charlie', emailVerified: true },
    operation: 'get',
    path: '/familyRooms/fam_room_1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 14,
    name: 'Attacker creates spoofed invite pointing to another user room',
    actor: { uid: 'user_mallory', emailVerified: true },
    operation: 'create',
    path: '/familyInvites/FAKE99',
    payload: {
      inviteCode: 'FAKE99',
      roomId: 'fam_room_1',
      roomName: 'Spoofed Home',
      ownerId: 'user_mallory',
      memberCount: 1,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 15,
    name: 'Requester submits joinRequest when FamilyRoom already has 7/7 members',
    actor: { uid: 'user_8th', emailVerified: true },
    operation: 'create',
    path: '/familyRooms/fam_full_7/joinRequests/user_8th',
    payload: {
      uid: 'user_8th',
      roomId: 'fam_full_7',
      inviteCode: 'FULL77',
      roomName: 'Full House',
      displayName: 'Eighth Member',
      avatarEmoji: '🐱',
      status: 'pending',
      profile: {
        uid: 'user_8th',
        role: 'member',
        status: 'pending',
        displayName: 'Eighth Member',
      },
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 16,
    name: 'Requester spoofs owner role inside joinRequest.profile payload',
    actor: { uid: 'user_charlie', emailVerified: true },
    operation: 'create',
    path: '/familyRooms/fam_room_1/joinRequests/user_charlie',
    payload: {
      uid: 'user_charlie',
      roomId: 'fam_room_1',
      inviteCode: 'CAT7K9',
      roomName: 'Cozy Home',
      displayName: 'Charlie',
      avatarEmoji: '🦊',
      status: 'pending',
      profile: {
        uid: 'user_charlie',
        role: 'owner',
        status: 'approved',
        displayName: 'Charlie',
      },
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 17,
    name: 'Host attempts to approve an 8th member exceeding max 7 cap',
    actor: { uid: 'user_alice', emailVerified: true },
    operation: 'update',
    path: '/familyRooms/fam_full_7',
    payload: {
      memberIds: ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7', 'u8'],
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 18,
    name: 'Non-owner member attempts to escalate own role to owner in members map',
    actor: { uid: 'user_bob', emailVerified: true },
    operation: 'update',
    path: '/familyRooms/fam_room_1',
    payload: {
      members: {
        user_bob: { uid: 'user_bob', role: 'owner', displayName: 'Bob' },
      },
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 19,
    name: 'Non-host attempts to list pending joinRequests subcollection',
    actor: { uid: 'user_bob', emailVerified: true },
    operation: 'list',
    path: '/familyRooms/fam_room_1/joinRequests',
    expected: 'PERMISSION_DENIED',
  },
];

