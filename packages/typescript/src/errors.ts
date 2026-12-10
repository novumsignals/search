/** Base class of every error thrown by this package. */
export class NovumError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/** The API could not be reached (DNS, TLS, connection reset...). */
export class APIConnectionError extends NovumError {
  constructor(message: string, readonly cause?: unknown) {
    super(message);
  }
}

/** The request took longer than the client's timeout. */
export class APITimeoutError extends APIConnectionError {}

/** The API answered with an HTTP error status. */
export class APIError extends NovumError {
  constructor(
    message: string,
    readonly status: number,
    readonly body?: unknown,
  ) {
    super(message);
  }
}

/** 400: invalid request (query under 3 characters, bad filter value). */
export class BadRequestError extends APIError {}

/** 401: the API key (or OAuth token) is missing, revoked or mistyped. Never falls back to anonymous use. */
export class AuthenticationError extends APIError {}

/** 402: the account's monthly limit is reached. */
export class QuotaExceededError extends APIError {
  /** `{used, limit, remaining, resets_at}`, when the API sent it. */
  readonly quota: { used: number; limit: number; remaining: number; resets_at: string } | null;
  /** A link with more information, when the API sent it. */
  readonly upgradeUrl: string | null;

  constructor(message: string, status: number, body?: unknown) {
    super(message, status, body);
    const obj = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    this.quota = obj.quota && typeof obj.quota === "object" ? (obj.quota as QuotaExceededError["quota"]) : null;
    this.upgradeUrl = typeof obj.upgrade_url === "string" && obj.upgrade_url ? obj.upgrade_url : null;
  }
}

/** 404: the website is not in the index. */
export class NotFoundError extends APIError {}

/** 429: too many requests from your network, or the service is busy. */
export class RateLimitError extends APIError {
  constructor(
    message: string,
    status: number,
    body: unknown,
    /** Seconds to wait, when the API said so. */
    readonly retryAfter: number | null,
  ) {
    super(message, status, body);
  }
}

/** 5xx: something went wrong on our side. */
export class ServerError extends APIError {}

export function errorForStatus(status: number, message: string, body: unknown, retryAfter: number | null): APIError {
  if (status === 400) return new BadRequestError(message, status, body);
  if (status === 401) return new AuthenticationError(message, status, body);
  if (status === 402) return new QuotaExceededError(message, status, body);
  if (status === 404) return new NotFoundError(message, status, body);
  if (status === 429) return new RateLimitError(message, status, body, retryAfter);
  if (status >= 500) return new ServerError(message, status, body);
  return new APIError(message, status, body);
}
