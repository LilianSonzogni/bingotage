// The authentication of the creator, as the page asks the server for it (R1, R32, R51).
import type { User } from "../shared/auth.ts";
import { ApiError, requestJson } from "./http.ts";

export interface AuthUI {
  /** Log in: the server sets the session cookie; the creator. */
  login(identifier: string, password: string): Promise<User>;
  /** Create the account (not logged in yet): the creator. */
  register(identifier: string, password: string): Promise<User>;
  /** The creator of the session cookie, or null without a valid session. */
  getCurrentUser(): Promise<User | null>;
  /** End the session: the server forgets it and clears its cookie. */
  logout(): Promise<void>;
  /** Delete the account and all its games at once, its password given again (R22). */
  deleteAccount(password: string): Promise<void>;
  /** Whether a new account may be created on the instance (REGISTRATION). */
  registrationOpen?(): Promise<boolean>;
}

function userOf(data: unknown): User {
  if (typeof data === "object" && data !== null) {
    const { id, identifier } = data as Record<string, unknown>;
    if (typeof id === "string" && typeof identifier === "string") {
      return { id, identifier };
    }
  }
  throw new Error("The server answered without a creator");
}

export function createAuthUI(): AuthUI {
  return {
    login: async (identifier, password) =>
      userOf(
        await requestJson("POST", "/api/auth/login", { identifier, password }),
      ),
    register: async (identifier, password) =>
      userOf(
        await requestJson("POST", "/api/auth/register", {
          identifier,
          password,
        }),
      ),
    getCurrentUser: async () => {
      try {
        return userOf(await requestJson("GET", "/api/user/current"));
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    logout: async () => {
      await requestJson("POST", "/api/auth/logout");
    },
    deleteAccount: async (password) => {
      await requestJson("DELETE", "/api/user/current", { password });
    },
    registrationOpen: async () => {
      const data = await requestJson("GET", "/api/auth/registration");
      return (data as { open?: unknown } | null)?.open !== false;
    },
  };
}
