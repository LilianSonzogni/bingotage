// The built interface, served as files from its directory; nothing outside it.
import { readFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join, resolve, sep } from "node:path";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".json": "application/json",
};

/** The pages of the interface that are no file: the page itself (index.html) shows them. */
const PAGES = /^\/(games|join)\/[^.]+$/;

/** The file the request asks for under `root` (its index.html for a directory, and for the
 * pages of a game), or 404. */
export async function serve(
  root: string,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const asked = decodeURIComponent(
    new URL(request.url ?? "/", "http://local").pathname,
  );
  const path = PAGES.test(asked) ? "/index.html" : asked;
  const file = resolve(
    join(root, path.endsWith("/") ? `${path}index.html` : path),
  );
  if (file !== root && !file.startsWith(root + sep)) {
    response.writeHead(403).end();
    return;
  }
  try {
    const body = await readFile(file);
    response.writeHead(200, {
      "content-type": TYPES[extname(file)] ?? "application/octet-stream",
    });
    response.end(body);
  } catch {
    response
      .writeHead(404, { "content-type": "text/plain; charset=utf-8" })
      .end("Not found");
  }
}
