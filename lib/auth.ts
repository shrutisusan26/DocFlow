import { jwtVerify, SignJWT } from "jose";

const JWT_EXPIRATION = "7d";

// The collaboration ticket only has to live long enough to open the
// WebSocket. The provider asks for a fresh one on every (re)connect.
const COLLAB_TOKEN_EXPIRATION = "2m";

// "aud" (audience) says who a token is meant for. Each verifier only
// accepts its own audience, so a collab ticket can't be used as a
// login session, and a session token can't be sent to the collab server.
export const SESSION_AUDIENCE = "docflow-session";
export const COLLAB_AUDIENCE = "docflow-collab";

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not configured");
  }

  return new TextEncoder().encode(secret);
}

type TokenPayload = {
  userId: string;
  email: string;
};

export async function createAuthToken({
  userId,
  email,
}: TokenPayload) {
  return new SignJWT({ email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setAudience(SESSION_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(JWT_EXPIRATION)
    .sign(getJwtSecret());
}

export async function verifyAuthToken(token: string) {
  const { payload } = await jwtVerify(token, getJwtSecret(), {
    algorithms: ["HS256"],
    audience: SESSION_AUDIENCE,
  });

  if (!payload.sub) {
    throw new Error("Token does not contain a user ID");
  }

  return {
    userId: payload.sub,
    email:
      typeof payload.email === "string"
        ? payload.email
        : undefined,
  };
}

// A short-lived ticket that lets one user open one document on the
// collaboration server. The collab server verifies it in onAuthenticate
// (scripts/collaboration-server.mjs) and then re-checks the role in the DB.
export async function createCollabToken({
  userId,
  documentId,
}: {
  userId: string;
  documentId: string;
}) {
  return new SignJWT({ documentId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setAudience(COLLAB_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(COLLAB_TOKEN_EXPIRATION)
    .sign(getJwtSecret());
}
