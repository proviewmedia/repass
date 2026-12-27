import { getCurrentBusiness } from "@/lib/current-business";
import { Alert } from "@/components/ui/alert";
import CustomersTable from "./CustomersTable";
import { isLive } from "@/lib/subscription";
import { logAccess } from "@/lib/access-log";

export default async function CustomersPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ updated?: string; removed?: string; added?: string; error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const { supabase, business, user } = await getCurrentBusiness();

  const { data: customers } = await supabase
    .from("customers")
    .select("id, first_name, last_name, email, points_balance, created_at")
    .eq("business_id", business.id)
    .is("removed_at", null)
    .order("created_at", { ascending: false });

  logAccess({
    actor: "owner",
    actorId: user.id,
    action: "customers.list",
    businessId: business.id,
    count: customers?.length ?? 0,
  });

  return (
    <main className="dash-content">
      <div className="flex flex-col gap-4 sm:gap-5">
        <div className="dash-head">
          <div>
            <h1>Customers</h1>
            <p className="auth-sub">Everyone enrolled in {business.name}&apos;s program.</p>
          </div>
        </div>

        {searchParams.error && <Alert variant="destructive">{searchParams.error}</Alert>}
        {searchParams.added === "1" && <Alert>Customer added — their wallet card is on the way.</Alert>}
        {searchParams.updated === "1" && <Alert>Customer updated.</Alert>}
        {searchParams.removed === "1" && <Alert>Customer removed.</Alert>}

        {!isLive(business.subscription_status) && (
          <Alert>
            Customers can join once you go live. Until then, use &ldquo;Preview on your phone&rdquo; in Card design to
            try your card.
          </Alert>
        )}

        <CustomersTable
          customers={customers || []}
          live={isLive(business.subscription_status)}
          goLiveHref={`/api/stripe/checkout?businessId=${business.id}`}
        />
      </div>
    </main>
  );
}
