// One place that issues, updates and revokes a customer's wallet card.
// Server-only (the Apple side uses Node crypto and the service role client);
// client components keep importing display helpers from lib/wallet.ts.
//
// Repass makes both cards itself:
// - Apple: Repass signs the pass and serves its own Add to Wallet page
//   (lib/apple-pass). Required: issuing fails if Apple isn't configured.
// - Google: Repass issues the Google Wallet loyalty card (lib/google-wallet).
//   If Google isn't configured or the call fails, the customer still gets
//   the Apple card and the failure is logged.
//
// WalletWallet, the old provider, is gone. The walletwallet_serial column is
// left in the database but nothing reads or writes it any more, apart from
// clearing it when a card is issued again.

import { buildPassBody, type PassBusinessInput, type PassCustomerInput } from "@/lib/wallet";
import { hostedPassUrl } from "@/lib/apple-pass/config";
import { createApplePass, findPreviewApplePass, updateApplePass, voidApplePass } from "@/lib/apple-pass/store";
import type { PassSpec } from "@/lib/apple-pass/build";
import { appleCardLayout } from "@/lib/apple-pass/layout";
import { googleWalletConfigured } from "@/lib/google-wallet/config";
import { issueGoogleCard, updateGoogleCard, upsertGooglePreview, voidGoogleCard } from "@/lib/google-wallet/cards";

// The Apple card's spec: the shared card body (so the notification banner
// anchor and branding stay identical) plus the facts Apple's store card
// layout needs.
function appleSpec(business: PassBusinessInput, customer: PassCustomerInput): PassSpec {
  return {
    ...(buildPassBody(business, customer) as unknown as PassSpec),
    appleLayout: appleCardLayout(business, customer),
  };
}

export interface PassRefs {
  appleSerial: string | null;
  googleObjectId: string | null;
  /** The shop, needed to update an in-house Google card (its class is per shop). */
  businessId: string | null;
}

export interface IssuedPass extends PassRefs {
  /** The link customers open to add the card. */
  shareUrl: string;
  googleSaveUrl: string | null;
}

/** Column values to save on the customer row after issuing. */
export function passColumns(pass: IssuedPass) {
  return {
    // Clears an old WalletWallet reference on a row that is being reissued.
    walletwallet_serial: null,
    apple_pass_serial: pass.appleSerial,
    google_wallet_object_id: pass.googleObjectId,
    share_url: pass.shareUrl,
    google_save_url: pass.googleSaveUrl,
  };
}

export function refsFromRow(row: {
  apple_pass_serial?: string | null;
  google_wallet_object_id?: string | null;
  business_id?: string | null;
}): PassRefs {
  return {
    appleSerial: row.apple_pass_serial ?? null,
    googleObjectId: row.google_wallet_object_id ?? null,
    businessId: row.business_id ?? null,
  };
}

export function hasPass(refs: PassRefs): boolean {
  return Boolean(refs.appleSerial || refs.googleObjectId);
}

export async function issuePass(
  businessId: string,
  business: PassBusinessInput,
  customer: PassCustomerInput,
): Promise<IssuedPass> {
  let google: Awaited<ReturnType<typeof issueGoogleCard>> | null = null;
  if (googleWalletConfigured()) {
    google = await issueGoogleCard(businessId, business, customer).catch((err) => {
      console.error("[google-wallet] could not issue the Google card; the customer gets the Apple card only", err);
      return null;
    });
  }

  const appleSerial = await createApplePass({ spec: appleSpec(business, customer), businessId, customerId: customer.id });

  return {
    appleSerial,
    googleObjectId: google?.objectId ?? null,
    businessId,
    // Repass's own page offers the Apple and Google buttons.
    shareUrl: hostedPassUrl(appleSerial),
    googleSaveUrl: google?.saveUrl ?? null,
  };
}

// Updates every card the customer has. Both are attempted even if one fails;
// the first failure is rethrown afterwards so callers' existing error
// handling still sees it.
export async function updatePasses(
  refs: PassRefs,
  business: PassBusinessInput,
  customer: PassCustomerInput,
): Promise<void> {
  const jobs: Promise<unknown>[] = [];
  if (refs.appleSerial) {
    jobs.push(updateApplePass(refs.appleSerial, appleSpec(business, customer)));
  }
  if (refs.googleObjectId) {
    if (refs.businessId) jobs.push(updateGoogleCard(refs.googleObjectId, refs.businessId, business, customer));
    else console.error(`[google-wallet] no business id to update ${refs.googleObjectId}`);
  }
  const failed = (await Promise.allSettled(jobs)).find((r) => r.status === "rejected") as
    | PromiseRejectedResult
    | undefined;
  if (failed) throw failed.reason;
}

export async function revokePasses(refs: PassRefs): Promise<void> {
  const jobs: Promise<unknown>[] = [];
  if (refs.appleSerial) jobs.push(voidApplePass(refs.appleSerial));
  if (refs.googleObjectId) jobs.push(voidGoogleCard(refs.googleObjectId));
  const failed = (await Promise.allSettled(jobs)).find((r) => r.status === "rejected") as
    | PromiseRejectedResult
    | undefined;
  if (failed) throw failed.reason;
}

/**
 * Creates or refreshes the business's preview card and returns the link to
 * scan. The hosted preview page also links the shop's Google preview card.
 */
export async function upsertPreviewPass(
  businessId: string,
  business: PassBusinessInput,
  customer: PassCustomerInput,
): Promise<{ previewUrl: string }> {
  if (googleWalletConfigured()) {
    await upsertGooglePreview(businessId, business, customer).catch((err) =>
      console.error("[google-wallet] could not update the preview card", err),
    );
  }

  const spec = appleSpec(business, customer);
  const existing = await findPreviewApplePass(businessId);
  const serial = existing
    ? (await updateApplePass(existing.serial_number, spec), existing.serial_number)
    : await createApplePass({ spec, businessId, customerId: null, isPreview: true });
  return { previewUrl: hostedPassUrl(serial) };
}
