import { createAdminClient } from "@/lib/supabase/admin";

const IMAGE_MIME_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

// The browser's file type is only a label the visitor's browser sends, so the
// first bytes of the file are checked too. SVG is not accepted: it can carry
// script, and wallet passes can't show it anyway.
function looksLike(ext: string, head: Uint8Array): boolean {
  const starts = (...bytes: number[]) => bytes.every((b, i) => head[i] === b);
  if (ext === "png") return starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  if (ext === "jpg") return starts(0xff, 0xd8, 0xff);
  if (ext === "webp") return starts(0x52, 0x49, 0x46, 0x46) && head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50;
  return false;
}

/** Saves a shop's card image to public storage and returns its address. */
export async function uploadShopImage(file: File, businessId: string, slot: string): Promise<string> {
  const ext = IMAGE_MIME_EXT[file.type];
  if (!ext) {
    throw new Error(`${slot} image must be a PNG, JPEG, or WebP image.`);
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error(`${slot} image must be 2 MB or smaller.`);
  }
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (!looksLike(ext, head)) {
    throw new Error(`${slot} image doesn't look like a real ${ext.toUpperCase()} file.`);
  }
  const path = `${businessId}-${slot}-${Date.now()}.${ext}`;
  const admin = createAdminClient();
  const { error } = await admin.storage.from("logos").upload(path, file, { contentType: file.type, upsert: false });
  if (error) {
    throw new Error(`${slot} image upload failed: ${error.message}`);
  }
  return admin.storage.from("logos").getPublicUrl(path).data.publicUrl;
}
