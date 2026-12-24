import type { SupabaseClient } from "@supabase/supabase-js";
import { listCustomers, type ShopifyConnectionRow } from "@/lib/shopify";

/** Adds the store's customers to its loyalty program, skipping anyone already there or without an email. */
export async function importShopifyCustomersInto(
  supabase: SupabaseClient,
  connection: ShopifyConnectionRow,
): Promise<{ imported: number; skipped: number }> {
  const people = await listCustomers(connection);

  // Read in pages: the database returns at most 1,000 rows at a time.
  const known = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("customers")
      .select("email")
      .eq("business_id", connection.business_id)
      .is("removed_at", null)
      .order("id")
      .range(from, from + 999);
    if (error) throw error;
    for (const row of data ?? []) if (row.email) known.add(row.email.toLowerCase());
    if ((data ?? []).length < 1000) break;
  }

  const rows = [];
  for (const person of people) {
    const email = person.email?.trim().toLowerCase();
    if (!email || known.has(email)) continue;
    known.add(email);
    rows.push({
      business_id: connection.business_id,
      first_name: person.firstName || email.split("@")[0],
      last_name: person.lastName,
      email,
      phone: person.phone,
      points_balance: 0,
      last_notification: " ",
    });
  }

  let imported = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const batch = rows.slice(i, i + 500);
    const { error } = await supabase.from("customers").insert(batch);
    if (error) console.error("Failed to import a batch of Shopify customers", error);
    else imported += batch.length;
  }
  return { imported, skipped: people.length - imported };
}
