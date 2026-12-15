# DocFlow Roadmap

Real-time collaborative document editor (Next.js 16, Prisma + PostgreSQL, Tiptap, Yjs + Hocuspocus).

Legend: ✅ done · ⚠️ done but has a problem · ⬜ to do

---

## 1. What we have

### Authentication
- ✅ Register with name, email, password (Zod validation, bcrypt hash with cost 12, duplicate email → 409)
- ✅ Login issues a JWT (HS256, `jose`, 7 days) in an httpOnly `docflow_session` cookie
- ✅ Logout clears the cookie
- ✅ `GET /api/auth/me` returns the current user
- ✅ Login / register pages with error states

### Documents
- ✅ Create document (`POST /api/documents`)
- ✅ List documents I own or that are shared with me, with my role (`GET /api/documents`)
- ✅ Read one document with role check (`GET /api/documents/[id]`)
- ✅ Update title / content, OWNER or EDITOR only (`PATCH /api/documents/[id]`)
- ✅ Delete document, OWNER only (`DELETE /api/documents/[id]`), **API only, no button in the UI**
- ✅ Dashboard: document cards, role badge, "New document", empty state

### Sharing and permissions
- ✅ Roles: OWNER, EDITOR, VIEWER (`DocumentPermission` table, unique per document + user)
- ✅ Share by email, or change a role (`POST /api/documents/[id]/permissions`, upsert)
- ✅ List who has access (`GET /api/documents/[id]/permissions`)
- ✅ Share dialog (`components/SharePanel.tsx`)
- ✅ Viewers see a read-only editor with no toolbar

### Editor
- ✅ Tiptap rich text: bold, italic, H1/H2, bullet and numbered lists, undo/redo
- ✅ Manual "Save" button stores Tiptap JSON in `Document.content`

### Real-time collaboration
- ✅ Hocuspocus WebSocket server (`scripts/collaboration-server.mjs`, port 1234)
- ✅ Loads and stores Yjs state in `Document.yjsState`; converts old JSON content to Yjs the first time
- ✅ Connection status indicator
- ✅ Real documents are live: the editor uses Tiptap's `Collaboration` extension (the old `/realtime-demo` page was removed)
- ✅ Door check: short-lived collab ticket (`/api/documents/[id]/collab-token`) + `onAuthenticate`, role looked up in the DB, VIEWER is read-only on the server
- ✅ Server also saves a readable JSON copy to `content`

### Database (Prisma schema)
- ✅ `User`, `Document`, `DocumentPermission`
- ⚠️ `Comment` and `DocumentVersion` tables exist, but no API or UI uses them yet

---

## 2. Problems found in the current code

Fixed in milestone A: P1, P2, P3, P4, P5, P6, P8, and the page title from P7. Still open: README (P7), plus a lint error in `SharePanel.tsx` (setState inside an effect) to fix in milestone C.

| # | Problem | Where | Why it matters |
|---|---|---|---|
| P1 | **Real documents aren't real-time.** The document page wraps the editor in `CollaborationRoom`, but `DocumentEditor` doesn't use Tiptap's `Collaboration` extension, so edits never go through Yjs. Only `/realtime-demo` really syncs. | `components/DocumentEditor.tsx`, `app/documents/[id]/page.tsx` | The headline feature doesn't work on real documents |
| P2 | **Two sources of truth.** The Save button writes `content` (JSON), while Hocuspocus writes `yjsState`. Once `yjsState` exists, the collaboration server ignores `content`, so the two can disagree. | `app/api/documents/[id]/route.ts`, collab server | Lost or stale edits |
| P3 | **No authentication on the WebSocket server.** Anyone who knows a document id can connect, read and edit it. Viewers can edit through the socket. | `scripts/collaboration-server.mjs` (no `onAuthenticate`) | Security hole: must fix before going online |
| P4 | Hardcoded `ws://localhost:1234` | `components/CollaborationRoom.tsx` | Breaks in production |
| P5 | No npm script for the collab server; `dotenv` is used but not listed in `package.json` | `package.json` | Fragile setup for anyone cloning the repo |
| P6 | `.gitignore` has pasted npm output at the bottom | `.gitignore` | Messy repo for recruiters |
| P7 | Page title is still "Create Next App"; README is the template | `app/layout.tsx`, `README.md` | First impression |
| P8 | No `.env.example` | repo root | Others can't run the project |

---

## 3. What we need for v1 (the "done" line before AWS)

### Milestone A: Make collaboration real and secure (fixes P1–P5) ✅ DONE
- ✅ Document editor uses the `Collaboration` extension (Yjs is the single source of truth)
- ✅ Remove the manual Save button; title saves on its own (debounced `PATCH`)
- ✅ Hocuspocus `onAuthenticate`: verify the JWT, look up the role, reject non-members, read-only for VIEWER
- ✅ Collab server URL from `NEXT_PUBLIC_COLLAB_URL`
- ✅ `npm run collab` script, `dotenv` dependency, `.env.example`
- ✅ Keep `Document.content` in sync from Yjs (for search, previews and exports)

### Milestone B: Collaboration UX ✅ DONE
- ✅ Live cursors and names (`CollaborationCaret` extension + Yjs awareness)
- ✅ "Who's here" avatars at the top of the document (`hooks/usePresence.ts`, one avatar per person even with several tabs)
- ✅ "Saving… / All changes saved" status, plus "View only" and an offline message
- ✅ Pinned `turbopack.root` in `next.config.ts` (the home folder's package.json confused Next.js about the project root)
- ⬜ Later: the server should stamp each person's name/color so a modified browser can't pretend to be someone else in "who's here"

### Milestone C: Sharing completeness
- ⬜ Remove someone's access (`DELETE /api/documents/[id]/permissions/[userId]`)
- ⬜ Change role from the share dialog
- ⬜ Kick a user out of the live session when their access is removed
- ⬜ Delete document button (with confirmation) on the dashboard

### Milestone D: Version history (uses `DocumentVersion`)
- ⬜ Save a snapshot automatically (e.g. every N minutes of editing) and manually ("Name this version")
- ⬜ Version list panel with time and author
- ⬜ Preview and restore a version

### Milestone E: Comments (uses `Comment`)
- ⬜ Select text → add a comment (anchored with Yjs relative positions)
- ⬜ Comment sidebar, resolve / reopen, delete own comment
- ⬜ Viewers can comment but not edit (optional "COMMENTER" role)

### Milestone F: Quality and polish
- ⬜ Protect pages on the server (`proxy`/middleware redirect to `/login`) instead of only client-side redirects
- ⬜ Rate-limit login and register
- ⬜ Rename documents from the dashboard, search and sort the list
- ⬜ Loading skeletons, 404 page, responsive layout check
- ⬜ Tests: permission rules (unit), auth + documents API (integration), one end-to-end test with two browsers editing together (Playwright)
- ⬜ GitHub Actions: lint, typecheck, test on every push
- ⬜ README: features, screenshots/GIF, architecture diagram, setup steps, tech decisions

---

## 4. Nice to have (v2, after AWS)
- Export to PDF / Markdown / DOCX
- Image uploads (S3 presigned URLs)
- Offline editing (`y-indexeddb`) that syncs when back online
- Email invitations for people who don't have an account yet
- More editor features: links, tables, code blocks, task lists
- Activity notifications ("Priya commented on…")

---

## 5. Deploy to AWS (after v1)
See the plan in the session notes: Amplify (Next.js) + EC2 (Hocuspocus behind Caddy) + RDS Postgres + Parameter Store + CloudWatch. Budget about $25/month from the free credits.
