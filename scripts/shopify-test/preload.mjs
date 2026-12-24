// Sends every outside request the app makes to the fake server.
const real = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  if (["127.0.0.1", "localhost"].includes(url.hostname)) return real(input, init);
  const to = `http://127.0.0.1:4599/ext/${url.hostname}${url.pathname}${url.search}`;
  if (input instanceof Request) return real(new Request(to, input), init);
  return real(to, init);
};
