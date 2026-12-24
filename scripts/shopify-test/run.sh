#!/bin/bash
# Tests the Shopify app against stand-ins for Shopify, Supabase and Resend.
# Nothing real is contacted and every secret here is made up.
#   scripts/shopify-test/run.sh          build, then test
#   scripts/shopify-test/run.sh --quick  test the last build made by this script
set -e
cd "$(dirname "$0")/../.."
HERE="$PWD/scripts/shopify-test"
TMP=$(mktemp -d)
openssl req -x509 -newkey rsa:2048 -nodes -keyout "$TMP/k.pem" -out "$TMP/c.pem" -days 2 -subj "/CN=Test only" 2>/dev/null
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:4599 NEXT_PUBLIC_SUPABASE_ANON_KEY=anon SUPABASE_SERVICE_ROLE_KEY=svc
export NEXT_PUBLIC_APP_URL=http://127.0.0.1:3418 SQUARE_OAUTH_STATE_SECRET=statesecret CRON_SECRET=cron RESEND_API_KEY=re_x
export POS_TOKEN_ENCRYPTION_KEY=$(printf '0123456789abcdef0123456789abcdef' | base64)
export SHOPIFY_CLIENT_ID=testclient SHOPIFY_CLIENT_SECRET=testsecret SHOPIFY_EMBEDDED=on SHOPIFY_BILLING=on
export SHOPIFY_APP_HANDLE=repass-connect SHOPIFY_APP_ID=1 SHOPIFY_PARTNER_ORG_ID=2 SHOPIFY_PARTNER_API_TOKEN=pt
export APPLE_PASS_TYPE_IDENTIFIER=pass.test APPLE_TEAM_IDENTIFIER=TEST
export APPLE_WWDR_CERT="$(cat "$TMP/c.pem")" APPLE_PASS_CERT="$(cat "$TMP/c.pem")" APPLE_PASS_KEY="$(cat "$TMP/k.pem")"
[ "$1" = "--quick" ] || npx next build > "$TMP/build.log" 2>&1 || { tail -40 "$TMP/build.log"; exit 1; }
node "$HERE/fake.mjs" > "$TMP/fake.log" 2>&1 & FAKE=$!
NODE_OPTIONS="--import $HERE/preload.mjs" node node_modules/next/dist/bin/next start -p 3418 > "$TMP/site.log" 2>&1 & SITE=$!
trap 'kill $FAKE $SITE 2>/dev/null' EXIT
for _ in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:3418/login && break; sleep 0.5; done
node "$HERE/api.test.mjs"
