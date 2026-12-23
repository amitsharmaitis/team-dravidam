# Security Specification — Dravidam Team Party Pre-Order

## 1. Data Invariants
### `/team_orders/{orderId}` (Name-only team orders — no sign-in required)
1. Contains strictly NO PII (no email, phone, photo URL, or address). Only `customerName`, `quantities`, `totalCount`, `createdAt`, `updatedAt` (and optional legacy `ownerId` for previously created records).
2. Every document ID must pass `isValidId(orderId)` (`1..128` chars, `^[a-zA-Z0-9_\-]+$`). Client derives deterministic IDs from normalized attendee names so resubmitting the same name updates that person's single order.
3. Strict key allowlist: `['ownerId', 'customerName', 'quantities', 'totalCount', 'createdAt', 'updatedAt']` (no shadow fields).
4. `customerName` is a string bounded to `1..80` chars.
5. `quantities` is a non-empty map bounded to `1..67` entries.
6. `totalCount` is an integer bounded to `1..200`.
7. `createdAt == request.time` on `create` and immutable on `update`; `updatedAt == request.time` on both `create` and `update`.
8. Partial update key guard: `incoming().diff(existing()).affectedKeys().hasOnly(['customerName', 'quantities', 'totalCount', 'updatedAt'])`.
9. Reads, creates, updates, and single-order deletes are intentionally open without login per explicit user request; review before sharing broadly on public networks.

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
