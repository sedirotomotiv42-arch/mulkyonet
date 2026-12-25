# Security Specification — MülkYönet Firestore Rules

## 1. Data Invariants
1. Access to the entire database is gated by an owner-managed email allowlist (`/allowedUsers/{emailKey}`) plus the permanent admin account (`sedirotomotiv42@gmail.com`).
2. Only `sedirotomotiv42@gmail.com` (with `email_verified == true`) can list, create, update, or delete entries in `/allowedUsers/{emailKey}`. The admin entry itself cannot be deleted.
3. A verified signed-in user may only `get` their own `/allowedUsers/{normalizedEmail}` document to verify entry; they cannot enumerate other allowed emails.
4. Every document under `/users/{userId}` and its subcollections requires `isAllowedUser() && request.auth.uid == userId` (`ownerId == request.auth.uid`).
5. No unauthenticated, unverified, unlisted, or cross-user read/write/list is permitted anywhere in the database (default-deny catch-all at root).
6. A `PromissoryNote` cannot be created unless `propertyId` matches `^[a-zA-Z0-9_\-]+$` and the referenced property document exists under `/users/{userId}/properties/{propertyId}`.
7. `ownerId`, `createdAt`, `email` (on allowlist), and `addedBy` (on allowlist) are immutable on update; `createdAt` must equal `request.time` on create; `updatedAt` must equal `request.time` on both create and update.
8. All strings have explicit `.size()` bounds and all arrays (`payments <= 120`, `fixtures <= 50`, `expenses <= 100`, `paymentsSnapshot <= 120`, `notesSnapshot <= 50`) are strictly bounded with first-element type checks when non-empty.
9. Shadow/extra fields are strictly forbidden via `hasOnly` on create and `affectedKeys().hasOnly(...)` on update.

## 2. Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated read**: `GET /users/uidA/properties/M-1` with `auth = null`.
2. **Unlisted verified user access**: `GET /users/uidX/properties/M-1` or `CREATE /users/uidX` with verified email NOT in `/allowedUsers`.
3. **Allowlist enumeration**: `LIST /allowedUsers` or `GET /allowedUsers/other@example.com` by non-admin user.
4. **Allowlist self-addition**: `CREATE /allowedUsers/attacker@example.com` by non-admin user.
5. **Admin self-lockout delete**: `DELETE /allowedUsers/sedirotomotiv42@gmail.com` even by admin.
6. **Cross-user get (PII leak)**: `GET /users/uidA/properties/M-1` with `auth = uidB (allowed)`.
7. **Cross-user list scrape**: `LIST /users/uidA/notes` with `auth = uidB (allowed)`.
8. **Unverified email write**: `CREATE /users/uidA/properties/M-1` with `email_verified = false`.
9. **Owner spoofing on create**: `CREATE /users/uidA/properties/M-1` with `{ ownerId: "uidB", ... }`.
10. **Shadow/ghost field on create/update**: Extra `{ isAdmin: true }` or `{ secretFlag: 1 }`.
11. **Immutable field tamper**: Modifying `createdAt`, `ownerId`, `email` (allowlist), `addedBy`, or `propertyId` (archive).
12. **Client-forged `updatedAt`**: `UPDATE` with `updatedAt: "2099-01-01T00:00:00Z"`.
13. **Invalid enum / oversized ID poisoning**: `status: "HACKED"`, `bad$id!space`, or `name` > 100 chars.
14. **Orphaned note reference**: `CREATE /users/uidA/notes/SNT-99` with non-existent `propertyId`.

## 3. Red Team Audit Summary
- **Allowlist Bypass**: Blocked because `isVerifiedOwner(userId)` unconditionally calls `isAllowedUser()`, which checks `isAdmin()` or `exists(/allowedUsers/$(normalizedEmail()))` server-side on every request.
- **Identity & Email Spoofing**: Blocked because `request.auth.token.email_verified == true` and lowercase email matching are enforced before any access check.
- **Allowlist Enumeration**: Non-admin users can only `get` their exact own email path; `list` is restricted strictly to `isAdmin()`.
- **Revocation Lag**: Removing an email from `/allowedUsers` immediately denies subsequent Firestore reads/writes and triggers real-time sign-out on active sessions via `subscribeSelfAllowed`.
- **PII Isolation & Value Poisoning**: All user data remains strictly isolated under `/users/{userId}` with full schema, bound, enum, and timestamp validation.

