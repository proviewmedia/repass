import { createAdminClient } from "@/lib/supabase/admin";

const IMAGE_MIME_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

/** Saves a shop's card image to public storage and returns its address. */
export async function uploadShopImage(file: File, businessId: string, slot: string): Promise<string> {
  const ext = IMAGE_MIME_EXT[file.type];
  if (!ext) {
    throw new Error(`${slot} image must be a PNG, JPEG, WebP, or SVG image.`);
  }
  const path = `${businessId}-${slot}-${Date.now()}.${ext}`;
  const admin = createAdminClient();
  const { error } = await admin.storage.from("logos").upload(path, file, { contentType: file.type, upsert: false });
  if (error) {
    throw new Error(`${slot} image upload failed: ${error.message}`);
  }
  return admin.storage.from("logos").getPublicUrl(path).data.publicUrl;
}
