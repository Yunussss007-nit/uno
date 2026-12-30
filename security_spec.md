# Security Specification — Baazi Card Club

## 1. Data Invariants
1. **Default Deny**: Every document outside explicitly matched paths is unreadable and unwritable (`match /{document=**} { allow read, write: if false; }`).
2. **Owner-Only Profile Access**: `/users/{userId}` can only be read (`get`), created, and updated by the authenticated, email-verified user whose `request.auth.uid == userId`. Collection `list` and `delete` are strictly forbidden.
3. **Immutable Ownership & Creation Time**: `uid` and `createdAt` cannot be modified after document creation; `createdAt` and `updatedAt` must equal server `request.time`.
4. **Strict Key & Type Enforcement**: Shadow fields (e.g., `role`, `isAdmin`) are rejected via `keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update. All strings enforce `.size()` bounds and numeric counters enforce integer bounds `>= 0 && <= 1000000`.

## 2. The "Dirty Dozen" Attack Payloads
All 12 payloads below MUST evaluate to `PERMISSION_DENIED`:
1. Unauthenticated `get` on `/users/user_1`.
2. Authenticated `list` query on `/users`.
3. Authenticated user `user_2` reading `/users/user_1`.
4. Authenticated user `user_1` with `email_verified: false` creating `/users/user_1`.
5. Creating `/users/user_1` with mismatched `uid: "user_2"`.
6. Creating `/users/user_1` with shadow field `isAdmin: true`.
7. Creating `/users/user_1` with oversized `displayName` (> 64 chars).
8. Creating `/users/user_1` with client-forged `createdAt` != `request.time`.
9. Creating `/users/user_1` with negative `gamesPlayed: -5`.
10. Updating `/users/user_1` to mutate `uid` or `createdAt`.
11. Updating `/users/user_1` with invalid `photoURL` type (integer instead of string).
12. Deleting `/users/user_1` as owner `user_1`.
