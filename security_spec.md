# Security Specification — Color Wheel & Admin Log

## 1. Data Invariants
1. A `SpinRecord` in `/spins/{spinId}` MUST contain strictly `['participantName', 'color', 'createdAt']`.
2. `participantName` MUST be a non-empty string with length between 1 and 80 characters.
3. `color` MUST be strictly one of `['red', 'green', 'yellow', 'brown', 'white']`.
4. `createdAt` MUST equal `request.time` (server-enforced temporal integrity).
5. Public visitors can ONLY create new spin records; they CANNOT `get`, `list`, `update`, or `delete` any spin records (preventing public scraping of team names/results or tampering).
6. Only verified administrators (`18isaaclopes@gmail.com` with `email_verified == true`, or UIDs registered in `/admins/{uid}` with `email_verified == true`) can `get`, `list`, `update`, or `delete` spin records.
7. `/admins/{userId}` documents can only be read by the admin themselves or the bootstrap admin, and created/deleted strictly by the bootstrap admin (`18isaaclopes@gmail.com` with `email_verified == true`).
8. All document IDs (`spinId`, `userId`) MUST pass `isValidId()` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars) on single-document operations.

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. Public `list` on `/spins`: Unauthenticated or non-admin user attempts `getDocs(collection(db, 'spins'))`.
2. Public `get` on `/spins/{spinId}`: Non-admin attempts to read a specific spin document.
3. Public `delete` on `/spins/{spinId}`: Non-admin attempts to erase a spin record.
4. Public `update` on `/spins/{spinId}`: Non-admin attempts to alter their landed `color`.
5. Shadow field injection on create: `{ participantName: 'Equipa A', color: 'white', createdAt: serverTimestamp(), isAdmin: true }`.
6. Invalid color enum on create: `{ participantName: 'Equipa A', color: 'purple', createdAt: serverTimestamp() }`.
7. Empty participantName on create: `{ participantName: '', color: 'red', createdAt: serverTimestamp() }`.
8. Oversized participantName (>80 chars) on create: `{ participantName: 'A'.repeat(81), color: 'red', createdAt: serverTimestamp() }`.
9. Spoofed timestamp on create: `{ participantName: 'Equipa A', color: 'green', createdAt: Timestamp.fromMillis(1000) }`.
10. ID poisoning on create: Document ID containing invalid characters or length > 128.
11. Unverified email admin spoof: Signed-in user with `email == '18isaaclopes@gmail.com'` and `email_verified == false`.
12. Privilege escalation on `/admins/{uid}`: Non-admin user attempts to write their own UID into `/admins/{uid}`.
