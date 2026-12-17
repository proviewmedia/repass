// One place that issues, updates and revokes a customer's wallet card,
// whichever provider is behind it. Server-only (the Apple side uses Node
// crypto and the service role client); client components keep importing
// display helpers from lib/wallet.ts as before.
//
// Providers:
// - WalletWallet (default): exactly today's behavior. One WalletWallet pass
//   serves both Apple and Google Wallet through its hosted share page.
// - In-house Apple (WALLET_PASS_PROVIDER=apple, see lib/apple-pass/config.ts):
//   Repass signs the Apple pass itself and serves its own Add to Wallet page.
//   A WalletWallet pass is still issued alongside it so Android customers
//   keep getting a Google Wallet card from WalletWallet.
//
// - In-house Google (GOOGLE_WALLET_ENABLED=true, see lib/google-wallet/config.ts):
//   Repass issues the Google Wallet loyalty card itself. When both Apple and
//   Google are in house, no WalletWallet pass is issued at all. If Google
//   fails, the card falls back to WalletWallet so Android still gets one.
//
// A customer row can hold all three references (walletwallet_serial,
// apple_pass_serial, google_wallet_object_id); every update goes to whichever
// exist, so passes issued before a switch keep updating through the provider
// that made them.

import { buildPassBody, createPass, revokePass, updatePass, type PassBusinessInput, type PassCustomerInput } from "@/lib/wallet";
import { hostedPassUrl, usesInHouseApplePasses } from "@/lib/apple-pass/config";
import { createApplePass, findPreviewApplePass, updateApplePass, voidApplePass } from "@/lib/apple-pass/store";
import type { PassSpec } from "@/lib/apple-pass/build";
import { appleCardLayout } from "@/lib/apple-pass/layout";
import { usesInHouseGooglePasses } from "@/lib/google-wallet/config";
import { issueGoogleCard, updateGoogleCard, upsertGooglePreview, voidGoogleCard } from "@/lib/google-wallet/cards";

// The Apple card's spec: the shared WalletWallet body (so the notification
// banner anchor and branding stay identical) plus the facts Apple's store
// card layout needs.
function appleSpec(business: PassBusinessInput, customer: PassCustomerInput): PassSpec {
  return {
    ...(buildPassBody(business, customer) as unknown as PassSpec),
    appleLayout: appleCardLayout(business, customer),
  };
}

export interface PassRefs {
  walletwalletSerial: string | null;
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
    walletwallet_serial: pass.walletwalletSerial,
    apple_pass_serial: pass.appleSerial,
    google_wallet_object_id: pass.googleObjectId,
    share_url: pass.shareUrl,
    google_save_url: pass.googleSaveUrl,
  };
}

export function refsFromRow(row: {
  walletwallet_serial?: string | null;
  apple_pass_serial?: string | null;
  google_wallet_object_id?: string | null;
  business_id?: string | null;
}): PassRefs {
  return {
    walletwalletSerial: row.walletwallet_serial ?? null,
    appleSerial: row.apple_pass_serial ?? null,
    googleObjectId: row.google_wallet_object_id ?? null,
    businessId: row.business_id ?? null,
  };
}

export function hasPass(refs: PassRefs): boolean {
  return Boolean(refs.walletwalletSerial || refs.appleSerial || refs.googleObjectId);
}

export async function issuePass(
  businessId: string,
  business: PassBusinessInput,
  customer: PassCustomerInput,
): Promise<IssuedPass> {
  const inHouseApple = usesInHouseApplePasses(businessId);

  let google: Awaited<ReturnType<typeof issueGoogleCard>> | null = null;
  if (usesInHouseGooglePasses(businessId)) {
    google = await issueGoogleCard(businessId, business, customer).catch((err) => {
      console.error("[google-wallet] could not issue the Google card; using WalletWallet for Google instead", err);
      return null;
    });
  }

  // WalletWallet is only skipped when Repass made both the Apple and the
  // Google card itself.
  const ww = inHouseApple && google ? null : await createPass(business, customer);

  const appleSerial = inHouseApple
    ? await createApplePass({ spec: appleSpec(business, customer), businessId, customerId: customer.id })
    : null;

  return {
    walletwalletSerial: ww?.serialNumber ?? null,
    appleSerial,
    googleObjectId: google?.objectId ?? null,
    businessId,
    // With Apple in house, Repass's own page offers both buttons. Otherwise
    // WalletWallet's share page is the link.
    shareUrl: appleSerial ? hostedPassUrl(appleSerial) : ww!.shareUrl,
    googleSaveUrl: google?.saveUrl ?? ww?.googleSaveUrl ?? null,
  };
}

// Updates every pass the customer has. Both are attempted even if one fails;
// the first failure is rethrown afterwards so callers' existing error
// handling still sees it.
export async function updatePasses(
  refs: PassRefs,
  business: PassBusinessInput,
  customer: PassCustomerInput,
): Promise<void> {
  const jobs: Promise<unknown>[] = [];
  if (refs.walletwalletSerial) jobs.push(updatePass(refs.walletwalletSerial, business, customer));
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
  if (refs.walletwalletSerial) jobs.push(revokePass(refs.walletwalletSerial));
  if (refs.appleSerial) jobs.push(voidApplePass(refs.appleSerial));
  if (refs.googleObjectId) jobs.push(voidGoogleCard(refs.googleObjectId));
  const failed = (await Promise.allSettled(jobs)).find((r) => r.status === "rejected") as
    | PromiseRejectedResult
    | undefined;
  if (failed) throw failed.reason;
}

/**
 * Creates or refreshes the business's preview card and returns the link to
 * scan. `walletwalletPreviewSerial` is businesses.preview_serial; the caller
 * saves `newWalletwalletPreviewSerial` when one was created.
 */
export async function upsertPreviewPass(
  businessId: string,
  walletwalletPreviewSerial: string | null,
  business: PassBusinessInput,
  customer: PassCustomerInput,
): Promise<{ previewUrl: string; newWalletwalletPreviewSerial: string | null }> {
  // The shop's own Google preview card. The hosted preview page links it.
  if (usesInHouseGooglePasses(businessId)) {
    await upsertGooglePreview(businessId, business, customer).catch((err) =>
      console.error("[google-wallet] could not update the preview card", err),
    );
  }

  if (usesInHouseApplePasses(businessId)) {
    const spec = appleSpec(business, customer);
    const existing = await findPreviewApplePass(businessId);
    const serial = existing
      ? (await updateApplePass(existing.serial_number, spec), existing.serial_number)
      : await createApplePass({ spec, businessId, customerId: null, isPreview: true });
    return { previewUrl: hostedPassUrl(serial), newWalletwalletPreviewSerial: null };
  }

  let serial = walletwalletPreviewSerial;
  let created: string | null = null;
  if (serial) {
    await updatePass(serial, business, customer);
  } else {
    serial = (await createPass(business, customer)).serialNumber;
    created = serial;
  }
  return {
    previewUrl: `https://api.walletwallet.dev/p/${serial}`,
    newWalletwalletPreviewSerial: created,
  };
}
