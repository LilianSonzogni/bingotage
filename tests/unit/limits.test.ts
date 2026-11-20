import { describe, expect, it } from "vitest";
import { createAuthService } from "../../src/server/auth.ts";
import {
  FREE_FAILURES,
  loginThrottle,
  MAX_DELAY_S,
  rateLimit,
  throttled,
} from "../../src/server/limits.ts";

describe("the budget of messages of a page (R36)", () => {
  it("allows a burst, then one message per refill, per key", () => {
    let time = 0;
    const allow = rateLimit(3, 2, () => time);
    expect([allow("a"), allow("a"), allow("a"), allow("a")]).toEqual([
      true,
      true,
      true,
      false,
    ]);
    expect(allow("b")).toBe(true);
    time = 500;
    expect([allow("a"), allow("a")]).toEqual([true, false]);
    time = 10_000;
    expect([allow("a"), allow("a"), allow("a"), allow("a")]).toEqual([
      true,
      true,
      true,
      false,
    ]);
  });
});

describe("the delay after failed logins, per account (R25, R36)", () => {
  it("is free for the first failures, then doubles, up to its maximum", () => {
    let time = 0;
    const throttle = loginThrottle(() => time);
    for (let i = 0; i < FREE_FAILURES; i++) throttle.failed("ana");
    expect(throttle.wait("ana")).toBe(0);
    throttle.failed("ana");
    expect(throttle.wait("ana")).toBe(2);
    throttle.failed("ana");
    expect(throttle.wait("ana")).toBe(4);
    for (let i = 0; i < 20; i++) throttle.failed("ana");
    expect(throttle.wait("ana")).toBe(MAX_DELAY_S);
    time = MAX_DELAY_S * 1000;
    expect(throttle.wait("ana")).toBe(0);
    expect(throttle.wait("bob")).toBe(0);
  });

  it("holds back the login of the account only, and lets it go after a success", async () => {
    let time = 0;
    const auth = throttled(
      createAuthService(),
      loginThrottle(() => time),
    );
    await auth.register("ana", "a long password");
    await auth.register("bob", "a long password");
    for (let i = 0; i <= FREE_FAILURES; i++) {
      await expect(auth.login("ana", "wrong password")).rejects.toThrow(
        "Invalid credentials",
      );
    }
    await expect(auth.login("ana", "a long password")).rejects.toThrow(
      "Too many attempts, retry in 2 s",
    );
    await expect(auth.login("bob", "a long password")).resolves.toMatchObject(
      {},
    );
    time = 2000;
    await expect(auth.login("ana", "a long password")).resolves.toMatchObject(
      {},
    );
    await expect(auth.login("ana", "wrong password")).rejects.toThrow(
      "Invalid credentials",
    );
    await expect(auth.login("ana", "a long password")).resolves.toMatchObject(
      {},
    );
  });
});
