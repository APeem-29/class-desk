# ClassDesk Security Specification

## 1. Data Invariants
1. **PII Isolation**: `users/{uid}` contains `email` and is readable/writable strictly by `uid == request.auth.uid` (or bootstrapped admin). Classmates read display names and avatars from `classes/{classId}/members/{uid}` only.
2. **Master Gate Membership**: All classroom resources under `classes/{classId}/...` require `isMember(classId)` (`exists(/databases/$(database)/documents/classes/$(classId)/members/$(request.auth.uid))`).
3. **Private vs Class Task Visibility**: `tasks/{taskId}` is readable only if `isMember(classId) && (resource.data.visibility == "class" || resource.data.ownerId == request.auth.uid)`.
4. **No Privilege Escalation**: A user joining an existing class via invite code can only create `members/{uid}` with `role == "student"`. Only an existing `isAdmin(classId)` can promote/demote roles, or the class creator during initial atomic class creation.
5. **Drive Link Safety**: `shares/{shareId}.driveUrl` must start with `https://` and have bounded length `8..500`.
6. **DM Thread Integrity**: `dmThreads/{uidA_uidB}` is strictly readable and writable only by the 2 listed participants, and `threadId` must equal sorted `uidA_uidB`.
7. **Server Timestamps & Immortality**: `createdAt`, `updatedAt`, `joinedAt` are enforced as `request.time` on creation/mutation, and `ownerId`/`authorId`/`createdBy` are immutable.

## 2. Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Task Create**: User A creates a task with `ownerId: "userB"`.
2. **Private Task Read Leak**: User A tries to `get` or `list` User B's `visibility: "private"` task.
3. **Self-Promotion to Admin**: Student updates `classes/{c}/members/{uid}` setting `role: "admin"`.
4. **Cross-Class Task Access**: Non-member tries to read `classes/{c}/tasks/{t}`.
5. **Shadow Ghost Field**: User includes `{ isVerified: true }` in a task or share create payload.
6. **Invite Code Scraping**: User attempts `list` on `/inviteCodes` to enumerate all classes.
7. **PII Leak**: User A attempts `get` on `/users/{userB}` to read `email`.
8. **XSS Drive URL Injection**: User posts a share with `driveUrl: "javascript:alert(1)"`.
9. **Unauthorized Pinning**: Non-admin student creates or updates a task with `pinned: true`.
10. **DM Eavesdropping**: User C attempts to read `dmThreads/userA_userB/messages/{m}`.
11. **Timestamp Forgery**: User creates a task with client-forged `createdAt` in the past.
12. **Resource Exhaustion (1MB ID/Title)**: User attempts to create a task with a 2,000-char ID or 10,000-char title.
