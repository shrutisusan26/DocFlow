"use client";

import {
  useHocuspocusConnectionStatus,
  useHocuspocusSyncStatus,
} from "@hocuspocus/provider-react";

import { usePresence, type Participant } from "@/hooks/usePresence";
import { initialsFor } from "@/lib/user-color";

// Show at most this many avatars, then "+N".
const MAX_AVATARS = 5;

type EditorStatusBarProps = {
  currentUserId: string;
  canEdit: boolean;
};

// The row above the editor: connection state, who's here, save state.
// Must be rendered inside <CollaborationRoom>.
export function EditorStatusBar({
  currentUserId,
  canEdit,
}: EditorStatusBarProps) {
  const connection = useHocuspocusConnectionStatus();
  const sync = useHocuspocusSyncStatus();
  const participants = usePresence(currentUserId);

  const isConnected = connection === "connected";

  return (
    <div className="mb-6 flex min-h-9 flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 text-sm">
      <div className="flex items-center gap-3">
        {isConnected ? (
          <Avatars participants={participants} />
        ) : (
          <span
            className={
              connection === "connecting"
                ? "text-amber-600"
                : "text-red-600"
            }
          >
            {connection === "connecting"
              ? "Connecting…"
              : "Offline: your changes will sync when you reconnect"}
          </span>
        )}
      </div>

      {isConnected && (
        <span className="text-slate-500">
          {!canEdit
            ? "View only"
            : sync === "syncing"
              ? "Saving…"
              : "All changes saved"}
        </span>
      )}
    </div>
  );
}

function Avatars({ participants }: { participants: Participant[] }) {
  const visible = participants.slice(0, MAX_AVATARS);
  const hidden = participants.length - visible.length;
  const others = participants.filter((p) => !p.isMe).length;

  return (
    <div className="flex items-center gap-3">
      <div className="flex -space-x-2">
        {visible.map((person) => {
          const label = person.isMe ? `${person.name} (you)` : person.name;

          return (
            <span
              key={person.id}
              title={label}
              aria-label={label}
              className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white ring-2 ring-white"
              style={{ backgroundColor: person.color }}
            >
              {initialsFor(person.name)}
            </span>
          );
        })}

        {hidden > 0 && (
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700 ring-2 ring-white">
            +{hidden}
          </span>
        )}
      </div>

      <span className="text-slate-500">
        {others === 0
          ? "Only you"
          : `${others} other${others === 1 ? "" : "s"} here`}
      </span>
    </div>
  );
}
