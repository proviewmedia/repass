import { getCurrentBusiness } from "@/lib/current-business";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { hasTwoStep } from "@/lib/two-step";
import { deleteAccount } from "./actions";

export const metadata = { title: "Account" };

export default async function AccountSettingsPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const { user, business } = await getCurrentBusiness();
  const twoStep = hasTwoStep(user);
  const shopName = String(business.name).trim();

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Your account</CardTitle>
          <CardDescription>Signed in as {user.email}.</CardDescription>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Two-step login</CardTitle>
          <CardDescription>
            {twoStep
              ? "On. Logging in takes your password and a code from your phone."
              : "Off. Add a code from your phone on top of your password, so a stolen password isn't enough to see your customers."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant={twoStep ? "ghost" : "default"} className="self-start">
            <a href="/two-step">{twoStep ? "Manage two-step login" : "Turn on two-step login"}</a>
          </Button>
        </CardContent>
      </Card>

      <Card className="border-destructive/30">
        <CardHeader>
          <CardTitle className="text-destructive">Delete account</CardTitle>
          <CardDescription>
            This permanently deletes your login and {shopName}: its customers, point history, rewards and card design.
            Your Stripe subscription is canceled right away, and your customers&apos; wallet cards stop working. This
            can&apos;t be undone.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={deleteAccount} className="flex flex-col gap-4">
            {searchParams.error && <Alert variant="destructive">{searchParams.error}</Alert>}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="confirmName">Type &ldquo;{shopName}&rdquo; to confirm</Label>
              <Input id="confirmName" type="text" name="confirmName" required autoComplete="off" />
            </div>
            <Button type="submit" variant="destructive" className="self-start">
              Delete my account
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
