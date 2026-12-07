# Bingotage

*Transformez votre temps perdu en partie gagnée* — *L'art de survivre aux discours interminables*

*Turn your lost time into a game won* — *The art of surviving endless speeches*

Bingotage makes bingo grids from a list of words, to play with friends, colleagues or family
during a conference, a speech or a class. The creator prepares the game from their account; the
players join it from a link in their browser, without an account, take a grid and mark the
words they hear. The creator follows everything live and announces the winner.

## Screenshots

*Coming soon.*

## Features

- **Creator account**: an identifier and a password, no e-mail.
- **Game**: a name, grids from 1×1 to 14×14 (a free centre when the size is odd), 1 to 60
  grids, up to 200 words of at most 50 characters, one per line; the number of words needed
  (one per cell) is computed and checked.
- **Steps validated by the creator**: the players see the grids, then reserve theirs (one per
  player), then mark their cells; the creator closes the game.
- **Link of the players**: copied, shared from the phone, or shown as a large QR code, to
  project it or hold out a phone.
- **Players without an account**: a pseudonym (accents welcome); everyone sees every grid and
  who took it, the marked cells stay visible to their player and to the creator only.
- **Live follow-up**: grids taken, cells marked per player, a bingo alert (row, column or
  diagonal) for the creator alone; the creator may play too without losing the follow-up.
- **Words editable during the game**: a changed word changes on every grid, the marked cells
  stay marked.
- **Word lists as files**: a text file, one word per line, imported into a new game or added
  to the words of a game, and exported from either, to reuse a list from one game to the next.
- **End of a game**: by the creator, or after 24 hours without any action of play; a closed
  game stays viewable with its results until its creator deletes it. The creator may also
  delete their account, and all their games with it.
- **Interface in French**, its texts grouped for a translation.

## Technical overview

- **Stack**: TypeScript throughout; a Node 26 server (HTTP, and WebSocket with `ws`) that runs
  the TypeScript as it is; a page without a framework, built by Vite; tests with vitest
  (happy-dom for the screens) and Playwright (desktop and mobile browsers).
- **Storage**: a single SQLite file through `node:sqlite` (accounts, games, access log),
  prepared statements only; passwords hashed with Argon2id; no external service.
- **Real time**: one WebSocket per page of a game, bound to the HttpOnly cookies; the server
  checks every action and sends only the changes, to those allowed to see them.

## Installation and deployment

With Docker Compose, on the machine that will host Bingotage:

    git clone https://github.com/LilianSonzogni/bingotage.git && cd bingotage
    docker compose up --build -d

The application listens on `127.0.0.1:8080` of the host only, its data in the volume
`donnees`.

Once it is online, create your account right away: the registration is closed by default
(`REGISTRATION`), so only the first account can be created. Set `REGISTRATION: "open"` to let
anyone create one.

**An HTTPS proxy is required** in front of it (Caddy, nginx, Traefik, or a tunnel that
terminates TLS): the session cookie is `Secure`, so browsers send it over HTTPS only (or to
`localhost`). The proxy must pass the WebSocket `/ws` (for nginx: `proxy_http_version 1.1` and
the `Upgrade` and `Connection` headers).

Settings (environment variables, in `docker-compose.yml`):

| Variable | Default | Meaning |
| --- | --- | --- |
| `INACTIVITY_HOURS` | `24` | hours without any action of play after which a game closes |
| `LOG_RETENTION_DAYS` | `30` | days the access log keeps a request |
| `TRUST_PROXY` | `1` (compose) | read the address of a visitor from the `X-Forwarded-For` of the proxy |
| `REGISTRATION` | `closed` | `closed`: only the first account can be created (yours, right after the installation), then the login screen offers no new account and the server refuses it; `open`: anyone can create an account |
| `PORT`, `HOST`, `DATABASE`, `STATIC_DIR` | `8080`, `0.0.0.0`, `/data/app.sqlite`, `dist` | where it listens, its base, the built interface |

Without Docker (Node 26 or later): `npm ci && npm run build && npm start`. To develop:
`npm run check:format`, `npm run check:lint`, `npm run check:types`, `npm test`,
`npm run test:e2e`.

### Your data, and who is responsible for it

**Whoever deploys an instance of Bingotage is responsible for the data it hosts**: the accounts
of its creators, their games and the pseudonyms of their players, and its access log. Inform
the people who use it, and answer their requests, as the law of your country requires (in the
European Union, the GDPR).

What the software keeps, by default:

- **Creator accounts**: an identifier, and the password as an Argon2id hash with its salt,
  never the password itself; kept until the account is deleted. Without an e-mail address, a
  forgotten password cannot be recovered.
- **Games**: their name, settings, words, grids, marked cells and the pseudonyms of their
  players, attached to the result. Never deleted automatically: after 24 hours without any
  action they close, and stay viewable until their creator deletes them. Deleting an account
  deletes its games at once.
- **Players**: no account; their browser keeps a random token in a cookie, the server keeps
  only its hash, with the pseudonym given in each game joined.
- **Access log**: the time, the method, the path (without its query, the identifiers of games
  masked), the status and the address with its last part masked (`203.0.113.0`); neither a
  password nor a word nor a pseudonym. Each line is deleted after 30 days
  (`LOG_RETENTION_DAYS`); deleting an account does not delete it sooner.
- **Sessions** of the creators: in memory only, for 24 hours of inactivity or 7 days at most.

The SQLite file is readable by the user of the server alone (mode 0600). No font or script
from elsewhere, no cookie but the ones above.

## License

AGPL-3.0-or-later: see `LICENSE`.
