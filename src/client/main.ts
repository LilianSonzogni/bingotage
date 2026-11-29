// The page: its header from the texts of the interface (R13, R24), then the page of the players
// for the link of a game (/join/...), or the screens of the creator: their home, or the page of
// one of their games.
import { t } from "../shared/i18n.ts";
import { createAuthUI } from "./auth-ui.ts";
import { creatorApp } from "./creator-app.ts";
import { creatorLive } from "./creator-live.ts";
import { creatorPages } from "./creator-pages.ts";
import { h } from "./dom.ts";
import { createGamesApi } from "./games-api.ts";
import { connectLive } from "./live-client.ts";
import { createPlayApi } from "./play-api.ts";
import { linkedGame, playerApp } from "./player-app.ts";
import { themeToggle } from "./theme.ts";

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (found === null) throw new Error(`The page has no #${id}`);
  return found;
}

document.title = t("app.name");
element("brand").replaceChildren(
  h("h1", {}, t("app.name")),
  h("p", { class: "tagline" }, t("app.tagline")),
  h("p", { class: "tagline2" }, t("app.tagline2")),
);

themeToggle(element("theme"), {
  root: document.documentElement,
  storage: () => window.localStorage,
  prefersDark: () => window.matchMedia("(prefers-color-scheme: dark)").matches,
});

const connect = (
  gameId: string,
  handlers: Parameters<typeof connectLive>[1],
): ReturnType<typeof connectLive> => connectLive(gameId, handlers);

if (window.location.pathname.startsWith("/join/")) {
  void playerApp(element("app"), {
    gameId: linkedGame(window.location.search),
    api: createPlayApi(),
    connect,
  });
} else {
  void creatorApp(element("app"), {
    auth: createAuthUI(),
    bar: element("account"),
    home: (root, _user, sessionLost) => {
      void creatorPages(
        root,
        {
          api: createGamesApi(),
          location: window.location,
          navigate: (url) => window.location.assign(url),
          extra: creatorLive(connect, window.location.origin),
        },
        sessionLost,
      );
    },
  });
}
