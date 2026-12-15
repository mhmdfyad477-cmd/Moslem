# Security Specification — مُسلِم (Muslim PWA)

## 1. Data Invariants
1. **Owner Isolation**: A user may only create, read (`get`), or update their own `/users/{userId}` document where `userId == request.auth.uid` and `incoming().uid == request.auth.uid`.
2. **Admin-Only Leaderboard Listing**: Full collection listing (`allow list` on `/users`) is strictly denied to regular users and granted exclusively to verified admins (`isAdmin()`).
3. **PII Isolation**: User email addresses are stored in `/users/{userId}/private/info` and are strictly restricted to `isOwner(userId)` or `isAdmin()`.
4. **Immutable Ownership & Timestamps**: `uid` and `createdAt` cannot be changed after creation. Both `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
5. **Bounded Arrays & Numbers**: All point counters, streak values, tasbih counts, Quran bookmarks, and ID arrays are type-checked and bounded to prevent resource exhaustion or negative/overflow tampering.
6. **Verified Email Gate**: All authenticated writes and admin privilege checks require `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **UID Spoofing on Create**: User `alice` creates `/users/bob` with `uid: "bob"`. -> `PERMISSION_DENIED`.
2. **Owner Field Hijack inside Payload**: User `alice` creates `/users/alice` with `uid: "bob"`. -> `PERMISSION_DENIED`.
3. **Shadow Field Injection**: User `alice` updates `/users/alice` adding `isAdmin: true` or `role: "admin"`. -> `PERMISSION_DENIED`.
4. **Unauthorized Leaderboard Scraping**: Non-admin user `alice` runs `list` query on `/users`. -> `PERMISSION_DENIED`.
5. **Cross-User Read (`get`)**: Non-admin user `alice` reads `/users/bob`. -> `PERMISSION_DENIED`.
6. **Email Spoofing Without Verification**: Unverified token (`email_verified: false`) claiming admin email attempts to list `/users`. -> `PERMISSION_DENIED`.
7. **Self-Assigned Admin Escalation**: Non-admin user `alice` attempts to create `/admins/alice`. -> `PERMISSION_DENIED`.
8. **Invalid Document ID Poisoning**: Request targeting `/users/bad$id!with*chars` or >128 chars. -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: User `alice` sets `createdAt` or `updatedAt` to a client-supplied past/future timestamp instead of `request.time`. -> `PERMISSION_DENIED`.
10. **Immutable `createdAt` / `uid` Mutation**: User `alice` attempts to alter `createdAt` or `uid` on update. -> `PERMISSION_DENIED`.
11. **Array & String Bloat (Denial of Wallet)**: User `alice` sends `completedWirdIds` with >60 entries or `displayName` >80 chars. -> `PERMISSION_DENIED`.
12. **PII Cross-Read**: Non-admin user `alice` attempts to read `/users/bob/private/info`. -> `PERMISSION_DENIED`.
