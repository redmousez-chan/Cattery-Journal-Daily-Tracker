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
