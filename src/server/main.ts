// The server: the routes and the built interface over HTTP, the play of the games over a
// WebSocket at /ws (app.ts), the accounts and games in the SQLite file. Nothing starts when the
// module loads: `startServer` does, from `start.ts` (npm start) or a test.
import { createServer } from "node:http";
import { resolve } from "node:path";

import { openApp } from "./app.ts";
import type { Registration } from "./auth.ts";
import type { Route } from "./http.ts";
import { serve } from "./static.ts";

/** Where the server listens, what it serves, where it keeps its data. */
export interface ServerOptions {
  readonly port: number;
  readonly host: string;
  /** The built interface. */
  readonly staticDir: string;
  /** The SQLite file (`:memory:` for the tests). */
  readonly database: string;
  /** The inactivity after which a game closes (R16): 24 hours unless given. */
  readonly inactivityThresholdMs?: number;
  /** The days the access log keeps a request (R16, R41): 30 unless given. */
  readonly logRetentionDays?: number;
  /** Behind a reverse proxy: the address of a request is the first of X-Forwarded-For. */
  readonly trustProxy?: boolean;
  /** Whether anyone may create an account: open unless given here; the environment of an
   * instance closes it unless REGISTRATION=open (optionsFromEnv). */
  readonly registration?: Registration;
}

const HOUR_MS = 60 * 60 * 1000;

/** How often the watched games are checked for inactivity. */
const SWEEP_MS = 60 * 1000;

export interface RunningServer {
  /** The port it listens on: the one asked, or the one given for port 0. */
  readonly port: number;
  close(): Promise<void>;
}

/** A positive number of the environment, or undefined when it is not set. */
function positive(value: string | undefined, name: string): number | undefined {
  if (value === undefined || value === "") return undefined;
  const number = Number(value);
  if (!(number > 0)) throw new Error(`${name} is a positive number`);
  return number;
}

/** REGISTRATION: closed unless set to open; any other value is refused at the start. */
function registrationOf(value: string | undefined): Registration {
  if (value === undefined || value === "" || value === "closed")
    return "closed";
  if (value === "open") return "open";
  throw new Error("REGISTRATION is open or closed");
}

/** The settings from the environment: PORT, HOST, DATABASE, STATIC_DIR, and the settings of
 * the instance INACTIVITY_HOURS (24), LOG_RETENTION_DAYS (30), TRUST_PROXY (1 behind a proxy),
 * REGISTRATION (closed: only the first account may be created; open: anyone may). */
export function optionsFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): ServerOptions {
  const hours = positive(env.INACTIVITY_HOURS, "INACTIVITY_HOURS");
  const days = positive(env.LOG_RETENTION_DAYS, "LOG_RETENTION_DAYS");
  return {
    port: Number(env.PORT ?? "8080"),
    host: env.HOST ?? "0.0.0.0",
    staticDir: env.STATIC_DIR ?? "dist",
    database: env.DATABASE ?? "app.sqlite",
    ...(hours === undefined ? {} : { inactivityThresholdMs: hours * HOUR_MS }),
    ...(days === undefined ? {} : { logRetentionDays: days }),
    ...(env.TRUST_PROXY === "1" ? { trustProxy: true } : {}),
    registration: registrationOf(env.REGISTRATION),
  };
}

/** Start the server; it is listening when the promise resolves. */
export function startServer(options: ServerOptions): Promise<RunningServer> {
  const root = resolve(options.staticDir);
  const app = openApp(options.database, {
    thresholdMs: options.inactivityThresholdMs ?? 24 * HOUR_MS,
    logRetentionDays: options.logRetentionDays ?? 30,
    trustProxy: options.trustProxy ?? false,
    registration: options.registration ?? "open",
  });
  // Each route in turn; the request none of them answers asks for a file of the interface.
  const answer: Route = async (request, response) => {
    app.log.record(request, response);
    for (const route of app.routes) {
      if (await route(request, response)) return true;
    }
    await serve(root, request, response);
    return true;
  };
  const server = createServer((request, response) => {
    answer(request, response).catch(() => {
      if (!response.headersSent) response.writeHead(500);
      response.end();
    });
  });
  app.live.attach(server);
  app.log.purge();
  const sweeping = setInterval(() => void app.sweep(), SWEEP_MS);
  sweeping.unref();

  const close = (): Promise<void> =>
    new Promise((done) => {
      clearInterval(sweeping);
      app.live.close();
      server.close(() => {
        app.db.close();
        done();
      });
    });
  return new Promise((ready, fail) => {
    server.once("error", fail);
    server.listen(options.port, options.host, () => {
      const address = server.address();
      const port =
        typeof address === "object" && address !== null
          ? address.port
          : options.port;
      ready({ port, close });
    });
  });
}
