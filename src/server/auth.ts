import { argon2, randomBytes } from "node:crypto";
import type { User, AuthSession } from "../shared/auth.ts";
import { memoryAccountStore, type AccountStore } from "./stores.ts";

interface InternalSession {
  userId: string;
  createdAt: number;
  lastActivity: number;
}

export interface AuthService {
  register(identifier: string, password: string): Promise<User>;
  login(identifier: string, password: string): Promise<AuthSession>;
  verifySession(sessionId: string): Promise<User | null>;
  /** End a session: it is no longer valid. */
  logout?(sessionId: string): Promise<void>;
  /** Whether a new account may be created now: registration open, or no account yet. */
  registrationOpen?(): boolean;
}

/** Whether anyone may create an account on the instance (REGISTRATION). Closed, only the first
 * account may be created: the one of whoever installs the instance. */
export type Registration = "open" | "closed";

const IDENTIFIER_REGEX = /^[a-zA-Z0-9_-]+$/;
const MIN_IDENTIFIER_LENGTH = 3;
const MAX_IDENTIFIER_LENGTH = 20;
// The minimum of NIST SP 800-63B for a password chosen by its user (R32).
const MIN_PASSWORD_LENGTH = 8;
/** The refusal of a new account when the registration of the instance is closed. */
export const REGISTRATION_CLOSED = "Registration is closed on this instance";
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const SESSION_INACTIVE_LIMIT_MS = 24 * 60 * 60 * 1000;

function hashPassword(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const settings = {
      message: password,
      nonce: salt,
      parallelism: 1,
      tagLength: 32,
      memory: 19456,
      passes: 2,
    };
    argon2("argon2id", settings, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

async function verifyPassword(
  password: string,
  hash: Buffer,
  salt: Buffer,
): Promise<boolean> {
  const newHash = await hashPassword(password, salt);
  return newHash.equals(hash);
}

/** The accounts go through `accounts`: in memory by default, SQLite for the server (lot L5).
 * The sessions stay in memory: once lost, the creator logs in again (R32). */
export function createAuthService(
  accounts: AccountStore = memoryAccountStore(),
  registration: Registration = "open",
): AuthService {
  const sessions = new Map<string, InternalSession>();
  const registrationOpen = (): boolean =>
    registration === "open" || accounts.count() === 0;

  return {
    registrationOpen,
    async register(identifier: string, password: string): Promise<User> {
      // Refused before the cost of the hash, and again just before the account is saved: no
      // await between that check and the save, so two first accounts cannot both pass.
      if (!registrationOpen()) throw new Error(REGISTRATION_CLOSED);
      if (
        identifier.length < MIN_IDENTIFIER_LENGTH ||
        identifier.length > MAX_IDENTIFIER_LENGTH
      ) {
        throw new Error("Invalid identifier length");
      }

      if (!IDENTIFIER_REGEX.test(identifier)) {
        throw new Error("Invalid identifier format");
      }

      if (password.length < MIN_PASSWORD_LENGTH) {
        throw new Error("Password too short");
      }

      const id = randomBytes(16).toString("hex");
      const salt = randomBytes(16);
      const passwordHash = await hashPassword(password, salt);

      if (!registrationOpen()) throw new Error(REGISTRATION_CLOSED);
      if (accounts.byIdentifier(identifier) !== undefined) {
        throw new Error("Identifier already taken");
      }
      accounts.save({
        id,
        identifier,
        passwordHash: passwordHash.toString("hex"),
        salt: salt.toString("hex"),
      });

      return { id, identifier };
    },

    async login(identifier: string, password: string): Promise<AuthSession> {
      if (!identifier) {
        throw new Error("Identifier required");
      }

      if (!password) {
        throw new Error("Password required");
      }

      const user = accounts.byIdentifier(identifier);
      if (user === undefined) {
        throw new Error("Invalid credentials");
      }
      const userId = user.id;

      const valid = await verifyPassword(
        password,
        Buffer.from(user.passwordHash, "hex"),
        Buffer.from(user.salt, "hex"),
      );
      if (!valid) {
        throw new Error("Invalid credentials");
      }

      const sessionId = randomBytes(32).toString("hex");
      const now = Date.now();

      sessions.set(sessionId, {
        userId,
        createdAt: now,
        lastActivity: now,
      });

      return { sessionId, userId };
    },

    async verifySession(sessionId: string): Promise<User | null> {
      const session = sessions.get(sessionId);
      if (session === undefined) {
        return null;
      }

      const now = Date.now();
      const age = now - session.createdAt;
      const inactive = now - session.lastActivity;

      if (age > SESSION_MAX_AGE_MS || inactive > SESSION_INACTIVE_LIMIT_MS) {
        sessions.delete(sessionId);
        return null;
      }

      session.lastActivity = now;

      const user = accounts.byId(session.userId);
      if (user === undefined) {
        return null;
      }

      return { id: user.id, identifier: user.identifier };
    },

    logout(sessionId: string): Promise<void> {
      sessions.delete(sessionId);
      return Promise.resolve();
    },
  };
}
