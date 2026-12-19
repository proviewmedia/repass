// Only ever send someone to a path on this site after signing in. A
// redirectTo of "https://evil.example" or "//evil.example" would otherwise
// turn the login form into a way to bounce people to another site.
export function safeRedirectPath(value: unknown, fallback = "/dashboard"): string {
  const path = typeof value === "string" ? value.trim() : "";
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) return fallback;
  return path;
}
