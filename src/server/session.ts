import crypto from "node:crypto";

export interface SessionService {
  generateSessionUrl(gameId: string): string;
}

export function createSessionService(): SessionService {
  return {
    generateSessionUrl(gameId: string) {
      const token = crypto.randomUUID();
      const encodedGameId = encodeURIComponent(gameId);
      return `/join/${token}?game=${encodedGameId}`;
    },
  };
}
