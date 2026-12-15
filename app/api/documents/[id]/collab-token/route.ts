import { NextResponse } from "next/server";

import { createCollabToken } from "@/lib/auth";
import { getCurrentUser } from "@/lib/current-user";
import { findDocumentAccess } from "@/lib/document-access";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

// GET /api/documents/:id/collab-token
// Exchanges the httpOnly session cookie (which browser JS can't read)
// for a short-lived ticket the browser can hand to the collab server.
export async function GET(
  _request: Request,
  { params }: RouteContext
) {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401 }
    );
  }

  const { id } = await params;

  try {
    const access = await findDocumentAccess(id, currentUser.id);

    if (!access) {
      return NextResponse.json(
        { error: "Document not found" },
        { status: 404 }
      );
    }

    const token = await createCollabToken({
      userId: currentUser.id,
      documentId: id,
    });

    return NextResponse.json(
      { token },
      {
        headers: {
          // Tickets are personal and short-lived: never cache them.
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Collab token error:", error);

    return NextResponse.json(
      { error: "Unable to start collaboration" },
      { status: 500 }
    );
  }
}
