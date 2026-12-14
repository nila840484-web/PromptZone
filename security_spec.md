# PromptZone Security Specification (Payload-First TDD)

## 1. Data Invariants
1. **Prompts (`/prompts/{promptId}`)**: Publicly readable catalog (`get`, `list`) containing zero PII. Only the verified Admin (`khansrabon441@gmail.com` with `email_verified == true` or listed in `/admins/{uid}`) may create, update, or delete prompts. `createdAt` is immutable on update and timestamps must equal `request.time`.
2. **Categories (`/categories/{categoryId}`)**: Publicly readable catalog (`get`, `list`). Only verified Admin may write. `slug` must match `^[a-z0-9-]+$`.
3. **App Release Config (`/appConfig/{configId}`)**: Publicly readable release manifest (`get`, `list`) so the marketing website and APK in-app update checker can read the latest version and APK URL. Only verified Admin may write.
4. **Admins (`/admins/{userId}`)**: Strictly private. No public reads or writes. Users cannot self-assign admin roles.
5. **Path Hardening**: Every single-document operation (`get`, `create`, `update`, `delete`) enforces `isValidId(id)` (`^[a-zA-Z0-9_-]+$`, max 128 chars).

## 2. The "Dirty Dozen" Attack Payloads
1. Unauthenticated user attempts `create` on `/prompts/p1` -> `PERMISSION_DENIED`.
2. Signed-in non-admin user attempts `create` on `/prompts/p1` -> `PERMISSION_DENIED`.
3. Spoofed admin email with `email_verified: false` attempts `create` on `/prompts/p1` -> `PERMISSION_DENIED`.
4. Admin attempts shadow field injection (`isFeaturedAdminOverride: true`) on `/prompts/p1` -> `PERMISSION_DENIED` (blocked by `hasOnly`).
5. Admin attempts oversized `promptText` (> 4000 chars) -> `PERMISSION_DENIED`.
6. Admin attempts invalid `type: "audio"` on `/prompts/p1` -> `PERMISSION_DENIED`.
7. Admin attempts forged client timestamp (`createdAt` != `request.time`) -> `PERMISSION_DENIED`.
8. Admin attempts mutating `createdAt` during `update` on `/prompts/p1` -> `PERMISSION_DENIED`.
9. Non-admin attempts `update` on `/appConfig/release` to hijack `apkDownloadUrl` -> `PERMISSION_DENIED`.
10. Signed-in regular user attempts self-promotion by writing `/admins/{uid}` -> `PERMISSION_DENIED`.
11. Attacker attempts oversized document ID (`"a" * 200`) -> `PERMISSION_DENIED` (blocked by `isValidId`).
12. Admin attempts `tags` array with > 8 items -> `PERMISSION_DENIED`.
