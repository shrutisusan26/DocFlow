import "dotenv/config";

import { PrismaClient } from "@prisma/client";
import { Database } from "@hocuspocus/extension-database";
import { Server } from "@hocuspocus/server";
import { TiptapTransformer } from "@hocuspocus/transformer";
import StarterKit from "@tiptap/starter-kit";
import { jwtVerify } from "jose";
import * as Y from "yjs";

const prisma = new PrismaClient();

const PORT = Number(process.env.COLLAB_PORT ?? 1234);

// Must match COLLAB_AUDIENCE in lib/auth.ts.
const COLLAB_AUDIENCE = "docflow-collab";

// Tiptap keeps its content in this Yjs fragment.
const FIELD_NAME = "default";

if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET is not configured");
}

const jwtSecret = new TextEncoder().encode(
  process.env.JWT_SECRET
);

function getDocumentId(documentName) {
  const prefix = "document.";

  if (!documentName.startsWith(prefix)) {
    return null;
  }

  return documentName.slice(prefix.length);
}

// Same rule as lib/document-access.ts: owner, or a DocumentPermission row.
async function findRole(documentId, userId) {
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: {
      ownerId: true,
      permissions: {
        where: { userId },
        select: { role: true },
      },
    },
  });

  if (!document) {
    return null;
  }

  if (document.ownerId === userId) {
    return "OWNER";
  }

  return document.permissions[0]?.role ?? null;
}

const collaborationServer = new Server({
  port: PORT,

  // The "door check". Runs once per document a client tries to open.
  // Throwing an error refuses the connection; the browser gets
  // "permission-denied" and never receives the document.
  async onAuthenticate({
    token,
    documentName,
    connectionConfig,
  }) {
    const documentId = getDocumentId(documentName);

    if (!documentId || !token) {
      throw new Error("Not authorized");
    }

    let payload;

    try {
      ({ payload } = await jwtVerify(token, jwtSecret, {
        algorithms: ["HS256"],
        audience: COLLAB_AUDIENCE,
      }));
    } catch {
      throw new Error("Invalid or expired token");
    }

    // A ticket is only valid for the document it was issued for.
    if (!payload.sub || payload.documentId !== documentId) {
      throw new Error("Not authorized");
    }

    // Look the role up fresh: access may have been removed since
    // the ticket was issued.
    const role = await findRole(documentId, payload.sub);

    if (!role) {
      throw new Error("Not authorized");
    }

    // Viewers receive live updates but the server drops their edits.
    connectionConfig.readOnly = role === "VIEWER";

    // Whatever we return is stored as this connection's "context".
    return {
      userId: payload.sub,
      role,
    };
  },

  extensions: [
    new Database({
      // Load: called when the first person opens a document.
      fetch: async ({ documentName }) => {
        const documentId = getDocumentId(documentName);

        if (!documentId) {
          return null;
        }

        const document = await prisma.document.findUnique({
          where: { id: documentId },
          select: {
            content: true,
            yjsState: true,
          },
        });

        if (!document) {
          return null;
        }

        if (document.yjsState) {
          return new Uint8Array(document.yjsState);
        }

        if (!document.content) {
          return null;
        }

        // Older documents only have Tiptap JSON: convert them to Yjs once.
        const ydoc = TiptapTransformer.toYdoc(
          document.content,
          FIELD_NAME,
          [StarterKit]
        );

        const initialState = Y.encodeStateAsUpdate(ydoc);

        await prisma.document.update({
          where: { id: documentId },
          data: { yjsState: initialState },
        });

        console.log(`Converted existing content for ${documentName}`);

        return initialState;
      },

      // Save: called a couple of seconds after edits stop (debounced).
      store: async ({ documentName, state, document }) => {
        const documentId = getDocumentId(documentName);

        if (!documentId) {
          return;
        }

        // yjsState is the source of truth. We also keep a readable
        // JSON copy in `content` for previews, search and exports.
        const content = TiptapTransformer.fromYdoc(
          document,
          FIELD_NAME
        );

        const result = await prisma.document.updateMany({
          where: { id: documentId },
          data: {
            yjsState: state,
            content,
          },
        });

        if (result.count > 0) {
          console.log(`Stored ${documentName}`);
        }
      },
    }),
  ],
});

collaborationServer.listen();

async function shutDown() {
  // destroy() saves any pending changes before closing.
  await collaborationServer.destroy();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", shutDown);
process.on("SIGTERM", shutDown);
