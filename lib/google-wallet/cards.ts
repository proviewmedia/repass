// Issues, updates and voids in-house Google Wallet loyalty cards. The shop's
// class is sent first (only when it changed), then the customer's object.
// Server-only.

import { requireGoogleWalletConfig } from "@/lib/google-wallet/config";
import { ensureClass, patchResource, saveUrlFor, upsertResource } from "@/lib/google-wallet/client";
import { buildLoyaltyClass, buildLoyaltyObject, previewObjectIdFor } from "@/lib/google-wallet/layout";
import type { PassBusinessInput, PassCustomerInput } from "@/lib/wallet";

export interface IssuedGoogleCard {
  objectId: string;
  saveUrl: string;
}

export async function issueGoogleCard(
  businessId: string,
  business: PassBusinessInput,
  customer: PassCustomerInput,
): Promise<IssuedGoogleCard> {
  const config = requireGoogleWalletConfig();
  await ensureClass(buildLoyaltyClass(config, businessId, business));
  const object = buildLoyaltyObject(config, businessId, business, customer);
  await upsertResource("loyaltyObject", object);
  return { objectId: object.id, saveUrl: saveUrlFor(object.id) };
}

export async function updateGoogleCard(
  objectId: string,
  businessId: string,
  business: PassBusinessInput,
  customer: PassCustomerInput,
): Promise<void> {
  const config = requireGoogleWalletConfig();
  await ensureClass(buildLoyaltyClass(config, businessId, business));
  const fields: Record<string, unknown> = { ...buildLoyaltyObject(config, businessId, business, customer, { objectId }) };
  delete fields.id;
  delete fields.classId;
  // NOTIFY lets Google tell the customer about a changed balance; Google only
  // sends it for fields on its allowlist, and limits how often.
  await patchResource("loyaltyObject", objectId, { ...fields, notifyPreference: "NOTIFY" });
}

export async function voidGoogleCard(objectId: string): Promise<void> {
  await patchResource("loyaltyObject", objectId, { state: "INACTIVE" });
}

/** The shop's own preview card, and the link to save it. */
export async function upsertGooglePreview(
  businessId: string,
  business: PassBusinessInput,
  customer: PassCustomerInput,
): Promise<string> {
  const config = requireGoogleWalletConfig();
  await ensureClass(buildLoyaltyClass(config, businessId, business));
  const objectId = previewObjectIdFor(config, businessId);
  await upsertResource("loyaltyObject", buildLoyaltyObject(config, businessId, business, customer, { objectId }));
  return saveUrlFor(objectId);
}

export function googlePreviewSaveUrl(businessId: string): string {
  return saveUrlFor(previewObjectIdFor(requireGoogleWalletConfig(), businessId));
}
