import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";

// The link arrives in the address bar, so anyone could send a shopper here
// with a link of their own. Only our own wallet pages and Google Wallet pass.
function safeWalletUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;
    const allowed = [process.env.NEXT_PUBLIC_APP_URL, process.env.APPLE_PASS_WEB_SERVICE_BASE_URL]
      .filter((v): v is string => Boolean(v))
      .map((v) => new URL(v).host);
    allowed.push("pay.google.com");
    if (allowed.includes(url.host)) return url.toString();
    return null;
  } catch {
    return null;
  }
}

export default async function JoinSuccessPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ shareUrl?: string; name?: string; checkEmail?: string }>;
}) {
  const searchParams = await searchParamsPromise;

  if (searchParams.checkEmail) {
    return (
      <main className="auth-page">
        <div className="wrap auth-wrap">
          <Card className="w-full max-w-[420px] text-center">
            <CardHeader>
              <CardTitle className="text-2xl">Check your email</CardTitle>
              <CardDescription>
                That email already has a card here, so we sent the link to add it to your wallet there. Your points
                are on it.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </main>
    );
  }

  const shareUrl = safeWalletUrl(searchParams.shareUrl);
  if (!shareUrl) {
    return (
      <main className="auth-page">
        <div className="wrap auth-wrap">
          <Card className="w-full max-w-[420px] text-center">
            <CardHeader>
              <CardTitle className="text-2xl">Something went wrong</CardTitle>
              <CardDescription>
                We couldn&apos;t find your card. <Link href="/">Go back home</Link>.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </main>
    );
  }

  return (
    <main className="auth-page">
      <div className="wrap auth-wrap">
        <Card className="w-full max-w-[420px] text-center">
          <CardHeader>
            <CardTitle className="text-2xl">You&apos;re in{searchParams.name ? `, ${searchParams.name}` : ""}!</CardTitle>
            <CardDescription>Add your card to your phone&apos;s wallet to start earning points.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full justify-center">
              <a href={shareUrl}>Add to Wallet</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
