// What the tests of the screens share: an AuthUI without a server, and the gestures of a person.
import { vi } from "vitest";
import type {
  CreatorGame,
  GameSummary,
  PlayerGame,
  WordChange,
} from "../../src/shared/api.ts";
import type {
  ClientMessage,
  ServerMessage,
} from "../../src/shared/protocol.ts";
import type { User } from "../../src/shared/auth.ts";
import type { AuthUI } from "../../src/client/auth-ui.ts";
import type { GamesApi } from "../../src/client/games-api.ts";
import type {
  LiveConnection,
  LiveHandlers,
} from "../../src/client/live-client.ts";
import { ApiError } from "../../src/client/http.ts";

export const ANA: User = { id: "u1", identifier: "ana" };

/** An AuthUI: `current` is the creator of the session; register refuses "taken". */
export function fakeAuth(current: User | null = null) {
  return {
    login: vi.fn(async (identifier: string, password: string) => {
      if (password !== "a long password")
        throw new ApiError(401, "Invalid credentials");
      return { id: "u1", identifier };
    }),
    register: vi.fn(async (identifier: string) => {
      if (identifier === "taken")
        throw new ApiError(409, "Identifier already taken");
      return { id: "u1", identifier };
    }),
    getCurrentUser: vi.fn(async () => current),
    logout: vi.fn(async () => undefined),
    deleteAccount: vi.fn(async (password: string) => {
      if (password !== "a long password")
        throw new ApiError(403, "Invalid credentials");
    }),
  } satisfies AuthUI;
}

/** A new root element in the document. */
export function rootElement(): HTMLElement {
  document.body.replaceChildren();
  const root = document.createElement("div");
  document.body.append(root);
  return root;
}

/** The element `selector` under `root`; the test fails without it. */
export function find<T extends Element = HTMLElement>(
  root: ParentNode,
  selector: string,
): T {
  const found = root.querySelector<T>(selector);
  if (found === null) throw new Error(`no ${selector}`);
  return found;
}

/** Type `value` in the field `selector`. */
export function type(root: ParentNode, selector: string, value: string): void {
  const input = find<HTMLInputElement | HTMLTextAreaElement>(root, selector);
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

/** Submit the form `selector`, as its button would. */
export function submit(root: ParentNode, selector: string): void {
  find(root, selector).dispatchEvent(
    new Event("submit", { bubbles: true, cancelable: true }),
  );
}

/** The text of the element `selector`, its spaces collapsed. */
export function textOf(root: ParentNode, selector: string): string {
  return (find(root, selector).textContent ?? "").replace(/\s+/g, " ").trim();
}

/** Let the promises started by an event settle. */
export function settle(): Promise<void> {
  return new Promise((done) => setTimeout(done, 0));
}

/** A game of 3×3 with a free centre and two grids, as its creator sees it. */
export function creatorGame(overrides: Partial<CreatorGame> = {}): CreatorGame {
  const words = Array.from({ length: 9 }, (_, i) => ({
    id: `word${i}`,
    text: `mot ${i}`,
    used: i < 8,
  }));
  const cells = [
    "word0",
    "word1",
    "word2",
    "word3",
    "",
    "word4",
    "word5",
    "word6",
    "word7",
  ];
  return {
    id: "g1",
    name: "Réunion du lundi",
    status: "VIEWING",
    settings: { size: 3, hasFreeCenter: true, gridCount: 2 },
    words,
    grids: [
      { id: "a", cells, marked: [] },
      { id: "b", cells: [...cells].reverse(), marked: [] },
    ],
    joinUrl: "/join/token?game=g1",
    lastActivity: 0,
    ...overrides,
  };
}

/** A GamesApi without a server: it answers with `game`. */
export function fakeGamesApi(game: CreatorGame = creatorGame()) {
  return {
    list: vi.fn(async (): Promise<GameSummary[]> => []),
    get: vi.fn(async () => game),
    create: vi.fn(async () => ({
      gameId: "g1",
      sessionUrl: "/join/token?game=g1",
    })),
    updateWords: vi.fn(
      async (_gameId: string, _changes: readonly WordChange[]) => undefined,
    ),
    advance: vi.fn(async () => undefined),
    remove: vi.fn(async () => undefined),
    rename: vi.fn(async (_gameId: string, _name: string) => undefined),
  } satisfies GamesApi;
}

/** A game of 3×3 with a free centre and two grids, as a player sees it. */
export function playerGame(overrides: Partial<PlayerGame> = {}): PlayerGame {
  const { settings, grids } = creatorGame();
  return {
    id: "g1",
    name: "Réunion du lundi",
    status: "RESERVING",
    settings,
    words: creatorGame().words.map(({ id, text }) => ({ id, text })),
    grids,
    me: { pseudo: "Zoé" },
    creator: false,
    ...overrides,
  };
}

/** A WebSocket of a game without a server: the test plays the server. */
export function fakeLive() {
  let handlers: LiveHandlers | undefined;
  const sent: ClientMessage[] = [];
  const connect = vi.fn(
    (_gameId: string, given: LiveHandlers): LiveConnection => {
      handlers = given;
      return {
        send: (message) => {
          sent.push(message);
          return true;
        },
        close: vi.fn(),
      };
    },
  );
  const server = {
    open: () => handlers?.onOpen(),
    close: () => handlers?.onClose(),
    send: (message: ServerMessage) => handlers?.onMessage(message),
  };
  return { connect, sent, server };
}
