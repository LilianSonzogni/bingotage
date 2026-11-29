// What the services keep, behind an interface each: in memory by default (the tests), in
// SQLite for the server (lot L5 writes those stores). The records are plain data, copied in and
// out, so that no caller holds what a store keeps.

/** A creator account: its password kept only as its Argon2id hash and salt (hex). */
export interface StoredAccount {
  readonly id: string;
  readonly identifier: string;
  readonly passwordHash: string;
  readonly salt: string;
}

export interface AccountStore {
  save(account: StoredAccount): void;
  byId(id: string): StoredAccount | undefined;
  byIdentifier(identifier: string): StoredAccount | undefined;
  remove(id: string): void;
  /** How many accounts there are. */
  count(): number;
}

export type GameStep = "VIEWING" | "RESERVING" | "PLAYING" | "CLOSED";

export interface StoredGrid {
  readonly id: string;
  /** The word of each cell, by its identifier; "" for the free centre. */
  readonly wordIds: readonly string[];
  readonly markedIndices: readonly number[];
  readonly reservedBy?: string;
}

/** A game as a store keeps it: its words in order, its last activity in epoch milliseconds. */
export interface StoredGame {
  readonly id: string;
  /** Its name; a game made without one has none. */
  readonly name?: string;
  readonly creatorId: string;
  readonly status: GameStep;
  readonly settings: {
    readonly size: number;
    readonly hasFreeCenter: boolean;
    readonly gridCount: number;
  };
  readonly grids: readonly StoredGrid[];
  readonly words: readonly { readonly id: string; readonly text: string }[];
  readonly lastActivity: number;
  readonly inactivityThresholdMs: number;
}

export interface GameStore {
  save(game: StoredGame): void;
  get(id: string): StoredGame | undefined;
  remove(id: string): void;
  /** The games of a creator, for their deletion with the account (R22). */
  byCreator(creatorId: string): StoredGame[];
}

export function memoryAccountStore(): AccountStore {
  const accounts = new Map<string, StoredAccount>();
  return {
    save: (account) => void accounts.set(account.id, { ...account }),
    byId: (id) => {
      const account = accounts.get(id);
      return account === undefined ? undefined : { ...account };
    },
    byIdentifier: (identifier) => {
      for (const account of accounts.values()) {
        if (account.identifier === identifier) return { ...account };
      }
      return undefined;
    },
    remove: (id) => void accounts.delete(id),
    count: () => accounts.size,
  };
}

export function memoryGameStore(): GameStore {
  const games = new Map<string, StoredGame>();
  return {
    save: (game) => void games.set(game.id, structuredClone(game)),
    get: (id) => {
      const game = games.get(id);
      return game === undefined ? undefined : structuredClone(game);
    },
    remove: (id) => void games.delete(id),
    byCreator: (creatorId) =>
      [...games.values()]
        .filter((game) => game.creatorId === creatorId)
        .map((game) => structuredClone(game)),
  };
}
