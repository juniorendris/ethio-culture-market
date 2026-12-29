# Task: Secure File Storage

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 13 — Security, Audit Logging, and Compliance  
**Task ID:** T-91  
**Task Name:** Secure File Storage  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/infrastructure/storage/file-storage.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-91` |
| Task Name | Secure File Storage |
| Milestone | 13 — Security, Audit Logging, and Compliance |
| Layer | Infrastructure / Backend Object Storage Service & Upload Endpoints |
| Folder | `backend/src/features/storage/` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`, `T-04`, `T-05`, and `T-13` are implemented and test-ready |
| Schema Dependency | No standalone table required (provides storage keys & signed URLs to `T-18`, `T-24`, `T-33`, `T-59`, `T-60`, `T-67`, `T-68`) |

---

## 2. Objective

Configure **isolated public and private object storage** (S3-compatible object storage / local dev adapter) with strict validation, access controls, signed delivery, and backup policies:

1. **Bucket / Prefix Separation:**
   - **Public bucket/prefix** (`public/`): Approved product images (`T-24`) and approved/transcoded product videos (`T-33`/`T-34`).
   - **Private bucket/prefix** (`private/`): Seller verification dossiers (`T-18`), customer/staff appeal evidence (`T-59`/`T-60`), and moderated chat attachments (`T-67`/`T-68`) — **never** publicly accessible.
2. **Upload validation & sanitization:** Enforce MIME allowlists + **magic-byte inspection** (never trust file extension or client `Content-Type` alone), strict per-purpose size limits, randomized UUID object keys (preventing path traversal and filename injection), and EXIF metadata stripping for images where applicable.
3. **Signed URL delivery (`getSignedReadUrl`):** Generate short-lived (e.g., `5–15 min` TTL) time-limited signed URLs **only** after the calling domain service verifies RBAC & resource ownership (`T-18`, `T-59`, `T-67`).
4. **Backup & retention:** Separate object-storage versioning/replication backups matching disaster-recovery policies (`T-103`).

**Hard prohibitions:**

- **Never** store private verification dossiers, appeal evidence, or chat attachments in a public bucket.
- **Never** accept arbitrary client-supplied `http://` / `https://` URLs as internal storage references.
- **Never** expose object-storage access keys/secrets to clients or logs (`T-05`).
- **Never** allow executable/script MIME types (`text/html`, `image/svg+xml`, `application/javascript`, `.exe`, `.sh`).

---

## 3. Storage Profiles & Limits

| Purpose | Visibility | Allowed Types (Magic-Byte Verified) | Max Size | Key Prefix |
|---|---|---|---|---|
| `product_image` | Public | `image/jpeg`, `image/png`, `image/webp` | `5 MB` | `public/products/<productId>/...` |
| `product_video` | Public (after `T-35` approval) | `video/mp4`, `video/quicktime` | `100 MB` | `public/videos/<sellerId>/...` |
| `seller_verification` | **Private** | `image/jpeg`, `image/png`, `application/pdf` | `10 MB` | `private/verification/<userId>/...` |
| `appeal_evidence` | **Private** | `image/jpeg`, `image/png`, `image/webp`, `video/mp4`, `application/pdf` | `10 MB` (img/pdf), `50 MB` (vid) | `private/appeals/<userId>/...` |
| `chat_attachment` | **Private** | `image/jpeg`, `image/png`, `image/webp`, `application/pdf` | `10 MB` | `private/chat/<userId>/...` |

---

## 4. API Endpoints & Internal Service

### 4.1 Upload Endpoint (`POST /api/storage/upload`)
- **Access:** Authenticated (`customer`, `seller`, `admin`, `super_admin` as permitted by `purpose`).
- **Content-Type:** `multipart/form-data` (`file`, `purpose`).
- **Processing:** Validates `purpose`, streams/buffers within size limit, verifies magic bytes, strips dangerous metadata, uploads to isolated bucket with randomized UUID key, and returns `{ "storageKey": "private/appeals/7/<uuid>.jpg", "mimeType": "image/jpeg", "sizeBytes": 245120 }`.

### 4.2 Internal Service (`fileStorage.service.js`)
- `assertOwnedStorageKey(storageKey, { userId, purpose })`: Verifies key format, prefix, and uploader ownership before domain services (`T-59`, `T-67`) persist it.
- `getSignedReadUrl(storageKey, { expiresInSeconds = 300 })`: Returns time-limited signed URL for authorized viewers.
- `deleteObject(storageKey)`: Cleanup helper for rejected/orphaned temporary uploads.

---

## 5. Testing Requirements & Acceptance Criteria

- [ ] Rejects mismatched MIME/magic bytes (e.g., `.exe` or `.svg` renamed to `.jpg`) with `400 Bad Request`.
- [ ] Enforces per-purpose size limits (`413` / `400`) and randomized UUID keys (no path traversal `../`).
- [ ] Private keys are never served via public URLs; `getSignedReadUrl` returns time-limited signed URLs.
- [ ] `assertOwnedStorageKey` blocks using another user's uploaded `storageKey`.
- [ ] Credentials come strictly from `T-05` env/secret config.

---

## 6. Dependencies & Out of Scope

**Previous:** `T-01`, `T-04`, `T-05`, `T-13`. **Consumed by:** `T-18`, `T-24`, `T-33`, `T-59`, `T-60`, `T-67`, `T-68`.  
**Out of scope:** Video transcoding pipeline (`T-34`), PostgreSQL backups (`T-103`).

---

## 7. Git Workflow & Completion

```bash
git checkout -b feature/T-91-secure-file-storage
```
**Task ID:** `T-91` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
