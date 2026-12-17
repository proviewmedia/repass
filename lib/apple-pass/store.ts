// Database side of in-house Apple passes: the pass records the Wallet web
// service serves, the devices that registered them, and the "push on change"
// step. Uses the service role client, so it must only run on the server.
//
// Every pass stores the full spec it was last built from (the same object
// buildPassBody makes for WalletWallet). Updates mirror WalletWallet's PUT:
// send the whole spec, an identical spec is a no-op, a changed spec bumps
// updated_at and pushes to every registered device.

import { createHash, randomBytes, randomUUID, timingSafeEqual } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAppleWalletConfig } from "@/lib/apple-pass/config";
import { isDeadToken, sendPassUpdatePushes } from "@/lib/apple-pass/apns";
import type { PassSpec } from "@/lib/apple-pass/build";

export interface ApplePassRow {
  serial_number: string;
  pass_type_identifier: string;
  authentication_token: string;
  business_id: string;
  customer_id: string | null;
  is_preview: boolean;
  spec: PassSpec;
  spec_hash: string;
  voided: boolean;
  updated_at: string;
}

const PASS_COLUMNS =
  "serial_number, pass_type_identifier, authentication_token, business_id, customer_id, is_preview, spec, spec_hash, voided, updated_at";

function hashSpec(spec: unknown): string {
  return createHash("sha256").update(JSON.stringify(spec)).digest("hex");
}

export async function createApplePass(params: {
  spec: PassSpec;
  businessId: string;
  customerId: string | null;
  isPreview?: boolean;
}): Promise<string> {
  const config = requireAppleWalletConfig();
  const serial = randomUUID();
  const { error } = await createAdminClient()
    .from("apple_passes")
    .insert({
      serial_number: serial,
      pass_type_identifier: config.passTypeIdentifier,
      authentication_token: randomBytes(24).toString("hex"),
      business_id: params.businessId,
      customer_id: params.customerId,
      is_preview: params.isPreview ?? false,
      spec: params.spec,
      spec_hash: hashSpec(params.spec),
    });
  if (error) throw new Error(`Could not save Apple pass: ${error.message}`);
  return serial;
}

export async function loadApplePass(serial: string): Promise<ApplePassRow | null> {
  const { data } = await createAdminClient()
    .from("apple_passes")
    .select(PASS_COLUMNS)
    .eq("serial_number", serial)
    .maybeSingle();
  return (data as ApplePassRow | null) ?? null;
}

export async function findPreviewApplePass(businessId: string): Promise<ApplePassRow | null> {
  const { data } = await createAdminClient()
    .from("apple_passes")
    .select(PASS_COLUMNS)
    .eq("business_id", businessId)
    .eq("is_preview", true)
    .eq("voided", false)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as ApplePassRow | null) ?? null;
}

// Tells every device holding this pass to fetch it again. Dead push tokens
// are removed along with their registrations. Never throws: a failed push
// only means the card refreshes the next time Wallet checks on its own.
async function notifyDevices(serial: string): Promise<number> {
  try {
    const config = requireAppleWalletConfig();
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("apple_wallet_registrations")
      .select("device_library_identifier, apple_wallet_devices!inner(push_token)")
      .eq("serial_number", serial);

    const rows = (data || []) as unknown as {
      device_library_identifier: string;
      apple_wallet_devices: { push_token: string } | { push_token: string }[];
    }[];
    const deviceByToken = new Map<string, string>();
    for (const row of rows) {
      const device = Array.isArray(row.apple_wallet_devices) ? row.apple_wallet_devices[0] : row.apple_wallet_devices;
      if (device?.push_token) deviceByToken.set(device.push_token, row.device_library_identifier);
    }
    if (deviceByToken.size === 0) return 0;

    const results = await sendPassUpdatePushes(Array.from(deviceByToken.keys()), config);
    const dead = results.filter(isDeadToken).map((r) => deviceByToken.get(r.pushToken)!);
    if (dead.length > 0) {
      await supabase.from("apple_wallet_devices").delete().in("device_library_identifier", dead);
    }
    for (const r of results) {
      if (r.status !== 200 && !isDeadToken(r)) {
        console.error(`[apple-pass] push for ${serial} failed`, r.status, r.reason);
      }
    }
    return results.filter((r) => r.status === 200).length;
  } catch (err) {
    console.error(`[apple-pass] could not notify devices for ${serial}`, err);
    return 0;
  }
}

export async function updateApplePass(
  serial: string,
  spec: PassSpec,
): Promise<{ notifiedDevices: number; unchanged: boolean }> {
  const supabase = createAdminClient();
  const current = await loadApplePass(serial);
  if (!current) throw new Error(`Apple pass ${serial} not found`);
  if (current.voided) throw new Error(`Apple pass ${serial} has been revoked`);

  const specHash = hashSpec(spec);
  if (specHash === current.spec_hash) return { notifiedDevices: 0, unchanged: true };

  const { error } = await supabase
    .from("apple_passes")
    .update({ spec, spec_hash: specHash, updated_at: new Date().toISOString() })
    .eq("serial_number", serial);
  if (error) throw new Error(`Could not update Apple pass: ${error.message}`);

  return { notifiedDevices: await notifyDevices(serial), unchanged: false };
}

// Marks the pass voided (Wallet greys it out and drops the barcode) and
// pushes that to devices. Idempotent.
export async function voidApplePass(serial: string): Promise<void> {
  const current = await loadApplePass(serial);
  if (!current || current.voided) return;

  const { error } = await createAdminClient()
    .from("apple_passes")
    .update({ voided: true, updated_at: new Date().toISOString() })
    .eq("serial_number", serial);
  if (error) throw new Error(`Could not revoke Apple pass: ${error.message}`);

  await notifyDevices(serial);
}

// ---- Web service helpers ----

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Checks Wallet's "Authorization: ApplePass <token>" header against the pass. */
export async function authenticatePassRequest(
  passTypeIdentifier: string,
  serial: string,
  authorization: string | null,
): Promise<ApplePassRow | null> {
  const match = /^ApplePass\s+(\S+)$/.exec(authorization || "");
  if (!match) return null;
  const pass = await loadApplePass(serial);
  if (!pass || pass.pass_type_identifier !== passTypeIdentifier) return null;
  return safeEqual(match[1], pass.authentication_token) ? pass : null;
}

export async function registerDevice(params: {
  deviceLibraryIdentifier: string;
  pushToken: string;
  passTypeIdentifier: string;
  serial: string;
}): Promise<"created" | "existing"> {
  const supabase = createAdminClient();
  const { error: deviceError } = await supabase
    .from("apple_wallet_devices")
    .upsert(
      {
        device_library_identifier: params.deviceLibraryIdentifier,
        push_token: params.pushToken,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "device_library_identifier" },
    );
  if (deviceError) throw new Error(deviceError.message);

  const { error } = await supabase.from("apple_wallet_registrations").insert({
    device_library_identifier: params.deviceLibraryIdentifier,
    pass_type_identifier: params.passTypeIdentifier,
    serial_number: params.serial,
  });
  if (error?.code === "23505") return "existing";
  if (error) throw new Error(error.message);
  return "created";
}

export async function unregisterDevice(params: {
  deviceLibraryIdentifier: string;
  passTypeIdentifier: string;
  serial: string;
}): Promise<void> {
  const supabase = createAdminClient();
  await supabase
    .from("apple_wallet_registrations")
    .delete()
    .eq("device_library_identifier", params.deviceLibraryIdentifier)
    .eq("pass_type_identifier", params.passTypeIdentifier)
    .eq("serial_number", params.serial);

  const { count } = await supabase
    .from("apple_wallet_registrations")
    .select("serial_number", { count: "exact", head: true })
    .eq("device_library_identifier", params.deviceLibraryIdentifier);
  if (!count) {
    await supabase
      .from("apple_wallet_devices")
      .delete()
      .eq("device_library_identifier", params.deviceLibraryIdentifier);
  }
}

/**
 * Serial numbers registered on this device that changed after `since` (a tag
 * we handed out earlier: milliseconds since epoch). Null when nothing changed.
 */
export async function listUpdatedSerials(params: {
  deviceLibraryIdentifier: string;
  passTypeIdentifier: string;
  since: string | null;
}): Promise<{ serialNumbers: string[]; lastUpdated: string } | null> {
  const { data } = await createAdminClient()
    .from("apple_wallet_registrations")
    .select("serial_number, apple_passes!inner(updated_at)")
    .eq("device_library_identifier", params.deviceLibraryIdentifier)
    .eq("pass_type_identifier", params.passTypeIdentifier);

  const rows = (data || []) as unknown as {
    serial_number: string;
    apple_passes: { updated_at: string } | { updated_at: string }[];
  }[];
  const sinceMs = params.since && /^\d+$/.test(params.since) ? Number(params.since) : null;

  let latest = 0;
  const serialNumbers: string[] = [];
  for (const row of rows) {
    const pass = Array.isArray(row.apple_passes) ? row.apple_passes[0] : row.apple_passes;
    const updatedMs = Math.floor(new Date(pass.updated_at).getTime());
    if (sinceMs === null || updatedMs > sinceMs) serialNumbers.push(row.serial_number);
    latest = Math.max(latest, updatedMs);
  }

  if (serialNumbers.length === 0) return null;
  return { serialNumbers, lastUpdated: String(latest) };
}
