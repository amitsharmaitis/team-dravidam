# Security Specification — Dravidam Team Party Pre-Order

## 1. Data Invariants
### `/team_orders/{userId}` (One order per verified Google user, editable by owner)
1. Document ID `userId` MUST match `request.auth.uid` on both `create` and `update`, guaranteeing at the database level that each Google account can submit at most ONE order.
2. Contains strictly NO PII (no email, phone, photo URL, or address). Only `ownerId`, `customerName`, `quantities`, `totalCount`, `createdAt`, and `updatedAt`.
3. Every document ID must pass `isValidId(userId)` (`1..128` chars, `^[a-zA-Z0-9_\-]+$`).
4. Strict key allowlist: `['ownerId', 'customerName', 'quantities', 'totalCount', 'createdAt', 'updatedAt']` (no shadow fields).
5. `ownerId` matches `userId` and `request.auth.uid`, and is immutable on `update`.
6. `customerName` is a string bounded to `1..80` chars.
7. `quantities` is a non-empty map bounded to `1..67` entries.
8. `totalCount` is an integer bounded to `1..200`.
9. `createdAt == request.time` on `create` and immutable on `update`; `updatedAt == request.time` on both `create` and `update`.
10. Partial update key guard: `incoming().diff(existing()).affectedKeys().hasOnly(['customerName', 'quantities', 'totalCount', 'updatedAt'])`.
11. Reads (`get`, `list`) are intentionally public for the team results view so everyone can check live combined item counts (zero PII stored).
12. Deletes are intentionally open to any visitor (`isValidId(userId)`) per explicit user request so anyone on the team can remove an order card; review before broad public sharing to prevent accidental or unauthorized deletions.

### `/public_orders/{orderId}` (Legacy unauthenticated responses)
- Locked down to prevent new anonymous writes (`allow create, update: if false;`).
- Readable/deletable only by `isAdmin()` so legacy test responses do not mix into the fresh `/team_orders` tally.

### `/user_profiles/{userId}` (Private owner-only saved name & last order details)
1. Strictly owner-only: `get`, `create`, `update`, and `delete` require `isVerifiedUser() && isValidId(userId) && userId == request.auth.uid`.
2. `list` is completely disabled (`allow list: if false;`).
3. Strict key allowlist: `['ownerId', 'customerName', 'lastQuantities', 'updatedAt']`.
4. Contains no email, phone, or address.
5. `ownerId == request.auth.uid` on create and immutable on update.
6. `customerName` is a string bounded to `1..80` chars; `lastQuantities` (when present) is a map bounded to `<= 67` entries; `updatedAt == request.time`.

### `/orders/{orderId}` & `/admins/{adminId}`
- Retained with full auth/email_verified/owner/admin isolation.
- `/admins/{adminId}` remains read-only for self-check and non-writable by clients.

## 2. Adversarial Payloads (must return PERMISSION_DENIED)
1. Unauthenticated `create` or `update` on `/team_orders/{userId}`.
2. User A attempting to `create` or `update` `/team_orders/{userB}` (impersonation or creating a second order under a different doc ID).
3. Unverified email user attempting to `create` or `update` `/team_orders/{uid}`.
4. Shadow field on `/team_orders` create/update (`isAdmin: true`, `email: "a@b.com"`).
5. Mutating `ownerId` or `createdAt` during `update` on `/team_orders/{uid}`.
6. Empty `customerName: ""` or oversized `customerName: "A".repeat(200)`.
7. Empty `quantities: {}` or oversized map (`> 67` keys).
8. Invalid `totalCount`: `0`, `-1`, `9999`, or string `"2"`.
9. Forged `createdAt` or `updatedAt` timestamp (`!= request.time`).
10. Invalid document ID (`"bad/id$!"` or length `> 128`) on `/team_orders/{userId}` `get`, `create`, `update`, or `delete`.
11. Any new write to legacy `/public_orders/{orderId}`.
12. Client attempting to create, update, delete, or list `/admins/{uid}`.
