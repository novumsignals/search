export {
  Novum,
  buildSearchRequest,
  DEFAULT_BASE_URL,
  DISCOVERED_WITHIN,
  MAX_DEPTH,
  PAGE_SIZE,
  REGISTERED_WITHIN,
} from "./client.js";
export type { ClientOptions } from "./client.js";
export {
  APIConnectionError,
  APIError,
  APITimeoutError,
  AuthenticationError,
  BadRequestError,
  NotFoundError,
  NovumError,
  QuotaExceededError,
  RateLimitError,
  ServerError,
} from "./errors.js";
export type * from "./types.js";
export { VERSION } from "./version.js";
