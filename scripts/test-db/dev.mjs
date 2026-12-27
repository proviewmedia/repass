// npm run dev:test: the whole site on your computer with a made-up database.
// Starts empty of real data every time and forgets everything when stopped.
// Settings in .env.local can't leak in: the ones that reach real services are
// blanked here, and these values win over .env files.

import { spawn } from "node:child_process";
import { ANON_KEY, SERVICE_KEY, startTestServer } from "./server.mjs";
import { TEST_PASSWORD } from "./seed.mjs";

const PORT = process.env.PORT || "3400";
const server = await startTestServer({ port: Number(process.env.TEST_DB_PORT || 4600) });

const blank = [
  "RESEND_API_KEY",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "STRIPE_APP_SECRET_KEY",
  "SQUARE_APPLICATION_SECRET",
  "CLOVER_APP_SECRET",
  "SHOPIFY_CLIENT_SECRET",
  "SHOPIFY_PARTNER_API_TOKEN",
  "GOOGLE_WALLET_SERVICE_ACCOUNT_KEY",
  "APPLE_PASS_KEY",
];
const site = spawn(process.execPath, ["node_modules/next/dist/bin/next", process.env.TEST_START ? "start" : "dev", "-p", PORT], {
  stdio: "inherit",
  env: {
    ...process.env,
    ...Object.fromEntries(blank.map((name) => [name, ""])),
    NEXT_PUBLIC_SUPABASE_URL: server.url,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
    NEXT_PUBLIC_APP_URL: `http://localhost:${PORT}`,
    CRON_SECRET: "test-cron-secret",
  },
});

console.log(`\nTest site: http://localhost:${PORT}/login (password for all: ${TEST_PASSWORD})`);
for (const person of server.people) console.log(`  ${person.email}  ${person.role}`);
console.log("");

const stop = () => site.kill();
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
site.on("exit", async (code) => {
  await server.close();
  process.exit(code ?? 0);
});
