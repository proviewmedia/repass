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
// A customer row can hold both serials (walletwallet_serial and
// apple_pass_serial); every update goes to whichever exist, so passes
// issued before a switch keep updating through the provider that made them.

import { buildPassBody, createPass, revokePass, updatePass, type PassBusinessInput, type PassCustomerInput } from "@/lib/wallet";
import { hostedPassUrl, usesInHouseApplePasses } from "@/lib/apple-pass/config";
import { createApplePass, findPreviewApplePass, updateApplePass, voidApplePass } from "@/lib/apple-pass/store";
import type { PassSpec } from "@/lib/apple-pass/build";
import { appleCardLayout } from "@/lib/apple-pass/layout";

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
    share_url: pass.shareUrl,
    google_save_url: pass.googleSaveUrl,
  };
}

export function refsFromRow(row: { walletwallet_serial?: string | null; apple_pass_serial?: string | null }): PassRefs {
  return { walletwalletSerial: row.walletwallet_serial ?? null, appleSerial: row.apple_pass_serial ?? null };
}

export function hasPass(refs: PassRefs): boolean {
  return Boolean(refs.walletwalletSerial || refs.appleSerial);
}

export async function issuePass(
  businessId: string,
  business: PassBusinessInput,
  customer: PassCustomerInput,
): Promise<IssuedPass> {
  const ww = await createPass(business, customer);

  if (!usesInHouseApplePasses(businessId)) {
    return {
      walletwalletSerial: ww.serialNumber,
      appleSerial: null,
      shareUrl: ww.shareUrl,
      googleSaveUrl: ww.googleSaveUrl ?? null,
    };
  }

  const appleSerial = await createApplePass({
    spec: appleSpec(business, customer),
    businessId,
    customerId: customer.id,
  });

  return {
    walletwalletSerial: ww.serialNumber,
    appleSerial,
    shareUrl: hostedPassUrl(appleSerial),
    googleSaveUrl: ww.googleSaveUrl ?? null,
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
  const failed = (await Promise.allSettled(jobs)).find((r) => r.status === "rejected") as
    | PromiseRejectedResult
    | undefined;
  if (failed) throw failed.reason;
}

export async function revokePasses(refs: PassRefs): Promise<void> {
  const jobs: Promise<unknown>[] = [];
  if (refs.walletwalletSerial) jobs.push(revokePass(refs.walletwalletSerial));
  if (refs.appleSerial) jobs.push(voidApplePass(refs.appleSerial));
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
