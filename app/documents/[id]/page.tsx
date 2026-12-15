"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { CollaborationRoom } from "@/components/CollaborationRoom";
import { DocumentEditor } from "@/components/DocumentEditor";
import { EditorStatusBar } from "@/components/EditorStatusBar";
import { SharePanel } from "@/components/SharePanel";
import { Button } from "@/components/ui/Button";
import { colorForUser } from "@/lib/user-color";

type DocumentRole = "OWNER" | "EDITOR" | "VIEWER";

type DocumentData = {
  id: string;
  title: string;
  ownerId: string;
  role: DocumentRole;
  createdAt: string;
  updatedAt: string;
};

type CurrentUser = {
  id: string;
  name: string;
};

type TitleStatus = "idle" | "saving" | "saved" | "error";

// Wait this long after the last keystroke before saving the title.
const TITLE_SAVE_DELAY_MS = 800;

export default function DocumentPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const documentId = params.id;

  const [document, setDocument] = useState<DocumentData | null>(null);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [title, setTitle] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [titleStatus, setTitleStatus] = useState<TitleStatus>("idle");
  const [isShareOpen, setIsShareOpen] = useState(false);

  const titleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    async function loadDocument() {
      try {
        // Load the document and "who am I" at the same time.
        const [response, meResponse] = await Promise.all([
          fetch(`/api/documents/${documentId}`),
          fetch("/api/auth/me"),
        ]);

        if (response.status === 401 || meResponse.status === 401) {
          router.push("/login");
          return;
        }

        if (response.status === 404) {
          setLoadError(
            "This document does not exist or you do not have access to it."
          );
          return;
        }

        if (!response.ok || !meResponse.ok) {
          throw new Error("Unable to load document");
        }

        const data = await response.json();
        const loadedDocument = data.document as DocumentData;
        const me = (await meResponse.json()).user as CurrentUser;

        setDocument(loadedDocument);
        setCurrentUser({ id: me.id, name: me.name });
        setTitle(loadedDocument.title);
      } catch (error) {
        console.error("Load document error:", error);
        setLoadError("We could not load this document.");
      } finally {
        setIsLoading(false);
      }
    }

    loadDocument();
  }, [documentId, router]);

  // Cancel a pending title save if we leave the page.
  useEffect(() => {
    return () => {
      if (titleTimer.current) {
        clearTimeout(titleTimer.current);
      }
    };
  }, []);

  async function saveTitle(newTitle: string) {
    setTitleStatus("saving");

    try {
      const response = await fetch(`/api/documents/${documentId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title: newTitle }),
      });

      if (response.status === 401) {
        router.push("/login");
        return;
      }

      if (!response.ok) {
        throw new Error("Unable to save title");
      }

      setTitleStatus("saved");
    } catch (error) {
      console.error("Save title error:", error);
      setTitleStatus("error");
    }
  }

  // Debounce: every keystroke restarts the timer, so we only send one
  // request once the user pauses typing.
  function handleTitleChange(newTitle: string) {
    setTitle(newTitle);
    setTitleStatus("idle");

    if (titleTimer.current) {
      clearTimeout(titleTimer.current);
    }

    if (!newTitle.trim()) {
      setTitleStatus("error");
      return;
    }

    titleTimer.current = setTimeout(
      () => saveTitle(newTitle),
      TITLE_SAVE_DELAY_MS
    );
  }

  const canEdit =
    document?.role === "OWNER" || document?.role === "EDITOR";

  // What I share with others for my cursor and avatar. useMemo keeps the
  // same object between re-renders so the editor doesn't see a "new" user.
  const presenceUser = useMemo(
    () =>
      currentUser
        ? {
            id: currentUser.id,
            name: currentUser.name,
            color: colorForUser(currentUser.id),
          }
        : null,
    [currentUser]
  );

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        Loading document...
      </main>
    );
  }

  if (loadError || !document || !presenceUser) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-6 text-center text-white">
        <h1 className="text-2xl font-bold">Document unavailable</h1>

        <p className="mt-3 max-w-md text-slate-400">{loadError}</p>

        <Link
          href="/dashboard"
          className="mt-6 rounded-lg bg-white px-5 py-3 text-sm font-medium text-slate-950"
        >
          Return to dashboard
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <header className="border-b border-slate-800">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-6 py-4">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <Link
              href="/dashboard"
              className="shrink-0 text-sm text-slate-400 transition hover:text-white"
            >
              ← Dashboard
            </Link>

            <input
              value={title}
              onChange={(event) => handleTitleChange(event.target.value)}
              disabled={!canEdit}
              aria-label="Document title"
              maxLength={200}
              className="min-w-0 flex-1 border-none bg-transparent text-xl font-semibold outline-none disabled:text-slate-300"
            />
          </div>

          <div className="flex shrink-0 items-center gap-4">
            {titleStatus === "saving" && (
              <span className="text-sm text-slate-400">Saving…</span>
            )}

            {titleStatus === "saved" && (
              <span className="text-sm text-emerald-400">Saved</span>
            )}

            {titleStatus === "error" && (
              <span className="text-sm text-red-400">
                {title.trim() ? "Title not saved" : "Title can't be empty"}
              </span>
            )}

            <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300">
              {document.role}
            </span>

            {document.role === "OWNER" && (
              <Button
                variant="secondary"
                onClick={() => setIsShareOpen(true)}
              >
                Share
              </Button>
            )}
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-4xl px-6 py-10">
        <div className="min-h-[700px] rounded-2xl bg-white p-10 text-slate-950 shadow-xl">
          {/* Document content is live: Yjs syncs it through the
              collaboration server, which also saves it automatically. */}
          <CollaborationRoom documentId={document.id}>
            <EditorStatusBar
              currentUserId={presenceUser.id}
              canEdit={canEdit}
            />
            <DocumentEditor editable={canEdit} user={presenceUser} />
          </CollaborationRoom>
        </div>
      </section>

      {isShareOpen && (
        <SharePanel
          documentId={document.id}
          onClose={() => setIsShareOpen(false)}
        />
      )}
    </main>
  );
}
