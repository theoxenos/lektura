# Security Specification & Payload-First Verification

## 1. Data Invariants
1. **Owner Isolation**: All private user records under `/users/{userId}` and its subcollections (`languageProfiles`, `words`, `lessons`, `activityLogs`, `challenges`) can only be read or written by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Master Gate**: Every subcollection under `/users/{userId}` verifies the parent user document exists (`exists(/databases/$(database)/documents/users/$(userId))`).
3. **Immutable Ownership & Timestamps**: `uid`, `authorUid`, and `createdAt`/`joinedAt` are immutable once created. `createdAt` and `updatedAt` must equal `request.time`.
4. **Strict Field Allowlisting**: Every create enforces `hasAll` + `hasOnly`; every update uses `affectedKeys().hasOnly(...)` inside explicit action branches.
5. **No PII Leakage**: Emails, phone numbers, and private metadata are never stored in `/leaderboard` or `/communityLessons`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on UserProfile Create**: Including `isAdmin: true` or `role: "superadmin"`.
2. **Identity Spoofing on WordEntry Create**: Setting `uid` to another user's UID while writing to `/users/{myUid}/words/{wordId}`.
3. **Unverified Email Bypass**: Attempting writes with `request.auth.token.email_verified == false`.
4. **Timestamp Forgery**: Providing a client-side `Date` for `createdAt` or `updatedAt` instead of `request.time`.
5. **Path ID Poisoning**: Attempting to write a 500-character or special-character document ID violating `isValidId()`.
6. **Immutable Owner Mutation**: Attempting to update `authorUid` on an existing `communityLessons` document.
7. **Unbounded Tag Array**: Sending 25 tags in `WordEntry.tags` (exceeds `size() <= 10`).
8. **Type Poisoning on Leaderboard**: Setting `knownWordsCount: "999999"` (string instead of number) or negative `coins: -500`.
9. **Cross-User Private Read**: Authenticated User B attempting `get` or `list` on `/users/userA/words`.
10. **Blanket List Scraping**: Attempting to list `/users/userA/lessons` without matching `resource.data.uid == request.auth.uid`.
11. **Oversized Lesson Payload**: Injecting a 200KB string into `UserLesson.text` (exceeds `60000` chars).
12. **Community Lesson Tampering**: User B attempting to `update` or `delete` a `communityLessons` document owned by User A.
