# Eissa AI — Firestore Security Specification

## 1. Data Invariants
1. **Owner & PII Isolation (`Users`)**: User documents containing `email` may only be read by the document owner (`uid == request.auth.uid`) or a verified Admin (`mekoogk@gmail.com` with `email_verified == true` or a trusted doc in `/admins/{uid}`). Users cannot self-assign `role: "admin"` or `role: "researcher"`.
2. **Conversation Master Gate (`Conversations` & `Messages`)**: Every message inside `/Conversations/{conversationId}/Messages/{messageId}` must belong to an existing parent conversation owned by `request.auth.uid`. Revoking or deleting conversation ownership immediately denies message access.
3. **Knowledge Governance (`KnowledgeBase` & `ResearchSources`)**: Public readers may only read verified records (`classification == "verified"`) or admins/authors viewing their own unverified submissions. Verified users can only submit `classification == "user_contribution"` items; promoting an item to `"verified"` or modifying `ResearchSources` is strictly Admin-only.
4. **Terminal State Locking (`Feedback`, `Donations`)**: User feedback starts as `status == "open"` and donations start as `status == "declared"`. Once marked `"reviewed"` or `"acknowledged"` by an Admin, non-admin updates are rejected.
5. **Temporal & Structural Integrity**: All document IDs match `^[a-zA-Z0-9_-]{1,128}$`. Every string and array enforces `.size()` bounds. `createdAt` equals `request.time` on creation and is immutable thereafter; `updatedAt` equals `request.time` on updates.

## 2. The "Dirty Dozen" Attack Payloads (Must Return `PERMISSION_DENIED`)
1. **Role Escalation on Registration (`/Users/{uid}`)**: Authenticated user writes `{ ..., role: "admin" }` on create.
2. **Ghost Field Injection on Profile Update (`/Users/{uid}`)**: User updates `displayName` alongside `{ isVerified: true }` or `{ role: "admin" }`.
3. **Email Spoofing Admin Bypass (`/AppSettings/global`)**: Unverified auth token claiming `email: "mekoogk@gmail.com"` with `email_verified: false` attempts write.
4. **Cross-User Conversation Hijack (`/Conversations/{convId}`)**: User B tries to list or read User A's conversation (`resource.data.userId != request.auth.uid`).
5. **Orphaned Message Write (`/Conversations/nonexistent/Messages/m1`)**: Writing a message whose parent conversation does not exist or belongs to another user.
6. **Unauthorized Verified Knowledge Creation (`/KnowledgeBase/kb1`)**: Regular user attempts creating an entry with `classification: "verified"`.
7. **Timestamp Forgery (`/Conversations/{convId}`)**: Client supplies historical `createdAt` instead of `request.time` (`serverTimestamp()`).
8. **ID Poisoning (`/Feedback/{200-char-invalid-id}`)**: Writing a document whose ID exceeds 128 chars or contains disallowed characters.
9. **Resource Exhaustion / 1MB Payload (`/Conversations/{convId}/Messages/m1`)**: Submitting `content` > 16,000 characters or `sourceUrls` > 20 items.
10. **PII Scraping List (`/Users`)**: Non-admin authenticated user attempts `list` query on `/Users`.
11. **Non-Admin Research Source Mutation (`/ResearchSources/rs1`)**: Regular user attempts creating or deleting verified reference links.
12. **Terminal State Overwrite (`/Donations/{donId}`)**: Non-admin attempts reopening an `"acknowledged"` donation record or changing `status` to `"acknowledged"`.
