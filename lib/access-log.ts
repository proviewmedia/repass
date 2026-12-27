// Records who opened, changed or erased customer details (the access_log
// table). It says who and which customer, never the details themselves.
//
// Writing happens after the page has been sent, and a failure is only logged:
// a shop must never lose its dashboard because this record couldn't be saved.

import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type AccessAction =
  | "customers.list"
  | "customers.search"
  | "customers.import"
  | "customers.erase"
  | "customer.view"
  | "customer.edit"
  | "customer.remove"
  | "customer.restore";

export interface AccessEntry {
  /** owner: signed in shop owner. admin: us. shopify: the app inside a store's admin. system: a scheduled job or webhook. */
  actor: "owner" | "admin" | "shopify" | "system";
  actorId?: string | null;
  action: AccessAction;
  businessId?: string | null;
  customerId?: string | null;
  count?: number;
}

export function accessRow(entry: AccessEntry) {
  return {
    actor_type: entry.actor,
    actor_id: entry.actorId ?? null,
    action: entry.action,
    business_id: entry.businessId ?? null,
    customer_id: entry.customerId ?? null,
    customer_count: entry.count ?? null,
  };
}

export function logAccess(entry: AccessEntry): void {
  after(async () => {
    try {
      const { error } = await createAdminClient().from("access_log").insert(accessRow(entry));
      if (error) throw error;
    } catch (err) {
      console.error(`[access-log] could not record ${entry.action} by ${entry.actor}`, err);
    }
  });
}
