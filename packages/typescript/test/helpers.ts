export const SEARCH = {
  q: "new robotics companies",
  results: [
    {
      domain: "orbita-robotics.de",
      name: "Orbita Robotics",
      summary: "Autonomous inspection robots, for | pipes.",
      discovered_at: "2026-12-05T02:56:49.315000+00:00",
      registered_at: "2026-11-20T10:00:00+00:00",
      similarity: 0.547,
    },
    { domain: "purerobotics.ai", name: "Pure, Robotics", summary: 'Robot "fleet" software.', discovered_at: "2026-08-11T20:39:20.875+00:00", registered_at: null, similarity: 0.5 },
  ],
  offset: 0,
  location: null,
  total: { value: 5500, exact: false },
  similar: null,
  next_offset: 2,
  took_ms: 120,
};

export type Handler = (url: URL, init?: RequestInit) => Response | Promise<Response>;

export function mockFetch(...handlers: Handler[]) {
  const calls: URL[] = [];
  const fn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    calls.push(url);
    const h = handlers.length > 1 ? handlers.shift()! : handlers[0];
    return h(url, init);
  }) as typeof fetch;
  return { fetch: fn, calls };
}

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => () =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
export const html = (status: number, text = "<html>error</html>") => () => new Response(text, { status });
