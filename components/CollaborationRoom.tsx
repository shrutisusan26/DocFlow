"use client";

import type { ReactNode } from "react";
import { useCallback, useState } from "react";
import {
  HocuspocusProviderWebsocketComponent,
  HocuspocusRoom,
  useHocuspocusConnectionStatus,
} from "@hocuspocus/provider-react";

// NEXT_PUBLIC_ variables are copied into the browser bundle at build time.
// In production this will be something like wss://collab.yourdomain.com
const COLLAB_URL =
  process.env.NEXT_PUBLIC_COLLAB_URL ?? "ws://localhost:1234";

type CollaborationRoomProps = {
  documentId: string;
  children: ReactNode;
};

export function CollaborationRoom({
  documentId,
  children,
}: CollaborationRoomProps) {
  const [accessDenied, setAccessDenied] = useState(false);

  // The provider calls this every time it (re)connects, so we always
  // send a fresh 2-minute ticket instead of one that may have expired.
  const getToken = useCallback(async () => {
    const response = await fetch(
      `/api/documents/${documentId}/collab-token`,
      { cache: "no-store" }
    );

    if (!response.ok) {
      throw new Error("Unable to get collaboration token");
    }

    const data: { token: string } = await response.json();
    return data.token;
  }, [documentId]);

  return (
    <HocuspocusProviderWebsocketComponent url={COLLAB_URL}>
      <HocuspocusRoom
        name={`document.${documentId}`}
        token={getToken}
        onAuthenticationFailed={() => setAccessDenied(true)}
      >
        <ConnectionStatus accessDenied={accessDenied} />

        {children}
      </HocuspocusRoom>
    </HocuspocusProviderWebsocketComponent>
  );
}

function ConnectionStatus({
  accessDenied,
}: {
  accessDenied: boolean;
}) {
  const status = useHocuspocusConnectionStatus();

  if (accessDenied) {
    return (
      <p className="mb-4 text-sm text-red-600">
        Live editing unavailable: you don&apos;t have access to this
        document.
      </p>
    );
  }

  return (
    <p className="mb-4 text-sm text-slate-500">
      Live editing:{" "}
      <span
        className={
          status === "connected"
            ? "text-emerald-600"
            : status === "connecting"
              ? "text-amber-600"
              : "text-red-600"
        }
      >
        {status}
      </span>
    </p>
  );
}