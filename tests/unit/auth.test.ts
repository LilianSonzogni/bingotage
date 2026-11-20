import { describe, expect, it, beforeEach } from "vitest";
import { createAuthService } from "../../src/server/auth.ts";

describe("createAuthService", () => {
  it("should return an object with the required methods", () => {
    const auth = createAuthService();
    expect(typeof auth.register).toBe("function");
    expect(typeof auth.login).toBe("function");
    expect(typeof auth.verifySession).toBe("function");
  });

  it("should allow registering a new user", async () => {
    const auth = createAuthService();
    const user = await auth.register("admin", "password123");
    expect(user).toBeDefined();
    expect(typeof user.id).toBe("string");
    expect(typeof user.identifier).toBe("string");
  });
});

describe("register", () => {
  let auth: ReturnType<typeof createAuthService>;

  beforeEach(() => {
    auth = createAuthService();
  });

  it("should fail when identifier is too short (< 3 chars)", async () => {
    await expect(auth.register("", "password123")).rejects.toThrow();
  });

  it("should fail when identifier has exactly 2 characters", async () => {
    await expect(auth.register("ab", "password123")).rejects.toThrow();
  });

  it("should fail when identifier is too long (> 20 chars)", async () => {
    const longIdentifier = "a".repeat(21);
    await expect(
      auth.register(longIdentifier, "password123"),
    ).rejects.toThrow();
  });

  it("should reject identifiers with invalid characters", async () => {
    await expect(auth.register("user@name", "password123")).rejects.toThrow();
  });

  it("should reject identifiers with forward slashes", async () => {
    await expect(auth.register("user/name", "password123")).rejects.toThrow();
  });

  it("should reject identifiers with backticks", async () => {
    await expect(auth.register("user`name", "password123")).rejects.toThrow();
  });

  it("should accept valid identifier format within length limits", async () => {
    const user = await auth.register("admin", "securepassword");
    expect(user).toBeInstanceOf(Object);
  });

  it("should accept identifiers with allowed special characters (hyphen)", async () => {
    const user = await auth.register("user-name", "password123");
    expect(user.identifier).toBe("user-name");
  });

  it("should accept identifiers with allowed special characters (underscore)", async () => {
    const user = await auth.register("user_name", "password123");
    expect(user.identifier).toBe("user_name");
  });

  it("should reject identifiers with period", async () => {
    await expect(auth.register("user.name", "password123")).rejects.toThrow();
  });

  it("should reject identifiers with space", async () => {
    await expect(auth.register("user name", "password123")).rejects.toThrow();
  });

  it("should reject identifiers with apostrophe", async () => {
    await expect(auth.register("user's name", "password123")).rejects.toThrow();
  });

  it("should reject empty password", async () => {
    await expect(auth.register("admin", "")).rejects.toThrow();
  });

  it("should reject short password", async () => {
    await expect(auth.register("admin", "123")).rejects.toThrow();
  });
});

describe("login", () => {
  let auth: ReturnType<typeof createAuthService>;

  beforeEach(() => {
    auth = createAuthService();
  });

  it("should return a session when called with valid credentials", async () => {
    await auth.register("admin", "password123");
    const session = await auth.login("admin", "password123");
    expect(session).toBeInstanceOf(Object);
    expect(typeof session.sessionId).toBe("string");
    expect(typeof session.userId).toBe("string");
  });

  it("should fail when called with empty identifier", async () => {
    await expect(auth.login("", "password123")).rejects.toThrow();
  });

  it("should fail when called with empty password", async () => {
    await expect(auth.login("identifier", "")).rejects.toThrow();
  });

  it("should fail when called with wrong password", async () => {
    await auth.register("admin", "password123");
    await expect(auth.login("admin", "wrongpassword")).rejects.toThrow();
  });
});

describe("verifySession", () => {
  let auth: ReturnType<typeof createAuthService>;

  beforeEach(() => {
    auth = createAuthService();
  });

  it("should return null for invalid session ID", async () => {
    const result = await auth.verifySession("invalid-session");
    expect(result).toBeNull();
  });

  it("should handle empty session ID", async () => {
    const result = await auth.verifySession("");
    expect(result).toBeNull();
  });

  it("should return the user for a valid session", async () => {
    await auth.register("admin", "password123");
    const session = await auth.login("admin", "password123");
    const user = await auth.verifySession(session.sessionId);
    expect(user).not.toBeNull();
    expect(user?.identifier).toBe("admin");
  });
});
