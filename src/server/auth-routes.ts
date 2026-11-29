import type { User } from "../shared/auth.ts";
import { REGISTRATION_CLOSED, type AuthService } from "./auth.ts";
import {
  clearedSessionCookie,
  fields,
  messageOf,
  pathOf,
  readJson,
  send,
  sessionCookie,
  sessionOf,
  type Route,
} from "./http.ts";

/** The creator the current-user route answers with (R51). */
export type { User };

interface Credentials {
  readonly identifier: string;
  readonly password: string;
}

function credentials(body: unknown): Credentials | undefined {
  const { identifier, password } = fields(body);
  return typeof identifier === "string" && typeof password === "string"
    ? { identifier, password }
    : undefined;
}

const NO_CREDENTIALS = { error: "An identifier and a password are needed" };

/** The status of each refusal of a registration; others are 400. */
const REGISTER_STATUS: Readonly<Record<string, number>> = {
  "Identifier already taken": 409,
  [REGISTRATION_CLOSED]: 403,
};

/** The authentication of the creator that the client of L1 calls (R1, R32, R51): register,
 * login with its HttpOnly session cookie, the current creator, logout, and whether a new
 * account may be created (REGISTRATION). Other requests: false. */
export function authRoutes(auth: AuthService): Route {
  return async (req, res) => {
    const path = pathOf(req);
    if (req.method === "POST" && path === "/api/auth/register") {
      const given = credentials(await readJson(req));
      if (given === undefined) {
        send(res, 400, NO_CREDENTIALS);
        return true;
      }
      try {
        send(res, 201, await auth.register(given.identifier, given.password));
      } catch (error) {
        const message = messageOf(error);
        send(res, REGISTER_STATUS[message] ?? 400, { error: message });
      }
      return true;
    }
    if (req.method === "GET" && path === "/api/auth/registration") {
      send(res, 200, { open: auth.registrationOpen?.() ?? true });
      return true;
    }
    if (req.method === "POST" && path === "/api/auth/login") {
      const given = credentials(await readJson(req));
      if (given === undefined) {
        send(res, 400, NO_CREDENTIALS);
        return true;
      }
      try {
        const session = await auth.login(given.identifier, given.password);
        // A new session at each login: its cookie replaces the one before (R32).
        res.setHeader("Set-Cookie", sessionCookie(session.sessionId));
        const user: User = { id: session.userId, identifier: given.identifier };
        send(res, 200, user);
      } catch (error) {
        const message = messageOf(error);
        const wait = /^Too many attempts, retry in (\d+) s$/.exec(message)?.[1];
        // After repeated failures on an account, the next try waits (R25, R36).
        if (wait !== undefined) res.setHeader("Retry-After", wait);
        send(res, wait === undefined ? 401 : 429, { error: message });
      }
      return true;
    }
    if (req.method === "GET" && path === "/api/user/current") {
      const sessionId = sessionOf(req);
      const user =
        sessionId === undefined ? null : await auth.verifySession(sessionId);
      if (user === null) {
        send(res, 401, { error: "Not logged in" });
      } else {
        send(res, 200, user);
      }
      return true;
    }
    if (req.method === "POST" && path === "/api/auth/logout") {
      const sessionId = sessionOf(req);
      if (sessionId !== undefined) await auth.logout?.(sessionId);
      res.setHeader("Set-Cookie", clearedSessionCookie());
      send(res, 204);
      return true;
    }
    return false;
  };
}
