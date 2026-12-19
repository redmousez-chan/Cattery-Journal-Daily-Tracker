# Cattery Journal — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants & Relationship Mapping
- **Master Source of Truth**: Firebase Authentication (`request.auth.uid` with `request.auth.token.email_verified == true`).
- **Collection `/userSync/{userId}`**:
  - Strictly single-owner private cloud backup document.
  - Document ID `{userId}` MUST pass `isValidId(userId)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars) AND strictly equal `request.auth.uid`.
  - No cross-user read, no collection listing (`allow list: if false`), no PII leakage across accounts.
  - Every write (`create` and `update`) MUST pass `isValidUserSyncSnapshot(incoming(), userId)`.
  - `ownerId` and `createdAt` are immutable after creation; `updatedAt` MUST equal `request.time`.
  - Default-deny catch-all rule (`match /{document=**} { allow read, write: if false; }`) blocks every other collection/document including `/test/connection`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Read**: Anonymous client calls `getDoc(doc(db, 'userSync', 'alice'))` -> DENIED.
2. **Cross-User Read (PII/Data Leak)**: Authenticated `bob` calls `getDoc(doc(db, 'userSync', 'alice'))` -> DENIED.
3. **Collection Listing / Scraping**: Authenticated `alice` calls `getDocs(collection(db, 'userSync'))` -> DENIED (`allow list: if false`).
4. **Unverified Email Spoofing**: Authenticated `alice` with `email_verified: false` tries to create/update `userSync/alice` -> DENIED.
5. **Identity Spoofing on Create**: Authenticated `alice` writes `userSync/alice` with `{ ownerId: 'bob', ... }` -> DENIED.
6. **Shadow Field Injection on Create**: Authenticated `alice` writes `userSync/alice` including extra ghost field `isAdmin: true` -> DENIED (`keys().hasOnly(...)`).
7. **Shadow Field Injection on Update**: Authenticated `alice` updates `userSync/alice` adding `role: 'superuser'` -> DENIED (`affectedKeys().hasOnly(...)`).
8. **Immutable Field Tampering (`createdAt`)**: Authenticated `alice` updates `userSync/alice` changing `createdAt` -> DENIED (`incoming().createdAt == existing().createdAt`).
9. **Immutable Field Tampering (`ownerId`)**: Authenticated `alice` updates `userSync/alice` changing `ownerId` -> DENIED (`incoming().ownerId == existing().ownerId`).
10. **Forged Client Timestamp**: Authenticated `alice` writes `updatedAt: new Date('2099-01-01')` instead of `serverTimestamp()` -> DENIED (`incoming().updatedAt == request.time`).
11. **Oversized String / Value Poisoning**: Authenticated `alice` sets `userName` to a 500-char string or `schemaVersion: 'bad'` -> DENIED (`size() <= 100`, `is int`).
12. **Path Variable ID Poisoning / Unknown Collection**: Authenticated `alice` writes to `/admins/alice` or `/userSync/invalid$id!with.dots` -> DENIED (catch-all deny + `isValidId`).

## 3. Family Space Host Approval Invariants (`/familyRooms/{roomId}` & `joinRequests/{requesterUid}`)
- **Zero-Trust Pending Isolation**: Pending requesters are NEVER added to `familyRooms/{roomId}.memberIds` until the Host (`ownerId`) explicitly approves them. Therefore, pending users receive `PERMISSION_DENIED` on any `get` or `list` of `/familyRooms/{roomId}` and cannot inspect members, shared goals, calendar items, or house lists.
- **No Unilateral Self-Join**: Outsiders (`!(request.auth.uid in existing().memberIds)`) are strictly forbidden from updating `/familyRooms/{roomId}`.
- **Invite-Verified Join Request**: Creating `/familyRooms/{roomId}/joinRequests/{requesterUid}` requires `request.auth.uid == requesterUid`, `status == 'pending'`, and proof that `/familyInvites/{inviteCode}` exists and maps to `roomId` (preventing roomId guessing or spam).
- **Host-Only Listing & Approval**: Only `ownerId` can `list` `joinRequests`, approve a requester into `memberIds`/`members`, or delete another user's request (`reject`). Requesters can only `get` or `delete` (cancel) their own request document.
- **Member Tier Lock**: Approved non-owner members can update shared room state or remove ONLY themselves (`leave`), and cannot add/remove other members or rename the room.
- **Maximum 7 Members Cap & Parity (Host Included)**: `isValidFamilyRoom` strictly caps `memberIds.size() <= 7` and `members.size() <= 7`, and enforces 1-to-1 parity (`memberIds.size() == members.size()` and `members.keys().hasAll(memberIds)`). Attempting to approve an 8th member or desync `members` vs `memberIds` returns `PERMISSION_DENIED`.
- **Full-House Join Request Gate & Profile Integrity**: Creating `/familyRooms/{roomId}/joinRequests/{requesterUid}` requires `exists(/familyRooms/$(roomId))`, `memberIds.size() < 7`, `!(request.auth.uid in memberIds)`, and strict `profile` validation (`profile.uid == requesterUid`, `profile.role == 'member'`, `profile.status == 'pending'`).
- **Owner-Verified Atomic Invite Creation & Quota Sync (`existsAfter` / `getAfter`)**: Creating `/familyInvites/{inviteCode}` requires the target `/familyRooms/{roomId}` to exist (either already present for Host self-heal or created atomically in the same `writeBatch`), be owned by `request.auth.uid`, match `inviteCode`, and match `memberCount == getAfter(/familyRooms/$(roomId)).data.memberIds.size()`. Updating `/familyInvites/{inviteCode}` is restricted to changing ONLY `memberCount` (`int` in `1..7`), allowed ONLY for the room Host or an approved member leaving the room, and MUST satisfy `incoming().memberCount == getAfter(/familyRooms/$(existing().roomId)).data.memberIds.size()`.
- **Non-Owner Self-Role Lock**: Approved non-owner members updating their own profile cannot alter their `uid` or escalate `role` (`incoming().members[uid].role == existing().members[uid].role`).

