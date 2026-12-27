// Smoke test: asks a running copy of the site for its key public pages and
// checks each answers the way it should. Run it in CI against `next start`,
// or after a deploy against the live site:
//
//   SMOKE_URL=https://repassconnect.com npm run smoke
//
// It only reads pages, so it is safe to point at production.

const base = (process.env.SMOKE_URL || "http://localhost:3000").replace(/\/$/, "");

const checks = [
  { path: "/", status: 200, contains: "Repass" },
  { path: "/pricing", status: 200 },
  { path: "/privacy", status: 200 },
  { path: "/terms", status: 200 },
  { path: "/data-agreement", status: 200 },
  { path: "/login", status: 200 },
  { path: "/signup", status: 200 },
  { path: "/robots.txt", status: 200, contains: "Sitemap" },
  { path: "/sitemap.xml", status: 200, contains: "<urlset" },
  { path: "/this-page-does-not-exist", status: 404 },
];

// Signed out visitors to the dashboard are sent to log in. Only checked
// against a deployed site: a CI build has no Supabase settings to sign in with.
if (process.env.SMOKE_URL) {
  checks.push({ path: "/dashboard", status: [307, 308], redirect: "manual" });
}

let failed = 0;
for (const check of checks) {
  const url = base + check.path;
  try {
    const res = await fetch(url, { redirect: check.redirect || "follow" });
    const allowed = Array.isArray(check.status) ? check.status : [check.status];
    let problem = allowed.includes(res.status) ? null : `status ${res.status}, expected ${allowed.join(" or ")}`;
    if (!problem && check.contains) {
      const body = await res.text();
      if (!body.includes(check.contains)) problem = `missing "${check.contains}"`;
    }
    if (problem) {
      failed++;
      console.error(`FAIL ${check.path}: ${problem}`);
    } else {
      console.log(`ok   ${check.path} (${res.status})`);
    }
  } catch (err) {
    failed++;
    console.error(`FAIL ${check.path}: ${err.message}`);
  }
}

if (failed) {
  console.error(`\n${failed} of ${checks.length} checks failed against ${base}`);
  process.exit(1);
}
console.log(`\nAll ${checks.length} checks passed against ${base}`);
