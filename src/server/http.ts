// What the routes of the server share: the session cookie, the JSON of a request and of an
// answer. Each route answers the requests it knows and leaves the others untouched.
import type { IncomingMessage, ServerResponse } from "node:http";

/** The HttpOnly cookie that holds the session of a creator (R32, R51). */
export const SESSION_COOKIE = "session";

/** A route of the server: true when it answered the request, false to let another try. */
export type Route = (
  req: IncomingMessage,
  res: ServerResponse,
) => Promise<boolean>;

/** The largest body a route reads: 200 words of 50 characters fit many times. */
const MAX_BODY = 64 * 1024;

export function sessionCookie(sessionId: string): string {
  return `${SESSION_COOKIE}=${encodeURIComponent(sessionId)}; HttpOnly; Secure; SameSite=Lax; Path=/`;
}

/** The cookie that ends the session in the browser. */
export function clearedSessionCookie(): string {
  return `${SESSION_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

/** The value of the cookie `name` the request carries; undefined without one. */
export function cookieOf(
  req: IncomingMessage,
  name: string,
): string | undefined {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name && value.length > 0) {
      return decodeURIComponent(value.join("="));
    }
  }
  return undefined;
}

/** The session the request carries in its cookie; undefined without one. */
export function sessionOf(req: IncomingMessage): string | undefined {
  return cookieOf(req, SESSION_COOKIE);
}

/** A cookie for a year, HttpOnly like the session (the token of a player). */
export function lastingCookie(name: string, value: string): string {
  return `${name}=${encodeURIComponent(value)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=31536000`;
}

/** The path of the request, without its query. */
export function pathOf(req: IncomingMessage): string {
  return new URL(req.url ?? "/", "http://localhost").pathname;
}

/** The JSON body of the request; undefined when it is empty, too long or not JSON. */
export async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer | string>) {
    const piece = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
    size += piece.length;
    if (size > MAX_BODY) return undefined;
    chunks.push(piece);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  if (text === "") return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/** The fields of a JSON object; none for anything else. */
export function fields(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** The answer: its status, and its body as JSON when there is one. */
export function send(
  res: ServerResponse,
  status: number,
  body?: unknown,
): void {
  res.statusCode = status;
  if (body === undefined) {
    res.end();
    return;
  }
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

/** The message of an error, for the answer of a refused request. */
export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Request refused";
}
