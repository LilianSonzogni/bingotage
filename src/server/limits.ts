// The limits against flooding (R25, R36, R43), never per IP address: the players of a room share
// one connection. Each page of play has its budget of messages; each creator account, a delay
// that grows after failed logins.
import type { AuthService } from "./auth.ts";

/** A budget of `capacity` messages, given back at `perSecond`, per key (a player, a session). */
export function rateLimit(
  capacity: number,
  perSecond: number,
  now: () => number = Date.now,
): (key: string) => boolean {
  const buckets = new Map<string, { tokens: number; at: number }>();
  return (key) => {
    const time = now();
    const bucket = buckets.get(key) ?? { tokens: capacity, at: time };
    const tokens = Math.min(
      capacity,
      bucket.tokens + ((time - bucket.at) / 1000) * perSecond,
    );
    buckets.delete(key);
    if (buckets.size >= 10_000) {
      const oldest = buckets.keys().next().value;
      if (oldest !== undefined) buckets.delete(oldest);
    }
    const allowed = tokens >= 1;
    buckets.set(key, { tokens: allowed ? tokens - 1 : tokens, at: time });
    return allowed;
  };
}

/** The failed logins of an account: free for the first ones, then a delay that doubles. */
export interface LoginThrottle {
  /** The seconds to wait before trying again with this identifier; 0 when it may try now. */
  wait(identifier: string): number;
  failed(identifier: string): void;
  succeeded(identifier: string): void;
}

export const FREE_FAILURES = 3;
export const MAX_DELAY_S = 300;

export function loginThrottle(now: () => number = Date.now): LoginThrottle {
  const accounts = new Map<string, { failures: number; until: number }>();
  return {
    wait(identifier) {
      const entry = accounts.get(identifier);
      if (entry === undefined) return 0;
      return Math.max(0, Math.ceil((entry.until - now()) / 1000));
    },
    failed(identifier) {
      const failures = (accounts.get(identifier)?.failures ?? 0) + 1;
      const delay =
        failures <= FREE_FAILURES
          ? 0
          : Math.min(MAX_DELAY_S, 2 ** (failures - FREE_FAILURES));
      accounts.delete(identifier);
      if (accounts.size >= 10_000) {
        const oldest = accounts.keys().next().value;
        if (oldest !== undefined) accounts.delete(oldest);
      }
      accounts.set(identifier, { failures, until: now() + delay * 1000 });
    },
    succeeded(identifier) {
      accounts.delete(identifier);
    },
  };
}

/** The authentication, its logins held back by `throttle` after failures (R25, R36). */
export function throttled(
  auth: AuthService,
  throttle: LoginThrottle,
): AuthService {
  return {
    ...auth,
    async login(identifier, password) {
      const wait = throttle.wait(identifier);
      if (wait > 0) throw new Error(`Too many attempts, retry in ${wait} s`);
      try {
        const session = await auth.login(identifier, password);
        throttle.succeeded(identifier);
        return session;
      } catch (error) {
        if (error instanceof Error && error.message === "Invalid credentials") {
          throttle.failed(identifier);
        }
        throw error;
      }
    },
  };
}
