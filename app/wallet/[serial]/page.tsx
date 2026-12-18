// Hosted "Add to Wallet" page for in-house Apple passes. This is the link
// customers get by email and on the join success screen when a business uses
// in-house Apple passes. iPhone and Mac get the Apple pass Repass signs;
// Android gets the Google Wallet card: Repass's own when Google is in house
// (see lib/google-wallet), otherwise the one WalletWallet issues.

import { headers } from "next/headers";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { loadApplePass } from "@/lib/apple-pass/store";
import { createAdminClient } from "@/lib/supabase/admin";
import { usesInHouseGooglePasses } from "@/lib/google-wallet/config";
import { googlePreviewSaveUrl } from "@/lib/google-wallet/cards";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Add your loyalty card",
  robots: { index: false, follow: false },
};

async function googleLinkFor(customerId: string | null): Promise<string | null> {
  if (!customerId) return null;
  const { data } = await createAdminClient()
    .from("customers")
    .select("google_save_url, walletwallet_serial")
    .eq("id", customerId)
    .maybeSingle();
  if (data?.google_save_url) return data.google_save_url;
  if (data?.walletwallet_serial) return `https://api.walletwallet.dev/p/${encodeURIComponent(data.walletwallet_serial)}`;
  return null;
}

export default async function WalletPassPage({ params }: { params: { serial: string } }) {
  const pass = await loadApplePass(params.serial);
  const userAgent = headers().get("user-agent") || "";
  const isAndroid = /android/i.test(userAgent);
  // Phones get their own wallet's button. A computer gets both, since either
  // save link works from a desktop browser (Google's opens on the web, and
  // Apple's opens the pass on a Mac).
  const isIPhone = /iphone|ipad|ipod/i.test(userAgent);

  if (!pass || pass.voided) {
    return (
      <main className="auth-page">
        <div className="wrap auth-wrap">
          <Card className="w-full max-w-[420px] text-center">
            <CardHeader>
              <CardTitle className="text-2xl">Card not found</CardTitle>
              <CardDescription>This card link is no longer active. Ask the shop to send you a new one.</CardDescription>
            </CardHeader>
          </Card>
        </div>
      </main>
    );
  }

  const businessName = pass.spec.organizationName;
  const appleHref = `/api/wallet/apple/download/${encodeURIComponent(pass.serial_number)}`;
  // A shop's preview card has no customer; its Google twin is the shop's
  // Google preview card.
  const googleHref =
    pass.is_preview && usesInHouseGooglePasses(pass.business_id)
      ? googlePreviewSaveUrl(pass.business_id)
      : await googleLinkFor(pass.customer_id);
  const showApple = !isAndroid || !googleHref;
  const showGoogle = Boolean(googleHref) && !isIPhone;

  return (
    <main className="auth-page">
      <div className="wrap auth-wrap">
        <Card className="w-full max-w-[420px] text-center">
          <CardHeader>
            <CardTitle className="text-2xl">{businessName}</CardTitle>
            <CardDescription>Add your loyalty card to your phone&apos;s wallet to start earning points.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {/* Official badges, unchanged artwork, same height side by side.
                Google: at least 48 dp tall, 8 dp clear space, never smaller
                than another button on the page. Apple: official badge only. */}
            <div className="flex flex-wrap items-center justify-center gap-4 py-2">
              {showApple && (
                <a href={appleHref} className="inline-block leading-none">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/wallet-badges/add-to-apple-wallet-en-us.svg"
                    alt="Add to Apple Wallet"
                    width={164}
                    height={52}
                    className="block h-[52px] w-auto"
                  />
                </a>
              )}
              {showGoogle && (
                <a href={googleHref!} className="inline-block leading-none">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/wallet-badges/add-to-google-wallet-en-us.svg"
                    alt="Add to Google Wallet"
                    width={188}
                    height={52}
                    className="block h-[52px] w-auto"
                  />
                </a>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              If nothing happens, open this page in Safari or Chrome instead of an app&apos;s built in browser.
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
