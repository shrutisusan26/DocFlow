import { prisma } from "@/lib/prisma";

export type DocumentRole = "OWNER" | "EDITOR" | "VIEWER";

// Finds a document and works out the user's role on it.
// Returns null when the document doesn't exist OR the user has no access,
// so callers can answer 404 in both cases (we don't reveal which documents exist).
export async function findDocumentAccess(
  documentId: string,
  userId: string
) {
  const document = await prisma.document.findUnique({
    where: {
      id: documentId,
    },
    include: {
      permissions: {
        where: {
          userId,
        },
        select: {
          role: true,
        },
      },
    },
  });

  if (!document) {
    return null;
  }

  const role: DocumentRole | undefined =
    document.ownerId === userId
      ? "OWNER"
      : document.permissions[0]?.role;

  if (!role) {
    return null;
  }

  return {
    document,
    role,
  };
}
