// The requests of the page to the server: JSON both ways, the session cookie sent by the
// browser itself (HttpOnly, R32: the page never sees it).

/** A refusal of the server: its status and its message (the `error` of its answer). */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function errorOf(data: unknown, status: number): string {
  if (typeof data === "object" && data !== null && "error" in data) {
    const { error } = data;
    if (typeof error === "string") return error;
  }
  return `HTTP ${status}`;
}

/** The answer of `method url` with `body` as JSON; an ApiError when it is not a success. */
export async function requestJson(
  method: string,
  url: string,
  body?: unknown,
): Promise<unknown> {
  const init: RequestInit =
    body === undefined
      ? { method }
      : {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        };
  const response = await fetch(url, init);
  const text = await response.text();
  let data: unknown;
  try {
    data = text === "" ? null : (JSON.parse(text) as unknown);
  } catch {
    data = null;
  }
  if (!response.ok)
    throw new ApiError(response.status, errorOf(data, response.status));
  return data;
}
