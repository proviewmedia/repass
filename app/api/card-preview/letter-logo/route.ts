// The letter logo picture for the Card design preview, so the preview shows
// exactly what the signed card gets when a shop has uploaded no logo. Only a
// letter and a color go in, so the picture is safe to serve publicly.

import { NextResponse } from "next/server";
import { letterLogoPng } from "@/lib/apple-pass/letter-logo";
import { PRESET_HEX } from "@/lib/apple-pass/look";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const name = (params.get("name") || "").slice(0, 80);
  const color = params.get("color") || "dark";
  const spec = /^#[0-9a-fA-F]{6}$/.test(color)
    ? { color }
    : { colorPreset: color in PRESET_HEX ? color : "dark" };

  const png = await letterLogoPng(name, spec);
  return new NextResponse(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" },
  });
}
