# Security Specification — MülkYönet Firestore Rules

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections belongs strictly to `userId` (`ownerId == request.auth.uid`).
2. Every read, list, create, update, and delete operation requires `request.auth != null && request.auth.token.email_verified == true && request.auth.uid == userId`.
3. No unauthenticated or cross-user read/write/list is permitted anywhere in the database (default-deny catch-all at root).
4. A `PromissoryNote` cannot be created unless `propertyId` matches `^[a-zA-Z0-9_\-]+$` and the referenced property document exists under `/users/{userId}/properties/{propertyId}`.
5. `ownerId` and `createdAt` are immutable on update; `createdAt` must equal `request.time` on create; `updatedAt` must equal `request.time` on both create and update.
6. All strings have explicit `.size()` bounds and all arrays (`payments <= 120`, `fixtures <= 50`, `expenses <= 100`, `paymentsSnapshot <= 120`, `notesSnapshot <= 50`) are strictly bounded with first-element type checks when non-empty.
7. Shadow/extra fields are strictly forbidden via `hasOnly` on create and `affectedKeys().hasOnly(...)` on update.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated read**: `GET /users/uidA/properties/M-1` with `auth = null`.
2. **Cross-user get (PII leak)**: `GET /users/uidA/properties/M-1` with `auth = uidB (verified)`.
3. **Cross-user list scrape**: `LIST /users/uidA/notes` with `auth = uidB (verified)`.
4. **Unverified email write**: `CREATE /users/uidA/properties/M-1` with `email_verified = false`.
5. **Owner spoofing on create**: `CREATE /users/uidA/properties/M-1` with `{ ownerId: "uidB", ... }`.
6. **Shadow/ghost field on create**: `CREATE /users/uidA/properties/M-1` with extra `{ isAdmin: true }`.
7. **Shadow field on update**: `UPDATE /users/uidA/properties/M-1` with extra `{ secretFlag: 1 }`.
8. **Immutable `createdAt` tamper**: `UPDATE /users/uidA/notes/SNT-1` modifying `createdAt`.
9. **Client-forged `updatedAt`**: `UPDATE /users/uidA/notes/SNT-1` with `updatedAt: "2099-01-01T00:00:00Z"`.
10. **Invalid enum value poisoning**: `CREATE /users/uidA/notes/SNT-1` with `{ status: "HACKED" }`.
11. **Oversized string / ID poisoning**: `CREATE /users/uidA/properties/bad$id!space` or `name` > 100 chars.
12. **Orphaned note reference**: `CREATE /users/uidA/notes/SNT-99` with non-existent `propertyId: "M-NONEXISTENT"`.

## 3. Red Team Audit Summary
- **Identity Spoofing**: Blocked by `isVerifiedOwner(userId)` and `data.ownerId == request.auth.uid` on both create and immutable check on update.
- **Email Spoofing**: Blocked because `request.auth.token.email_verified == true` is mandated unconditionally in `isVerifiedOwner`.
- **PII Isolation**: User profile, tenant phone numbers, addresses, and ID numbers sit strictly under `/users/{userId}` with owner-only `get`/`list`.
- **Query Trust**: Every `allow list` checks `isVerifiedOwner(userId) && resource.data.ownerId == request.auth.uid`.
- **Value Poisoning**: Every `allow update` starts with `isVerifiedOwner(userId) && isValidId(...) && isValid*(incoming())`.
- **Resource Exhaustion**: All strings, numbers, and arrays are strictly bounded by exact limits synchronized with `firebase-blueprint.json`.
