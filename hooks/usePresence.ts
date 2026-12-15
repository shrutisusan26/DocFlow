"use client";

import { useMemo } from "react";
import { useHocuspocusAwareness } from "@hocuspocus/provider-react";

// What each browser tab shares about itself through Yjs awareness.
// DocumentEditor sets this via the CollaborationCaret extension.
export type PresenceUser = {
  id: string;
  name: string;
  color: string;
};

export type Participant = PresenceUser & {
  isMe: boolean;
  // How many tabs/windows this person has open on the document.
  tabs: number;
};

function isPresenceUser(value: unknown): value is PresenceUser {
  if (!value || typeof value !== "object") {
    return false;
  }

  const user = value as Record<string, unknown>;

  return (
    typeof user.id === "string" &&
    typeof user.name === "string" &&
    typeof user.color === "string"
  );
}

// Custom hook: "who is in this document right now?"
// Must be used inside <CollaborationRoom>.
//
// useHocuspocusAwareness() gives one entry per connected tab. The same
// person in two tabs would show up twice, so we group entries by user id.
export function usePresence(currentUserId: string): Participant[] {
  const awarenessStates = useHocuspocusAwareness();

  // Only recompute the grouped list when the awareness list changes.
  return useMemo(() => {
    const byUser = new Map<string, Participant>();

    for (const state of awarenessStates) {
      // Tabs that haven't shared their details yet are skipped.
      if (!isPresenceUser(state.user)) {
        continue;
      }

      const existing = byUser.get(state.user.id);

      if (existing) {
        existing.tabs += 1;
      } else {
        byUser.set(state.user.id, {
          ...state.user,
          isMe: state.user.id === currentUserId,
          tabs: 1,
        });
      }
    }

    // Show yourself first, then everyone else alphabetically.
    return [...byUser.values()].sort((a, b) => {
      if (a.isMe !== b.isMe) {
        return a.isMe ? -1 : 1;
      }

      return a.name.localeCompare(b.name);
    });
  }, [awarenessStates, currentUserId]);
}
