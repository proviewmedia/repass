// Pictures for in-house Google Wallet cards. Google fetches card images from
// a public URL, and wants PNG or JPEG at its own sizes, while shops upload
// PNG, JPEG, WebP or SVG. This converts the shop's saved uploads, draws the
// stamp circles (the same ones the Apple card uses) and makes the letter logo
// when a shop has none. Only pictures a shop already shows on its card are
// served, so the route is public like the uploads themselves.

import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchImageBytes, stampStripImages } from "@/lib/apple-pass/build";
import { passColors } from "@/lib/apple-pass/look";
import { letterLogoPng } from "@/lib/apple-pass/letter-logo";
import { isCustomHexColor } from "@/lib/wallet";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LOGO_SIZE = 660; // Google's recommended program logo size; shown as a circle.

function png(bytes: Buffer) {
  return new NextResponse(new Uint8Array(bytes), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" },
  });
}

export async function GET(request: Request, { params: paramsPromise }: { params: Promise<{ businessId: string; kind: string }> }) {
  const params = await paramsPromise;
  if (!UUID.test(params.businessId)) return new NextResponse("Not found", { status: 404 });

  const { data: business } = await createAdminClient()
    .from("businesses")
    .select("name, color_preset, logo_url, icon_url, thumbnail_url, wide_logo_url, strip_url")
    .eq("id", params.businessId)
    .maybeSingle();
  if (!business) return new NextResponse("Not found", { status: 404 });

  const colorSpec = isCustomHexColor(business.color_preset)
    ? { color: business.color_preset }
    : { colorPreset: business.color_preset || "dark" };
  const colors = passColors(colorSpec);
  const [r, g, b] = colors.background;
  const sharp = (await import("sharp")).default;

  try {
    switch (params.kind) {
      case "logo": {
        const source = await fetchImageBytes(business.logo_url || business.icon_url || business.thumbnail_url || undefined);
        const art = source
          ? await sharp(source, { density: 300 })
              .resize(Math.round(LOGO_SIZE * 0.72), Math.round(LOGO_SIZE * 0.72), { fit: "inside" })
              .png()
              .toBuffer()
          : await letterLogoPng(business.name, colorSpec, LOGO_SIZE);
        // Google crops the logo to a circle, so it sits on the card color.
        return png(
          await sharp({ create: { width: LOGO_SIZE, height: LOGO_SIZE, channels: 3, background: { r, g, b } } })
            .composite([{ input: art, gravity: "center" }])
            .png()
            .toBuffer(),
        );
      }
      case "wide": {
        const source = await fetchImageBytes(business.wide_logo_url || undefined);
        if (!source) return new NextResponse("Not found", { status: 404 });
        return png(await sharp(source, { density: 300 }).resize(1280, 400, { fit: "inside" }).png().toBuffer());
      }
      case "hero": {
        const source = await fetchImageBytes(business.strip_url || undefined);
        if (!source) return new NextResponse("Not found", { status: 404 });
        return png(await sharp(source, { density: 300 }).resize(1032, 336, { fit: "cover" }).png().toBuffer());
      }
      case "stamps": {
        const search = new URL(request.url).searchParams;
        const total = Number(search.get("t"));
        const filled = Number(search.get("f"));
        if (!Number.isInteger(total) || !Number.isInteger(filled) || total < 1 || total > 20 || filled < 0 || filled > total) {
          return new NextResponse("Bad stamp count", { status: 400 });
        }
        const photo = await fetchImageBytes(business.strip_url || undefined);
        const images = await stampStripImages({ filled, total }, colors, photo);
        const drawn = images["strip@3x.png"];
        if (!drawn) return new NextResponse("Could not draw stamps", { status: 500 });
        return png(drawn);
      }
      default:
        return new NextResponse("Not found", { status: 404 });
    }
  } catch (err) {
    console.error(`[google-wallet] could not make the ${params.kind} image for ${params.businessId}`, err);
    return new NextResponse("Could not make the image", { status: 500 });
  }
}
