// A request and an answer as node:http gives them to a route, without a socket.
import type { IncomingMessage, ServerResponse } from "node:http";
import { Readable } from "node:stream";
import type { Route } from "../../src/server/http.ts";

/** A request: its body readable as JSON, its method, url and cookie set. */
export function request(
  method: string,
  url: string,
  body?: unknown,
  cookie?: string,
): IncomingMessage {
  const chunks = body === undefined ? [] : [Buffer.from(JSON.stringify(body))];
  const req = Readable.from(chunks) as IncomingMessage;
  req.method = method;
  req.url = url;
  req.headers = cookie === undefined ? {} : { cookie };
  return req;
}

/** What a route answers: its status, headers and body. */
export class FakeResponse {
  statusCode = 200;
  headers: Record<string, string> = {};
  body = "";
  ended = false;
  setHeader(name: string, value: string): this {
    this.headers[name.toLowerCase()] = value;
    return this;
  }
  end(chunk?: string): this {
    this.body += chunk ?? "";
    this.ended = true;
    return this;
  }
  json(): unknown {
    return JSON.parse(this.body) as unknown;
  }
}

/** The request given to the route: whether it answered, and what. */
export async function call(
  route: Route,
  req: IncomingMessage,
): Promise<{ handled: boolean; res: FakeResponse }> {
  const res = new FakeResponse();
  const handled = await route(req, res as unknown as ServerResponse);
  return { handled, res };
}
