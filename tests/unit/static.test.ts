import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ServerResponse } from "node:http";
import { afterAll, describe, expect, it } from "vitest";
import { serve } from "../../src/server/static.ts";
import { request } from "./http-fakes.ts";

const root = mkdtempSync(join(tmpdir(), "bingo-static-"));
writeFileSync(join(root, "index.html"), "<p>page</p>");
mkdirSync(join(root, "assets"));
writeFileSync(join(root, "assets", "app.js"), "run()");
afterAll(() => rmSync(root, { recursive: true, force: true }));

/** What `serve` answers for `url`: its status and body. */
async function served(url: string): Promise<{ status: number; body: string }> {
  let status = 0;
  let body = "";
  const res = {
    writeHead(code: number) {
      status = code;
      return this;
    },
    end(chunk?: Buffer | string) {
      body = chunk === undefined ? "" : chunk.toString();
      return this;
    },
  };
  await serve(root, request("GET", url), res as unknown as ServerResponse);
  return { status, body };
}

describe("the built interface", () => {
  it("serves its files, and the page for / ", async () => {
    expect(await served("/")).toEqual({ status: 200, body: "<p>page</p>" });
    expect(await served("/assets/app.js")).toEqual({
      status: 200,
      body: "run()",
    });
  });

  it("answers the pages of a game and of the players with the page itself", async () => {
    expect(await served("/games/0b7c-41")).toEqual({
      status: 200,
      body: "<p>page</p>",
    });
    expect(await served("/join/9f1e?game=0b7c-41")).toEqual({
      status: 200,
      body: "<p>page</p>",
    });
  });

  it("answers 404 for what is neither a file nor a page", async () => {
    expect((await served("/nothing")).status).toBe(404);
    expect((await served("/games/missing.js")).status).toBe(404);
  });

  it("serves nothing outside its directory", async () => {
    expect((await served("/%2e%2e/%2e%2e/etc/passwd")).status).not.toBe(200);
  });
});
